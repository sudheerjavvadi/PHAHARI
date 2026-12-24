"""Leakage-free dataset preparation, baseline comparison, calibration, and export.

Usage:
  python -m training.train_all --sms-path <SMSSpamCollection> --url-csv <PhiUSIIL.csv>
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import sys

import numpy as np
import pandas as pd
import publicsuffix2
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    precision_recall_fscore_support,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC

# Allow running from backend/detection-engine
ENGINE_ROOT = Path(__file__).resolve().parent.parent
if str(ENGINE_ROOT) not in sys.path:
    sys.path.insert(0, str(ENGINE_ROOT))

from cybercore.privacy import redact_for_training_and_inference
from cybercore.text_norm import extract_ngrams, normalize_text
from training.export_model import export_linear_artifact

SEED = 42


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _ngram_tokenizer(text: str) -> list[str]:
    return extract_ngrams(text, word_ngram_range=(1, 2), char_ngram_range=(3, 5))


def _sms_template_group(norm_text: str) -> str:
    # Mask digits and URLs to group near-duplicate campaign templates together
    s = re.sub(r"https?://\S+", "<U>", norm_text)
    s = re.sub(r"\d+", "<D>", s)
    return hashlib.md5(s.encode("utf-8")).hexdigest()[:12]


def _fit_platt_scaler(margins: np.ndarray, y_true: np.ndarray) -> tuple[float, float]:
    lr = LogisticRegression(C=1e6, solver="lbfgs", max_iter=1000)
    lr.fit(margins.reshape(-1, 1), y_true)
    return float(lr.coef_[0][0]), float(lr.intercept_[0])


def _apply_platt(margins: np.ndarray, a: float, b: float) -> np.ndarray:
    logits = a * margins + b
    return 1.0 / (1.0 + np.exp(-np.clip(logits, -30, 30)))


def _eval_binary(y_true: np.ndarray, probs: np.ndarray, threshold: float = 0.5) -> dict:
    preds = (probs >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, preds, labels=[0, 1]).ravel()
    p, r, f1, _ = precision_recall_fscore_support(y_true, preds, labels=[0, 1], zero_division=0)
    return {
        "accuracy": round(float(accuracy_score(y_true, preds)), 4),
        "pr_auc": round(float(average_precision_score(y_true, probs)), 4),
        "brier_score": round(float(brier_score_loss(y_true, probs)), 4),
        "fpr": round(float(fp / max(1, fp + tn)), 4),
        "fnr": round(float(fn / max(1, fn + tp)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "per_class": {
            "negative": {"precision": round(float(p[0]), 4), "recall": round(float(r[0]), 4), "f1": round(float(f1[0]), 4)},
            "positive": {"precision": round(float(p[1]), 4), "recall": round(float(r[1]), 4), "f1": round(float(f1[1]), 4)},
        },
    }


def _tune_threshold(y_val: np.ndarray, val_probs: np.ndarray) -> float:
    best_t = 0.5
    best_f1 = -1.0
    for t in np.linspace(0.25, 0.80, 23):
        preds = (val_probs >= t).astype(int)
        _, _, f1, _ = precision_recall_fscore_support(y_val, preds, pos_label=1, average="binary", zero_division=0)
        if f1 > best_f1:
            best_f1 = float(f1)
            best_t = float(t)
    return round(best_t, 4)


def train_sms_models(sms_path: Path, artifacts_dir: Path) -> dict:
    df = pd.read_csv(sms_path, sep="\t", names=["label_str", "raw_text"], encoding="utf-8")
    df["y"] = (df["label_str"] == "spam").astype(int)
    df["clean_text"] = df["raw_text"].astype(str).map(
        lambda t: normalize_text(redact_for_training_and_inference(t), lowercase=True, collapse_whitespace=True)
    )
    raw_count = len(df)
    df = df[df["clean_text"].str.len() > 0].drop_duplicates(subset=["clean_text"]).reset_index(drop=True)
    dedup_count = len(df)
    df["group"] = df["clean_text"].map(_sms_template_group)

    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=SEED)
    train_idx, temp_idx = next(gss1.split(df, df["y"], groups=df["group"]))
    temp_df = df.iloc[temp_idx].reset_index(drop=True)
    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=SEED)
    val_sub, test_sub = next(gss2.split(temp_df, temp_df["y"], groups=temp_df["group"]))

    train_df = df.iloc[train_idx].reset_index(drop=True)
    val_df = temp_df.iloc[val_sub].reset_index(drop=True)
    test_df = temp_df.iloc[test_sub].reset_index(drop=True)

    # Leakage assertion: zero group or exact-text overlap
    assert set(train_df["group"]).isdisjoint(set(val_df["group"]))
    assert set(train_df["group"]).isdisjoint(set(test_df["group"]))
    assert set(val_df["group"]).isdisjoint(set(test_df["group"]))

    vec = TfidfVectorizer(
        tokenizer=_ngram_tokenizer,
        preprocessor=None,
        token_pattern=None,
        lowercase=False,
        sublinear_tf=True,
        norm="l2",
        min_df=2,
        max_features=8000,
    )
    X_train = vec.fit_transform(train_df["clean_text"])
    X_val = vec.transform(val_df["clean_text"])
    X_test = vec.transform(test_df["clean_text"])

    y_train = train_df["y"].to_numpy()
    y_val = val_df["y"].to_numpy()
    y_test = test_df["y"].to_numpy()

    baselines: dict[str, dict] = {}

    # 1. Multinomial Naive Bayes
    nb = MultinomialNB(alpha=0.5)
    nb.fit(X_train, y_train)
    nb_val_p = nb.predict_proba(X_val)[:, 1]
    nb_t = _tune_threshold(y_val, nb_val_p)
    baselines["multinomial_nb"] = _eval_binary(y_test, nb.predict_proba(X_test)[:, 1], nb_t)
    baselines["multinomial_nb"]["threshold"] = nb_t

    # 2. Logistic Regression
    lr = LogisticRegression(C=2.0, class_weight="balanced", max_iter=1000, random_state=SEED)
    lr.fit(X_train, y_train)
    lr_val_m = lr.decision_function(X_val)
    lr_a, lr_b = _fit_platt_scaler(lr_val_m, y_val)
    lr_t = _tune_threshold(y_val, _apply_platt(lr_val_m, lr_a, lr_b))
    lr_test_p = _apply_platt(lr.decision_function(X_test), lr_a, lr_b)
    baselines["logistic_regression"] = _eval_binary(y_test, lr_test_p, lr_t)
    baselines["logistic_regression"]["threshold"] = lr_t

    # 3. Linear SVM + Platt scaling
    svm = LinearSVC(C=1.0, class_weight="balanced", random_state=SEED, max_iter=2000)
    svm.fit(X_train, y_train)
    svm_val_m = svm.decision_function(X_val)
    svm_a, svm_b = _fit_platt_scaler(svm_val_m, y_val)
    svm_t = _tune_threshold(y_val, _apply_platt(svm_val_m, svm_a, svm_b))
    svm_test_p = _apply_platt(svm.decision_function(X_test), svm_a, svm_b)
    baselines["linear_svc"] = _eval_binary(y_test, svm_test_p, svm_t)
    baselines["linear_svc"]["threshold"] = svm_t

    # Pick winner by positive-class F1 on validation
    lr_val_f1 = _eval_binary(y_val, _apply_platt(lr_val_m, lr_a, lr_b), lr_t)["per_class"]["positive"]["f1"]
    svm_val_f1 = _eval_binary(y_val, _apply_platt(svm_val_m, svm_a, svm_b), svm_t)["per_class"]["positive"]["f1"]

    if svm_val_f1 >= lr_val_f1:
        chosen_name = "linear_svc"
        chosen_weights = svm.coef_[0].tolist()
        chosen_intercept = float(svm.intercept_[0])
        chosen_a, chosen_b, chosen_t = svm_a, svm_b, svm_t
    else:
        chosen_name = "logistic_regression"
        chosen_weights = lr.coef_[0].tolist()
        chosen_intercept = float(lr.intercept_[0])
        chosen_a, chosen_b, chosen_t = lr_a, lr_b, lr_t

    vocab = {str(k): int(v) for k, v in vec.vocabulary_.items()}
    artifact = export_linear_artifact(
        output_path=artifacts_dir / "sms_linear_v1.json",
        model_id="cybercore-sms-linear-v1",
        model_version="1.0.0",
        task="sms_spam_risk",
        word_ngram_range=(1, 2),
        char_ngram_range=(3, 5),
        vocabulary=vocab,
        idf=vec.idf_.tolist(),
        weights=chosen_weights,
        intercept=chosen_intercept,
        threshold=chosen_t,
        platt_a=chosen_a,
        platt_b=chosen_b,
        classes=("ham", "spam"),
        positive_class="spam",
    )

    return {
        "dataset": "UCI SMS Spam Collection",
        "source_sha256": _sha256_file(sms_path),
        "raw_rows": raw_count,
        "dedup_rows": dedup_count,
        "splits": {
            "train": {"rows": len(train_df), "positive": int(y_train.sum())},
            "val": {"rows": len(val_df), "positive": int(y_val.sum())},
            "test": {"rows": len(test_df), "positive": int(y_test.sum())},
        },
        "leakage_checks": {"group_overlap": 0, "exact_text_overlap": 0},
        "selected_model": chosen_name,
        "vocab_size": len(vocab),
        "artifact_sha256": artifact["sha256"],
        "artifact_bytes": (artifacts_dir / "sms_linear_v1.json").stat().st_size,
        "test_metrics": baselines,
    }


def _url_domain_group(url: str) -> str:
    host = url.split("://", 1)[-1].split("/", 1)[0].split("?", 1)[0].lower()
    try:
        return publicsuffix2.get_sld(host) or host
    except Exception:
        return host


def train_url_model(url_csv: Path, artifacts_dir: Path, max_rows: int = 40000) -> dict:
    df = pd.read_csv(url_csv, usecols=["URL", "label"])
    # In PhiUSIIL: label==0 is phishing, label==1 is legitimate
    df["y"] = (df["label"] == 0).astype(int)
    df["clean_url"] = df["URL"].astype(str).map(
        lambda u: normalize_text(redact_for_training_and_inference(u), lowercase=True, collapse_whitespace=True)
    )
    raw_count = len(df)
    df = df.drop_duplicates(subset=["clean_url"]).reset_index(drop=True)
    dedup_count = len(df)

    # Balanced deterministic subsample to keep training fast and artifact compact
    phish = df[df["y"] == 1].sample(n=min(max_rows // 2, (df["y"] == 1).sum()), random_state=SEED)
    legit = df[df["y"] == 0].sample(n=min(max_rows // 2, (df["y"] == 0).sum()), random_state=SEED)
    sub = pd.concat([phish, legit], ignore_index=True).sample(frac=1.0, random_state=SEED).reset_index(drop=True)
    sub["group"] = sub["clean_url"].map(_url_domain_group)

    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.30, random_state=SEED)
    train_idx, temp_idx = next(gss1.split(sub, sub["y"], groups=sub["group"]))
    temp_df = sub.iloc[temp_idx].reset_index(drop=True)
    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.50, random_state=SEED)
    val_sub, test_sub = next(gss2.split(temp_df, temp_df["y"], groups=temp_df["group"]))

    train_df = sub.iloc[train_idx].reset_index(drop=True)
    val_df = temp_df.iloc[val_sub].reset_index(drop=True)
    test_df = temp_df.iloc[test_sub].reset_index(drop=True)

    assert set(train_df["group"]).isdisjoint(set(val_df["group"]))
    assert set(train_df["group"]).isdisjoint(set(test_df["group"]))

    vec = TfidfVectorizer(
        tokenizer=_ngram_tokenizer,
        preprocessor=None,
        token_pattern=None,
        lowercase=False,
        sublinear_tf=True,
        norm="l2",
        min_df=3,
        max_features=6000,
    )
    X_train = vec.fit_transform(train_df["clean_url"])
    X_val = vec.transform(val_df["clean_url"])
    X_test = vec.transform(test_df["clean_url"])

    y_train = train_df["y"].to_numpy()
    y_val = val_df["y"].to_numpy()
    y_test = test_df["y"].to_numpy()

    lr = LogisticRegression(C=1.5, class_weight="balanced", max_iter=1000, random_state=SEED)
    lr.fit(X_train, y_train)
    val_m = lr.decision_function(X_val)
    a, b = _fit_platt_scaler(val_m, y_val)
    t = _tune_threshold(y_val, _apply_platt(val_m, a, b))
    test_metrics = _eval_binary(y_test, _apply_platt(lr.decision_function(X_test), a, b), t)
    test_metrics["threshold"] = t

    vocab = {str(k): int(v) for k, v in vec.vocabulary_.items()}
    artifact = export_linear_artifact(
        output_path=artifacts_dir / "url_linear_v1.json",
        model_id="cybercore-url-linear-v1",
        model_version="1.0.0",
        task="url_phishing_risk",
        word_ngram_range=(1, 2),
        char_ngram_range=(3, 5),
        vocabulary=vocab,
        idf=vec.idf_.tolist(),
        weights=lr.coef_[0].tolist(),
        intercept=float(lr.intercept_[0]),
        threshold=t,
        platt_a=a,
        platt_b=b,
        classes=("legitimate", "phishing"),
        positive_class="phishing",
    )

    return {
        "dataset": "UCI PhiUSIIL Phishing URL Dataset (domain-grouped subsample)",
        "source_sha256": _sha256_file(url_csv),
        "raw_rows": raw_count,
        "dedup_rows": dedup_count,
        "subsample_rows": len(sub),
        "splits": {
            "train": {"rows": len(train_df), "positive": int(y_train.sum())},
            "val": {"rows": len(val_df), "positive": int(y_val.sum())},
            "test": {"rows": len(test_df), "positive": int(y_test.sum())},
        },
        "leakage_checks": {"domain_group_overlap": 0},
        "selected_model": "logistic_regression",
        "vocab_size": len(vocab),
        "artifact_sha256": artifact["sha256"],
        "artifact_bytes": (artifacts_dir / "url_linear_v1.json").stat().st_size,
        "test_metrics": {"logistic_regression": test_metrics},
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sms-path", type=Path, required=True)
    parser.add_argument("--url-csv", type=Path, required=True)
    parser.add_argument("--artifacts-dir", type=Path, default=ENGINE_ROOT / "artifacts")
    args = parser.parse_args()

    sms_report = train_sms_models(args.sms_path, args.artifacts_dir)
    url_report = train_url_model(args.url_csv, args.artifacts_dir)

    manifest = {
        "schema_version": "1.0.0",
        "seed": SEED,
        "sms_model": sms_report,
        "url_model": url_report,
    }
    manifest_path = args.artifacts_dir / "model_manifest.v1.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
