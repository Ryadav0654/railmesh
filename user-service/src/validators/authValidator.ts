import { z } from "zod";
import { config } from "../config";
import type {
  GoogleAuthInput,
  LoginInput,
  RegisterInput,
  VerifyOtpInput,
} from "../types/auth";

export const registerSchema: z.ZodType<RegisterInput> = z
  .object({
    firstName: z
      .string("First name is required")
      .trim()
      .min(1, "First name is required")
      .max(50, "First name must be at most 50 characters"),
    lastName: z
      .string("Last name is required")
      .trim()
      .min(1, "Last name is required")
      .max(50, "Last name must be at most 50 characters"),
    email: z.email("Invalid email address").trim().toLowerCase(),
    password: z
      .string("Password is required")
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    confirmPassword: z.string("Confirm password is required"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const verifyOtpSchema: z.ZodType<VerifyOtpInput> = z.object({
  otp: z
    .string("OTP is required")
    .trim()
    .regex(/^\d+$/, "OTP must contain only digits")
    .length(
      config.DEFAULT_OTP_LENGTH,
      `OTP must be ${config.DEFAULT_OTP_LENGTH} digits`,
    ),
});

export const loginSchema: z.ZodType<LoginInput> = z.object({
  email: z.email("Invalid email address").trim().toLowerCase(),
  password: z.string("Password is required").min(1, "Password is required"),
});

export const googleAuthSchema: z.ZodType<GoogleAuthInput> = z.object({
  idToken: z.string("Google ID token is required").trim().min(1, "Google ID token is required"),
});
