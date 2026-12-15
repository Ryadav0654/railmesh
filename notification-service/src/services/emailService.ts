import sgMail from "@sendgrid/mail";
import { config } from "../config";
import logger from "../config/logger";
import type {
  EmailMessage,
  SendOtpEmailParams,
  SendWelcomeEmailParams,
} from "../types/email";
import { buildOtpEmail, buildWelcomeEmail } from "../utils/email";

if (config.SENDGRID_API_KEY) {
  sgMail.setApiKey(config.SENDGRID_API_KEY);
}

interface SendGridErrorLike {
  code?: number;
  message?: string;
  response?: {
    statusCode?: number;
    body?: {
      errors?: Array<{ message?: string; field?: string }>;
    };
  };
}

async function sendEmail(message: EmailMessage): Promise<void> {
  if (!config.SENDGRID_API_KEY) {
    // Allow local dev/test runs without a SendGrid API key configured
    if (config.NODE_ENV !== "production") {
      logger.info(
        `[Email Preview] To: <${message.to}> | Subject: ${message.subject}`,
      );
      return;
    }
    throw new Error("SENDGRID_API_KEY is required in production");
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
    logger.info(`Email sent via SendGrid to <${message.to}> (${message.subject})`);
  } catch (error) {
    const sgErr = error as SendGridErrorLike;
    const status = sgErr.response?.statusCode ?? sgErr.code;
    const reasons = sgErr.response?.body?.errors
      ?.map((e) => e.message)
      .filter(Boolean)
      .join("; ");

    logger.error(
      `SendGrid rejected email to <${message.to}> (status=${status ?? "unknown"}): ${reasons || sgErr.message || "Unknown error"}`,
    );
    throw error;
  }
}

export async function sendOtpEmail(params: SendOtpEmailParams): Promise<void> {
  if (!config.SENDGRID_API_KEY && config.NODE_ENV !== "production") {
    logger.info(
      `OTP email for ${params.firstName ? `${params.firstName} ` : ""}<${params.to}>: ${params.otp}`,
    );
    return;
  }

  await sendEmail(buildOtpEmail(params));
}

export async function sendWelcomeEmail(
  params: SendWelcomeEmailParams,
): Promise<void> {
  await sendEmail(buildWelcomeEmail(params));
}

export default {
  sendOtpEmail,
  sendWelcomeEmail,
};
