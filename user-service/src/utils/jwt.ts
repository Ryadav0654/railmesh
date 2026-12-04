import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import { config } from "../config";
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
  SignedToken,
  TokenType,
} from "../types/auth";
import { UnauthorizedError } from "./error";

function signJwtToken(
  payload: Record<string, unknown>,
  secret: string,
  expiresIn: string,
): SignedToken {
  const jti = randomUUID();
  const token = jwt.sign(payload, secret, {
    expiresIn: expiresIn as SignOptions["expiresIn"],
    jwtid: jti,
  });

  const decoded = jwt.decode(token) as { exp?: number } | null;
  const expiresInSeconds = decoded?.exp
    ? Math.max(0, decoded.exp - Math.floor(Date.now() / 1000))
    : 0;

  return { token, jti, expiresInSeconds };
}

function verifyJwtToken<T extends AccessTokenPayload | RefreshTokenPayload>(
  token: string,
  secret: string,
  expectedType: TokenType,
): T {
  try {
    const decoded = jwt.verify(token, secret);
    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.type !== expectedType ||
      typeof decoded.sub !== "string" ||
      typeof decoded.jti !== "string" ||
      typeof decoded.exp !== "number"
    ) {
      throw new UnauthorizedError("Invalid token");
    }
    return decoded as T;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Invalid or expired token");
  }
}

export function signAccessToken(userId: string, email: string): SignedToken {
  return signJwtToken(
    { sub: userId, email, type: "access" },
    config.JWT_ACCESS_SECRET,
    config.JWT_ACCESS_EXPIRES_IN,
  );
}

export function signRefreshToken(userId: string): SignedToken {
  return signJwtToken(
    { sub: userId, type: "refresh" },
    config.JWT_REFRESH_SECRET,
    config.JWT_REFRESH_EXPIRES_IN,
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return verifyJwtToken<AccessTokenPayload>(
    token,
    config.JWT_ACCESS_SECRET,
    "access",
  );
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return verifyJwtToken<RefreshTokenPayload>(
    token,
    config.JWT_REFRESH_SECRET,
    "refresh",
  );
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyTokenHash(token: string, expectedHash: string): boolean {
  const actualBuffer = Buffer.from(hashToken(token), "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return timingSafeEqual(actualBuffer, expectedBuffer);
}
