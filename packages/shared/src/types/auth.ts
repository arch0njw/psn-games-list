export interface NpssoSubmission {
  npsso: string;
}

export interface AuthStatus {
  authenticated: boolean;
  expiresAt?: string;
}

export interface StoredAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}
