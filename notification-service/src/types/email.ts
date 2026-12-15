export interface SendOtpEmailParams {
  to: string;
  otp: string;
  firstName?: string;
  ttlTime?: number;
}

export interface SendWelcomeEmailParams {
  to: string;
  firstName: string;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}
