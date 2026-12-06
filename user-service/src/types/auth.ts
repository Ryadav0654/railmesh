export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface VerifyOtpInput {
  otp: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface GoogleAuthInput {
  idToken: string;
}

export interface GoogleTokenClaims {
  providerId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export type AuthProviderType = "google";

export interface PendingRegistration {
  firstName: string;
  lastName: string;
  email: string;
  passwordHash: string;
  otpHash: string;
  attempts: number;
}

export interface RegisterResult {
  otpSessionId: string;
  expiresIn: number;
}

export interface VerifyOtpPayload {
  otpSessionId: string;
  otp: string;
}

export interface VerifiedUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
}

export type TokenType = "access" | "refresh";

export interface AccessTokenPayload {
  sub: string;
  email: string;
  jti: string;
  type: "access";
  iat: number;
  exp: number;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: "refresh";
  iat: number;
  exp: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  jti: string;
  exp: number;
}

export interface SignedToken {
  token: string;
  jti: string;
  expiresInSeconds: number;
}

export interface StoredRefreshSession {
  tokenHash: string;
  userId: string;
}

export interface AuthTokensResult {
  accessToken: string;
  refreshToken: string;
  refreshExpiresIn: number;
}

export interface LoginResult extends AuthTokensResult {
  user: VerifiedUser;
}
