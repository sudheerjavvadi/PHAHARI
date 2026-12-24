"""Authentication & caller identity verification."""

from __future__ import annotations

from dataclasses import dataclass
import secrets
from typing import Protocol


@dataclass(frozen=True)
class AuthenticatedCaller:
    user_id: str
    is_anonymous: bool = False


class AuthVerifier(Protocol):
    def verify_bearer_token(self, authorization_header: str | None) -> AuthenticatedCaller | None:
        ...


class DemoAuthVerifier:
    """Loopback-only ephemeral bearer tokens for two isolated synthetic accounts."""

    def __init__(self, token_a: str | None = None, token_b: str | None = None) -> None:
        self.token_a = token_a or f"demo_a_{secrets.token_urlsafe(16)}"
        self.token_b = token_b or f"demo_b_{secrets.token_urlsafe(16)}"
        self._tokens: dict[str, AuthenticatedCaller] = {
            self.token_a: AuthenticatedCaller(user_id="acct_demo_a", is_anonymous=False),
            self.token_b: AuthenticatedCaller(user_id="acct_demo_b", is_anonymous=False),
        }

    def verify_bearer_token(self, authorization_header: str | None) -> AuthenticatedCaller | None:
        if not authorization_header or not authorization_header.startswith("Bearer "):
            return None
        token = authorization_header[7:].strip()
        if not token:
            return None
        caller = self._tokens.get(token)
        if caller is None or caller.is_anonymous:
            return None
        return caller
