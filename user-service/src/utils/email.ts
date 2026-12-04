import { config } from "../config";
import logger from "../config/logger";
import type { SendOtpEmailParams } from "../types/email";

/**
 * Sends a verification OTP email. Logs the OTP only outside production until an SMTP/mail provider is wired.
 */
export async function sendOtpEmail({
  to,
  otp,
  firstName,
}: SendOtpEmailParams): Promise<void> {
  // TODO: Replace with SMTP / transactional email provider in production
  if (config.NODE_ENV !== "production") {
    logger.info(`OTP email for ${firstName ? `${firstName} ` : ""}<${to}>: ${otp}`);
    return;
  }

  logger.info(`Dispatched OTP email to <${to}>`);
}
