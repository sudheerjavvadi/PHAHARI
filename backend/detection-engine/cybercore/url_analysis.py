"""Offline URL analysis using PSL (publicsuffix2) and TR39 confusable checks.

Never opens URLs or performs network/DNS lookups.
"""

from __future__ import annotations

from dataclasses import dataclass
import ipaddress
import re
from urllib.parse import urlparse

import publicsuffix2

from cybercore.text_norm import confusable_skeleton, has_mixed_script_confusables

URL_EXTRACT_RE = re.compile(
    r"(?:https?://|www\.)[^\s<>\"'\]\)]+",
    re.IGNORECASE,
)

SHORTENER_DOMAINS = frozenset({
    "bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "buff.ly",
    "rb.gy", "cutt.ly", "shorturl.at", "tiny.cc", "rebrand.ly", "s.id",
})

RISKY_TLDS = frozenset({
    "tk", "ml", "ga", "cf", "gq", "xyz", "top", "club", "icu", "buzz",
    "work", "click", "link", "cam", "cfd", "sbs",
})

PROTECTED_BRAND_DOMAINS: dict[str, tuple[str, ...]] = {
    "sbi": ("sbi.co.in", "onlinesbi.sbi", "onlinesbi.com"),
    "hdfc": ("hdfcbank.com", "hdfcbank.net"),
    "icici": ("icicibank.com",),
    "axis": ("axisbank.com",),
    "paytm": ("paytm.com", "paytmbank.com"),
    "phonepe": ("phonepe.com",),
    "gpay": ("pay.google.com", "google.com"),
    "npci": ("npci.org.in",),
    "uidai": ("uidai.gov.in",),
    "irctc": ("irctc.co.in",),
    "indiapost": ("indiapost.gov.in",),
    "fedex": ("fedex.com",),
    "dhl": ("dhl.com",),
    "amazon": ("amazon.in", "amazon.com"),
    "paypal": ("paypal.com",),
    "chase": ("chase.com",),
    "usps": ("usps.com",),
}


@dataclass(frozen=True)
class UrlFindingSignal:
    code: str
    explanation: str
    weight: int


def extract_urls(text: str) -> list[str]:
    if not text:
        return []
    return URL_EXTRACT_RE.findall(text)


def _registrable_domain(host: str) -> str:
    host_clean = host.strip(".").lower()
    if not host_clean:
        return ""
    try:
        sld = publicsuffix2.get_sld(host_clean)
        return sld or host_clean
    except Exception:
        return host_clean


def _is_ip_literal(host: str) -> bool:
    h = host.strip("[]")
    try:
        ipaddress.ip_address(h)
        return True
    except ValueError:
        return False


def analyze_url_offline(raw_url: str) -> list[UrlFindingSignal]:
    """Analyze a single URL string offline without any network/DNS calls."""
    signals: list[UrlFindingSignal] = []
    candidate = raw_url if "://" in raw_url else f"http://{raw_url}"
    try:
        parsed = urlparse(candidate)
    except ValueError:
        signals.append(UrlFindingSignal("URL_MALFORMED", "Malformed URL syntax detected.", 20))
        return signals

    host = (parsed.hostname or "").lower()
    if not host:
        return signals

    if parsed.username or parsed.password or "@" in parsed.netloc:
        signals.append(UrlFindingSignal(
            "URL_USERINFO_TRICK",
            "URL contains '@' userinfo syntax often used to obscure the true destination host.",
            35,
        ))

    if _is_ip_literal(host):
        signals.append(UrlFindingSignal(
            "URL_IP_LITERAL",
            "Link points directly to a numeric IP address rather than a registered domain.",
            35,
        ))
        return signals

    reg_domain = _registrable_domain(host)
    tld = reg_domain.rsplit(".", 1)[-1] if "." in reg_domain else ""

    if has_mixed_script_confusables(raw_url) or "xn--" in host:
        signals.append(UrlFindingSignal(
            "URL_IDN_CONFUSABLE",
            "Link uses punycode or mixed-script lookalike characters in the domain.",
            40,
        ))

    if reg_domain in SHORTENER_DOMAINS:
        signals.append(UrlFindingSignal(
            "URL_SHORTENER",
            "Link uses a URL shortener, hiding the final destination offline.",
            20,
        ))

    if tld in RISKY_TLDS:
        signals.append(UrlFindingSignal(
            "URL_RISKY_TLD",
            f"Domain uses a high-abuse top-level domain (.{tld}).",
            18,
        ))

    if host.count(".") >= 3:
        signals.append(UrlFindingSignal(
            "URL_EXCESSIVE_SUBDOMAINS",
            "Domain has excessive subdomain nesting, a common phishing obfuscation pattern.",
            15,
        ))

    # Brand impersonation check against confusable skeleton
    skeleton_host = confusable_skeleton(host).lower()
    for brand, official_domains in PROTECTED_BRAND_DOMAINS.items():
        if brand in skeleton_host and reg_domain not in official_domains and not reg_domain.endswith(".example"):
            signals.append(UrlFindingSignal(
                "URL_BRAND_LOOKALIKE",
                f"Domain references '{brand}' but is not an official {brand} domain.",
                40,
            ))
            break

    if parsed.scheme == "http" and any(k in (parsed.path + parsed.query).lower() for k in ("login", "verify", "kyc", "otp", "bank", "pay", "update")):
        signals.append(UrlFindingSignal(
            "URL_INSECURE_CREDENTIAL_PATH",
            "Unencrypted HTTP link contains credential or payment verification keywords.",
            20,
        ))

    return signals
