import type { NextFunction, Request, RequestHandler, Response } from "express";
import redis from "../config/redis";
import { UnauthorizedError } from "../utils/error";
import { verifyAccessToken } from "../utils/jwt";

export function getRevokedAccessTokenKey(jti: string): string {
  return `auth:revoked:${jti}`;
}

export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader) {
    return null;
  }
  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token?.trim()) {
    return null;
  }
  return token.trim();
}

/**
 * Verifies the Bearer access token and rejects tokens present in the Redis revocation list.
 */
export const authMiddleware: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    throw new UnauthorizedError("Access token is required");
  }

  const payload = verifyAccessToken(token);

  // Check Redis blocklist so explicitly revoked access tokens fail before JWT expiry
  const isRevoked = await redis.get(getRevokedAccessTokenKey(payload.jti));
  if (isRevoked) {
    throw new UnauthorizedError("Access token has been revoked");
  }

  req.user = {
    id: payload.sub,
    email: payload.email,
    jti: payload.jti,
    exp: payload.exp,
  };

  next();
};
