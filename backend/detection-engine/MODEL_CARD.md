# CyberCore Model Card (M4 v1.0.0)

## 1. `cybercore-sms-linear-v1` (`artifacts/sms_linear_v1.json`)
- **Task:** Binary SMS spam/unsolicited message risk (`ham` vs `spam`).
- **Dataset:** UCI SMS Spam Collection (`5,572` raw -> `5,141` deduplicated after privacy redaction & NFKC normalization).
- **Leakage Controls:** Grouped by masked template signature (`GroupShuffleSplit`, seed `42`): Train `3,598` (`426` pos), Val `772` (`94` pos), Test `771` (`106` pos). `group_overlap = 0`, `exact_text_overlap = 0`.
- **Model Comparison (Locked Test Set):**
  - `MultinomialNB`: Accuracy `0.9805`, PR-AUC `0.9669`, Brier `0.0173`, F1(pos) `0.9268`
  - `LogisticRegression`: Accuracy `0.9857`, PR-AUC `0.9810`, Brier `0.0120`, F1(pos) `0.9474`
  - `LinearSVC` + Platt (Selected): Accuracy `0.9870`, PR-AUC `0.9831`, Brier `0.0111`, FPR `0.0045`, FNR `0.0660`, F1(pos) `0.9519` (`TN=662, FP=3, FN=7, TP=99`, threshold `0.25`).
- **Policy Guard:** Spam ML alone cannot prove fraud; without strong fraud/URL/coercion rules, ML-only elevation is capped in the `suspicious` band (`<= 55`).

## 2. `cybercore-url-linear-v1` (`artifacts/url_linear_v1.json`)
- **Task:** Binary lexical URL phishing risk (`legitimate` vs `phishing`).
- **Dataset:** UCI PhiUSIIL Phishing URL Dataset (`235,795` raw -> `227,618` deduplicated -> `40,000` balanced domain-grouped subsample).
- **Leakage Controls:** Grouped by PSL registrable domain (`publicsuffix2.get_sld`, seed `42`): Train `28,508`, Val `5,605`, Test `5,887`. `domain_group_overlap = 0`.
- **Test Metrics (`LogisticRegression` + Platt):** Accuracy `0.9971`, PR-AUC `0.9988`, Brier `0.0033`, FPR `0.0000`, FNR `0.0057`, F1(pos) `0.9972` (`TN=2896, FP=0, FN=17, TP=2974`, threshold `0.325`).

## Limitations
- Real-world Indian/US regional SMS scams evolve rapidly; UCI SMS Spam Collection is primarily UK/English. Multilingual Hindi/Telugu/Romanized fraud coverage relies on deterministic rules (`cybercore/rules.py`) and is evaluated separately on golden fixtures (`contracts/golden_fixtures.v1.json`).
- Offline URL evaluation is lexical/structural only; no live DNS, WHOIS, or remote reputation lookups are performed.
