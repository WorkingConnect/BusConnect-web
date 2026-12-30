export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  user_metadata: Record<string, unknown>;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export const ACCESS_COOKIE = 'bc-access-token';
export const REFRESH_COOKIE = 'bc-refresh-token';
