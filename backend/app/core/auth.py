"""Who is calling: the Firebase (Google) user from the app's ID token, else "local" (the laptop's own website).

The app signs in with Google through Firebase and sends `Authorization: Bearer <Firebase ID token>`. The token is
checked here against Google's public keys (signature, project, issuer, expiry); the user id is its `sub` (the uid).
"""

from contextvars import ContextVar
from functools import lru_cache

import jwt

LOCAL_USER = "local"
current_user: ContextVar[str] = ContextVar("current_user", default=LOCAL_USER)

FIREBASE_KEYS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"


@lru_cache(maxsize=1)
def _keys() -> jwt.PyJWKClient:
    return jwt.PyJWKClient(FIREBASE_KEYS, lifespan=3600)  # Google rotates the keys every few hours


def verify_firebase_token(token: str, project_id: str, keys: jwt.PyJWKClient | None = None) -> dict:
    """Claims of a valid Firebase ID token for this project; raises jwt.InvalidTokenError otherwise. Blocking (key fetch)."""
    key = (keys or _keys()).get_signing_key_from_jwt(token).key
    claims = jwt.decode(token, key, algorithms=["RS256"], audience=project_id,
                        issuer=f"https://securetoken.google.com/{project_id}", options={"require": ["exp", "iat", "sub"]})
    if not claims.get("sub"):
        raise jwt.InvalidTokenError("no user id")
    return claims
