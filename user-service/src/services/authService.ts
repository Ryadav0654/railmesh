import { randomUUID } from "node:crypto";
import logger from "../config/logger";
import prisma from "../config/prisma";
import redis from "../config/redis";
import { Prisma } from "../generated/prisma/client";
import { getRevokedAccessTokenKey } from "../middlewares/authMiddleware";
import type {
  AuthProviderType,
  AuthTokensResult,
  LoginInput,
  LoginResult,
  PendingRegistration,
  RegisterInput,
  RegisterResult,
  StoredRefreshSession,
  VerifiedUser,
  VerifyOtpPayload,
} from "../types/auth";
import notificationProducer from "../kafka/producer/notificationProducer";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../utils/error";
import { verifyGoogleIdToken } from "../utils/googleAuth";
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  verifyTokenHash,
} from "../utils/jwt";
import { generateOtp, hashOtp, verifyOtpHash } from "../utils/otp";

const OTP_TTL_SECONDS = 5 * 60;
const OTP_RATE_LIMIT_WINDOW_SECONDS = 60 * 60;
const MAX_OTP_REQUESTS_PER_HOUR = 5;
const MAX_OTP_VERIFY_ATTEMPTS = 5;

const USER_PUBLIC_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  emailVerified: true,
  createdAt: true,
} as const;

function getOtpSessionKey(sessionId: string): string {
  return `otp:register:${sessionId}`;
}

function getHourlyRateLimitKey(email: string): string {
  return `otp:rate:register:${email}`;
}

function getRefreshSessionKey(userId: string, jti: string): string {
  return `auth:refresh:${userId}:${jti}`;
}

async function issueTokenPair(
  userId: string,
  email: string,
): Promise<AuthTokensResult> {
  const access = signAccessToken(userId, email);
  const refresh = signRefreshToken(userId);

  const session: StoredRefreshSession = {
    tokenHash: hashToken(refresh.token),
    userId,
  };

  // Store hashed refresh token in Redis with TTL matching the JWT's expiry
  await redis.set(
    getRefreshSessionKey(userId, refresh.jti),
    JSON.stringify(session),
    "EX",
    refresh.expiresInSeconds,
  );

  return {
    accessToken: access.token,
    refreshToken: refresh.token,
    refreshExpiresIn: refresh.expiresInSeconds,
  };
}

/**
 * Validates registration eligibility, enforces 5 OTP requests/hour per email,
 * caches pending user state + hashed OTP in Redis, and dispatches the OTP email.
 */
const sendOTP = async (input: RegisterInput): Promise<RegisterResult> => {
  const email = input.email.trim().toLowerCase();

  // Fail fast if email already belongs to a persisted user account
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new ConflictError("Email is already registered");
  }

  const rateLimitKey = getHourlyRateLimitKey(email);
  const requestCount = await redis.incr(rateLimitKey);

  // Set 1-hour expiry on the first request in the window
  if (requestCount === 1) {
    await redis.expire(rateLimitKey, OTP_RATE_LIMIT_WINDOW_SECONDS);
  }

  if (requestCount > MAX_OTP_REQUESTS_PER_HOUR) {
    throw new TooManyRequestsError(
      `Maximum ${MAX_OTP_REQUESTS_PER_HOUR} OTP requests per hour exceeded. Please try again later.`,
    );
  }

  const otpSessionId = randomUUID();
  const sessionKey = getOtpSessionKey(otpSessionId);

  try {
    const [passwordHash, otp] = await Promise.all([
      Bun.password.hash(input.password),
      Promise.resolve(generateOtp()),
    ]);

    // Store pending registration in Redis so unverified signups don't pollute PostgreSQL
    const pendingUser: PendingRegistration = {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email,
      passwordHash,
      otpHash: hashOtp(email, otp),
      attempts: 0,
    };

    await redis.set(
      sessionKey,
      JSON.stringify(pendingUser),
      "EX",
      OTP_TTL_SECONDS,
    );

    await notificationProducer.sendOtpEmail({
      to: email,
      otp,
      firstName: pendingUser.firstName,
      ttlTime: OTP_TTL_SECONDS / 60,
    });

    return {
      otpSessionId,
      expiresIn: OTP_TTL_SECONDS,
    };
  } catch (error) {
    // Roll back session state and refund the hourly quota slot if delivery/persistence fails
    await Promise.allSettled([redis.del(sessionKey), redis.decr(rateLimitKey)]);
    throw error;
  }
};

/**
 * Verifies the OTP against the Redis session, enforces attempt limits,
 * and persists the verified user in PostgreSQL.
 */
const verifyOTP = async ({
  otpSessionId,
  otp,
}: VerifyOtpPayload): Promise<VerifiedUser> => {
  const sessionKey = getOtpSessionKey(otpSessionId);
  const raw = await redis.get(sessionKey);

  if (!raw) {
    throw new BadRequestError("OTP session expired or invalid");
  }

  const pendingUser = JSON.parse(raw) as PendingRegistration;

  if (pendingUser.attempts >= MAX_OTP_VERIFY_ATTEMPTS) {
    await redis.del(sessionKey);
    throw new TooManyRequestsError(
      "Too many invalid OTP attempts. Please request a new OTP.",
    );
  }

  const isMatch = verifyOtpHash(pendingUser.email, otp, pendingUser.otpHash);

  if (!isMatch) {
    pendingUser.attempts += 1;

    if (pendingUser.attempts >= MAX_OTP_VERIFY_ATTEMPTS) {
      await redis.del(sessionKey);
      throw new TooManyRequestsError(
        "Too many invalid OTP attempts. Please request a new OTP.",
      );
    }

    // Preserve remaining session TTL so failed attempts don't extend OTP lifetime
    const ttl = await redis.ttl(sessionKey);
    if (ttl > 0) {
      await redis.set(sessionKey, JSON.stringify(pendingUser), "EX", ttl);
    }

    throw new BadRequestError("Invalid OTP");
  }

  try {
    const user = await prisma.user.create({
      data: {
        firstName: pendingUser.firstName,
        lastName: pendingUser.lastName,
        email: pendingUser.email,
        password: pendingUser.passwordHash,
        emailVerified: true,
      },
      select: USER_PUBLIC_SELECT,
    });

    // Invalidate OTP session and clear hourly quota once registration succeeds
    await Promise.allSettled([
      redis.del(sessionKey),
      redis.del(getHourlyRateLimitKey(pendingUser.email)),
    ]);

    // Welcome email is non-critical; log publish failures without failing verified registration
    void notificationProducer
      .sendWelcomeEmail({ to: user.email, firstName: user.firstName })
      .catch((err) => {
        logger.error(
          "Failed to publish welcome email event after OTP verification",
          err,
        );
      });

    return user;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      await redis.del(sessionKey).catch(() => {});
      throw new ConflictError("Email is already registered");
    }
    throw error;
  }
};

/**
 * Authenticates user credentials and issues an access/refresh token pair.
 */
const loginUser = async (input: LoginInput): Promise<LoginResult> => {
  const email = input.email.trim().toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      ...USER_PUBLIC_SELECT,
      password: true,
    },
  });

  if (!user || !user.password) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const isPasswordValid = await Bun.password.verify(
    input.password,
    user.password,
  );
  if (!isPasswordValid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (!user.emailVerified) {
    throw new ForbiddenError("Please verify your email before logging in");
  }

  const tokens = await issueTokenPair(user.id, user.email);
  const { password: _password, ...safeUser } = user;

  return {
    user: safeUser,
    ...tokens,
  };
};

/**
 * Validates and rotates a refresh token, issuing a new access/refresh token pair.
 */
const refreshAccessToken = async (
  refreshToken: string,
): Promise<AuthTokensResult> => {
  const payload = verifyRefreshToken(refreshToken);
  const sessionKey = getRefreshSessionKey(payload.sub, payload.jti);
  const raw = await redis.get(sessionKey);

  if (!raw) {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  const session = JSON.parse(raw) as StoredRefreshSession;
  if (!verifyTokenHash(refreshToken, session.tokenHash)) {
    await redis.del(sessionKey);
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  // Rotate refresh token on every use so stolen tokens cannot be replayed
  await redis.del(sessionKey);

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true },
  });

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  return issueTokenPair(user.id, user.email);
};

/**
 * Places an access token's JTI on the Redis blocklist until its natural expiration.
 */
const revokeAccessToken = async (jti: string, exp: number): Promise<void> => {
  const remainingTtl = exp - Math.floor(Date.now() / 1000);
  if (remainingTtl > 0) {
    await redis.set(getRevokedAccessTokenKey(jti), "1", "EX", remainingTtl);
  }
};

/**
 * Logs out the caller by revoking the access token (if valid) and removing the refresh session.
 */
const logoutUser = async (
  accessToken?: string | null,
  refreshToken?: string | null,
): Promise<void> => {
  const tasks: Promise<unknown>[] = [];

  if (accessToken) {
    try {
      const payload = verifyAccessToken(accessToken);
      tasks.push(revokeAccessToken(payload.jti, payload.exp));
    } catch {
      // Ignore already expired/invalid access tokens during logout
    }
  }

  if (refreshToken) {
    try {
      const payload = verifyRefreshToken(refreshToken);
      tasks.push(redis.del(getRefreshSessionKey(payload.sub, payload.jti)));
    } catch {
      // Ignore already expired/invalid refresh tokens during logout
    }
  }

  await Promise.allSettled(tasks);
};

const getUserById = async (userId: string): Promise<VerifiedUser> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT,
  });

  if (!user) {
    throw new UnauthorizedError("User not found");
  }

  return user;
};

const GOOGLE_PROVIDER: AuthProviderType = "google";

/**
 * Verifies a Google ID token, resolves or links the user + AuthProvider in PostgreSQL,
 * and issues an access/refresh token pair.
 */
const verifyGoogleIDToken = async (idToken: string): Promise<LoginResult> => {
  const claims = await verifyGoogleIdToken(idToken);

  try {
    const { user, isNewUser } = await prisma.$transaction(async (tx) => {
      // 1. Prefer matching on immutable Google `sub` in case the user's email changed
      const existingProvider = await tx.authProvider.findUnique({
        where: {
          provider_providerId: {
            provider: GOOGLE_PROVIDER,
            providerId: claims.providerId,
          },
        },
        include: {
          user: { select: USER_PUBLIC_SELECT },
        },
      });

      if (existingProvider) {
        if (!existingProvider.user.emailVerified) {
          const updated = await tx.user.update({
            where: { id: existingProvider.user.id },
            data: { emailVerified: true },
            select: USER_PUBLIC_SELECT,
          });
          return { user: updated, isNewUser: false };
        }
        return { user: existingProvider.user, isNewUser: false };
      }

      // 2. Otherwise link Google to an existing account with the same verified email
      const existingUser = await tx.user.findUnique({
        where: { email: claims.email },
        select: USER_PUBLIC_SELECT,
      });

      if (existingUser) {
        await tx.authProvider.create({
          data: {
            userId: existingUser.id,
            provider: GOOGLE_PROVIDER,
            providerId: claims.providerId,
          },
        });

        if (!existingUser.emailVerified) {
          const updated = await tx.user.update({
            where: { id: existingUser.id },
            data: { emailVerified: true },
            select: USER_PUBLIC_SELECT,
          });
          return { user: updated, isNewUser: false };
        }

        return { user: existingUser, isNewUser: false };
      }

      // 3. First-time Google user: create User (no local password) + AuthProvider atomically
      const created = await tx.user.create({
        data: {
          firstName: claims.firstName,
          lastName: claims.lastName,
          email: claims.email,
          emailVerified: true,
          authProviders: {
            create: {
              provider: GOOGLE_PROVIDER,
              providerId: claims.providerId,
            },
          },
        },
        select: USER_PUBLIC_SELECT,
      });

      return { user: created, isNewUser: true };
    });

    const tokens = await issueTokenPair(user.id, user.email);

    if (isNewUser) {
      void notificationProducer
        .sendWelcomeEmail({ to: user.email, firstName: user.firstName })
        .catch((err) => {
          logger.error(
            "Failed to publish welcome email event after Google signup",
            err,
          );
        });
    }

    return {
      user,
      ...tokens,
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new ConflictError("Account link conflict, please retry");
    }
    throw error;
  }
};

export default {
  sendOTP,
  verifyOTP,
  loginUser,
  refreshAccessToken,
  revokeAccessToken,
  logoutUser,
  getUserById,
  verifyGoogleIDToken,
};
