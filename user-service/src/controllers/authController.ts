import type { CookieOptions, Request, Response } from "express";
import { z } from "zod";
import { config } from "../config";
import { extractBearerToken } from "../middlewares/authMiddleware";
import authService from "../services/authService";
import {
  BadRequestError,
  UnauthorizedError,
  ValidationError,
} from "../utils/error";
import {
  googleAuthSchema,
  loginSchema,
  registerSchema,
  verifyOtpSchema,
} from "../validators/authValidator";

const OTP_COOKIE_NAME = "otpSessionId";
const REFRESH_COOKIE_NAME = "refreshToken";

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: config.NODE_ENV === "production",
};

function setRefreshCookie(
  res: Response,
  refreshToken: string,
  refreshExpiresIn: number,
): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions,
    maxAge: refreshExpiresIn * 1000,
  });
}

/**
 * Initiates user registration by validating input, sending a verification OTP,
 * and storing the otpSessionId in an HttpOnly cookie.
 */
export const registerUser = async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ValidationError(
      "Invalid registration data",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const result = await authService.sendOTP(parsed.data);

  res.cookie(OTP_COOKIE_NAME, result.otpSessionId, {
    ...baseCookieOptions,
    maxAge: result.expiresIn * 1000,
  });

  return res.status(200).json({
    success: true,
    message: "OTP sent successfully",
    data: { expiresIn: result.expiresIn },
  });
};

/**
 * Completes user registration by reading otpSessionId from the cookie,
 * verifying the OTP, and creating the user record.
 */
export const verifyOTP = async (req: Request, res: Response) => {
  const otpSessionId = req.cookies?.[OTP_COOKIE_NAME];

  if (typeof otpSessionId !== "string" || !otpSessionId.trim()) {
    throw new BadRequestError("OTP session cookie is missing");
  }

  const parsed = verifyOtpSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ValidationError(
      "Invalid OTP",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const user = await authService.verifyOTP({
    otpSessionId: otpSessionId.trim(),
    otp: parsed.data.otp,
  });

  res.clearCookie(OTP_COOKIE_NAME, baseCookieOptions);

  return res.status(201).json({
    success: true,
    message: "Email verified and user registered successfully",
    data: { user },
  });
};

/**
 * Authenticates a user, returns an access token, and stores the refresh token in an HttpOnly cookie.
 */
export const loginUser = async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ValidationError(
      "Invalid login credentials",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const { user, accessToken, refreshToken, refreshExpiresIn } =
    await authService.loginUser(parsed.data);

  setRefreshCookie(res, refreshToken, refreshExpiresIn);

  return res.status(200).json({
    success: true,
    message: "Login successful",
    data: { accessToken, user },
  });
};

/**
 * Rotates the refresh token cookie and returns a new access token.
 */
export const refreshToken = async (req: Request, res: Response) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];

  if (typeof token !== "string" || !token.trim()) {
    throw new UnauthorizedError("Refresh token cookie is missing");
  }

  const {
    accessToken,
    refreshToken: nextRefreshToken,
    refreshExpiresIn,
  } = await authService.refreshAccessToken(token.trim());

  setRefreshCookie(res, nextRefreshToken, refreshExpiresIn);

  return res.status(200).json({
    success: true,
    message: "Token refreshed successfully",
    data: { accessToken },
  });
};

/**
 * Revokes the authenticated caller's current access token.
 */
export const revokeAccessToken = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError("Unauthorized");
  }

  await authService.revokeAccessToken(req.user.jti, req.user.exp);

  return res.status(200).json({
    success: true,
    message: "Access token revoked successfully",
  });
};

/**
 * Logs out by revoking the access token and deleting the refresh session cookie.
 */
export const logoutUser = async (req: Request, res: Response) => {
  const accessToken = extractBearerToken(req.headers.authorization);
  const cookieRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  await authService.logoutUser(
    accessToken,
    typeof cookieRefreshToken === "string" ? cookieRefreshToken.trim() : null,
  );

  res.clearCookie(REFRESH_COOKIE_NAME, baseCookieOptions);

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

/**
 * Returns the currently authenticated user's profile.
 */
export const getMe = async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError("Unauthorized");
  }

  const user = await authService.getUserById(req.user.id);

  return res.status(200).json({
    success: true,
    data: { user },
  });
};


/**
 * Verifies a Google ID token, links or creates the user account, and issues auth tokens.
 */
export const verifyGoogleIDToken = async (req: Request, res: Response) => {
  const parsed = googleAuthSchema.safeParse(req.body ?? {});

  if (!parsed.success) {
    throw new ValidationError(
      "Invalid Google ID token payload",
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const { user, accessToken, refreshToken, refreshExpiresIn } =
    await authService.verifyGoogleIDToken(parsed.data.idToken);

  setRefreshCookie(res, refreshToken, refreshExpiresIn);

  return res.status(200).json({
    success: true,
    message: "Google authentication successful",
    data: { accessToken, user },
  });
};