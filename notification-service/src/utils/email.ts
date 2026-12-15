import type {
  EmailMessage,
  SendOtpEmailParams,
  SendWelcomeEmailParams,
} from "../types/email";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildOtpEmail({
  to,
  otp,
  firstName,
  ttlTime = 5,
}: SendOtpEmailParams): EmailMessage {
  const safeName = firstName ? escapeHtml(firstName) : "Traveler";
  const safeOtp = escapeHtml(otp);
  const greetingName = firstName || "Traveler";

  return {
    to,
    subject: "Your RailMesh Verification Code",
    text: `Hi ${greetingName},\n\nYour verification OTP is: ${otp}\n\nThis code expires in ${ttlTime} minutes. If you did not request this, please ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
        <h2 style="color: #0f172a;">Verify your email address</h2>
        <p>Hi ${safeName},</p>
        <p>Use the following one-time verification code to complete your RailMesh registration:</p>
        <div style="margin: 24px 0; padding: 16px; background: #f1f5f9; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #0f172a;">
          ${safeOtp}
        </div>
        <p style="font-size: 14px; color: #475569;">This code expires in ${ttlTime} minutes. Do not share it with anyone.</p>
      </div>
    `.trim(),
  };
}

export function buildWelcomeEmail({
  to,
  firstName,
}: SendWelcomeEmailParams): EmailMessage {
  const safeName = escapeHtml(firstName || "Traveler");
  const greetingName = firstName || "Traveler";

  return {
    to,
    subject: "Welcome to RailMesh!",
    text: `Hi ${greetingName},\n\nWelcome to RailMesh! Your account has been verified and is ready to use.\n\nHappy travels!`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
        <h2 style="color: #0f172a;">Welcome to RailMesh, ${safeName}!</h2>
        <p>Your account is now verified and ready for booking journeys across India.</p>
        <p style="font-size: 14px; color: #475569;">If you did not create this account, please contact support immediately.</p>
      </div>
    `.trim(),
  };
}
