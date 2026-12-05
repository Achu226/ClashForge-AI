export type AccountType = 'registered' | 'google' | 'demo';

export interface UserPublic {
  user_id: string;
  full_name: string;
  username: string;
  email: string;
  account_type: AccountType;
  is_demo: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserPublic;
}

export interface AuthProvidersStatus {
  google_enabled: boolean;
  google_client_id: string | null;
  smtp_configured: boolean;
}

export interface SignupPayload {
  full_name: string;
  username: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  remember_me: boolean;
}
