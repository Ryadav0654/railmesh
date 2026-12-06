import sgMail from "@sendgrid/mail";
import { config } from "../config";
import logger from "../config/logger";
import type {
  EmailMessage,
  SendOtpEmailParams,
  SendWelcomeEmailParams,
} from "../types/email";
import { buildOtpEmail, buildWelcomeEmail } from "../utils/email";
import { ServiceUnavailableError } from "../utils/error";

if (config.SENDGRID_API_KEY) {
  sgMail.setApiKey(config.SENDGRID_API_KEY);
}

async function sendEmail(message: EmailMessage): Promise<void> {
  if (!config.SENDGRID_API_KEY) {
    // Allow local dev/test runs without a SendGrid API key configured
    if (config.NODE_ENV !== "production") {
      logger.info(`[Email Preview] To: <${message.to}> | Subject: ${message.subject}`);
      return;
    }
    throw new ServiceUnavailableError("Email service is not configured");
  }

  try {
    await sgMail.send({
      to: message.to,
      from: {
        email: config.SENDGRID_FROM_EMAIL,
        name: config.SENDGRID_FROM_NAME,
      },
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  } catch (error) {
    logger.error("SendGrid email dispatch failed", error);
    throw new ServiceUnavailableError("Failed to send email via SendGrid");
  }
}

/**
 * Sends a registration verification OTP email via SendGrid (logs OTP only in non-prod preview mode).
 */
export async function sendOtpEmail(params: SendOtpEmailParams): Promise<void> {
  if (!config.SENDGRID_API_KEY && config.NODE_ENV !== "production") {
    logger.info(
      `OTP email for ${params.firstName ? `${params.firstName} ` : ""}<${params.to}>: ${params.otp}`,
    );
    return;
  }

  await sendEmail(buildOtpEmail(params));
}

/**
 * Sends a welcome email via SendGrid after a user completes registration.
 */
export async function sendWelcomeEmail(
  params: SendWelcomeEmailParams,
): Promise<void> {
  await sendEmail(buildWelcomeEmail(params));
}

export default {
  sendOtpEmail,
  sendWelcomeEmail,
};
