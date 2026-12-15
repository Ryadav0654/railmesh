import { connectKafkaProducer, kafkaProducer } from "../../config/kafka";
import logger from "../../config/logger";
import type {
  SendOtpEmailParams,
  SendWelcomeEmailParams,
} from "../../types/email";
import { ServiceUnavailableError } from "../../utils/error";
import { KAFKA_TOPICS } from "../topics";

export class NotificationProducer {
  private static instance: NotificationProducer;

  private constructor() {}

  static getInstance() {
    if (!NotificationProducer.instance) {
      NotificationProducer.instance = new NotificationProducer();
    }
    return NotificationProducer.instance;
  }

  private async sendMessage(topic: string, key: string, payload: unknown) {
    try {
      await connectKafkaProducer();
      const result = await kafkaProducer.send({
        topic,
        messages: [
          {
            key,
            value: JSON.stringify(payload),
            timestamp: Date.now().toString(),
          },
        ],
      });
      logger.info(`Message sent to kafka topic: ${topic}`, {
        key,
        partition: result[0]?.partition,
        offset: result[0]?.offset,
      });
    } catch (error) {
      logger.error(`Failed to send Kafka message to ${topic}`, error);
      throw new ServiceUnavailableError("Notification queue is unavailable");
    }
  }

  async sendOtpEmail(payload: SendOtpEmailParams) {
    await this.sendMessage(
      KAFKA_TOPICS.NOTIFICATION_EMAIL_OTP,
      `otp-${payload.to}`,
      payload,
    );
  }

  async sendWelcomeEmail(payload: SendWelcomeEmailParams) {
    await this.sendMessage(
      KAFKA_TOPICS.NOTIFICATION_EMAIL_WELCOME,
      payload.to,
      payload,
    );
  }
}

export default NotificationProducer.getInstance();
