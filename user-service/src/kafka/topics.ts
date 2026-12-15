export const KAFKA_TOPICS = {
  NOTIFICATION_EMAIL_OTP: "notification.email.otp",
  NOTIFICATION_EMAIL_WELCOME: "notification.email.welcome",
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
