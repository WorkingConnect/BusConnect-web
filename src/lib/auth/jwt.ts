import { decodeJwt } from 'jose';

export interface TokenClaims {
  sub: string;
  kind: 'access' | 'refresh';
  exp: number;
  iat: number;
}

/**
 * Local decode, no signature check — good enough for UI routing decisions
 * (is there a token, has it obviously expired) since every real data
 * request still gets cryptographically verified server-side by the API
 * itself (JwtVerifierService). Mirrors the distinction Supabase's own
 * getSession() (local, unverified) vs getUser() (server-verified) drew —
 * our shim's getUser() just delegates to this too, since nothing here ever
 * needs the stronger guarantee for a routing/UI check.
 */
export function decodeTokenUnsafe(token: string): TokenClaims | null {
  try {
    return decodeJwt(token) as unknown as TokenClaims;
  } catch {
    return null;
  }
}

export function isExpired(claims: TokenClaims, skewSeconds = 10): boolean {
  return claims.exp * 1000 <= Date.now() + skewSeconds * 1000;
}
