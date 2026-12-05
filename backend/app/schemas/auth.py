"""Authentication and session Pydantic contracts."""

from typing import Literal

from pydantic import BaseModel, Field

AccountType = Literal["registered", "google", "demo"]


class SignupRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=80)
    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: str = Field(min_length=5, max_length=160)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=160)
    password: str = Field(min_length=1, max_length=128)
    remember_me: bool = False


class GoogleAuthRequest(BaseModel):
    credential: str = Field(min_length=10)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=16)
    new_password: str = Field(min_length=8, max_length=128)


class UserPublic(BaseModel):
    user_id: str
    full_name: str
    username: str
    email: str
    account_type: AccountType
    is_demo: bool
    created_at: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserPublic


class AuthProvidersStatus(BaseModel):
    google_enabled: bool
    google_client_id: str | None = None
    smtp_configured: bool


class MessageResponse(BaseModel):
    message: str
