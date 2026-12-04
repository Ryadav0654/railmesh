import { createHash, timingSafeEqual } from "node:crypto";
import otpGenerator from "generate-otp";
import { config } from "../config";

const DEFAULT_OTP_LENGTH = config.DEFAULT_OTP_LENGTH;

export function generateOtp(length: number = DEFAULT_OTP_LENGTH): string {
  return otpGenerator.generate(length);
}

// Bind the OTP hash to the email so an OTP digest can't be replayed across accounts
export function hashOtp(email: string, otp: string): string {
  return createHash("sha256").update(`${email}:${otp}`).digest("hex");
}

export function verifyOtpHash(
  email: string,
  otp: string,
  expectedHash: string,
): boolean {
  const actualBuffer = Buffer.from(hashOtp(email, otp), "hex");
  const expectedBuffer = Buffer.from(expectedHash, "hex");

  if (actualBuffer.length !== expectedBuffer.length) {
    return false;
  }

  // Constant-time comparison prevents timing side-channel leaks
  return timingSafeEqual(actualBuffer, expectedBuffer);
}
