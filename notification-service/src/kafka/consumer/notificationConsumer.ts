import { z } from "zod";
import {
  connectKafkaConsumer,
  disconnectKafkaConsumer,
  kafkaConsumer,
} from "../../config/kafka";
import logger from "../../config/logger";
import emailService from "../../services/emailService";
import { KAFKA_TOPICS } from "../topics";

const otpEventSchema = z.object({
  to: z.email(),
  otp: z.string().min(1),
  firstName: z.string().optional(),
  ttlTime: z.number().positive().optional(),
});

const welcomeEventSchema = z.object({
  to: z.email(),
  firstName: z.string().min(1),
});

export class NotificationConsumer {
  private static instance: NotificationConsumer;
  private isRunning = false;

  private constructor() {}

  static getInstance() {
    if (!NotificationConsumer.instance) {
      NotificationConsumer.instance = new NotificationConsumer();
    }
    return NotificationConsumer.instance;
  }

  private async handleMessage(topic: string, rawValue: string) {
    let payload: unknown;
    try {
      payload = JSON.parse(rawValue);
    } catch {
      logger.error(`Invalid JSON on topic ${topic}; skipping message`);
      return;
    }

    switch (topic) {
      case KAFKA_TOPICS.NOTIFICATION_EMAIL_OTP: {
        const parsed = otpEventSchema.safeParse(payload);
        if (!parsed.success) {
          logger.error(`Malformed OTP email event: ${parsed.error.message}`);
          return;
        }
        await emailService.sendOtpEmail(parsed.data);
        return;
      }
      case KAFKA_TOPICS.NOTIFICATION_EMAIL_WELCOME: {
        const parsed = welcomeEventSchema.safeParse(payload);
        if (!parsed.success) {
          logger.error(`Malformed welcome email event: ${parsed.error.message}`);
          return;
        }
        await emailService.sendWelcomeEmail(parsed.data);
        return;
      }
      default:
        logger.warn(`Unhandled Kafka topic: ${topic}`);
    }
  }

  async start() {
    if (this.isRunning) return;

    await connectKafkaConsumer();
    await kafkaConsumer.subscribe({
      topics: [
        KAFKA_TOPICS.NOTIFICATION_EMAIL_OTP,
        KAFKA_TOPICS.NOTIFICATION_EMAIL_WELCOME,
      ],
      fromBeginning: true,
    });

    this.isRunning = true;
    logger.info(
      `Subscribed to Kafka topics: ${KAFKA_TOPICS.NOTIFICATION_EMAIL_OTP}, ${KAFKA_TOPICS.NOTIFICATION_EMAIL_WELCOME}`,
    );

    await kafkaConsumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const rawValue = message.value?.toString();
        if (!rawValue) return;

        try {
          await this.handleMessage(topic, rawValue);
        } catch (error) {
          logger.error(
            `Failed processing ${topic}[${partition}] offset ${message.offset}`,
            error,
          );
        }
      },
    });
  }

  async stop() {
    if (!this.isRunning) return;
    await disconnectKafkaConsumer();
    this.isRunning = false;
  }
}

export default NotificationConsumer.getInstance();
