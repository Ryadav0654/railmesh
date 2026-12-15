import { Kafka, logLevel, type Consumer, type Producer } from "kafkajs";
import { config } from "./index";
import logger from "./logger";

// Keep singletons on globalThis so dev hot-reloads don't create extra Kafka clients/producers
const globalForKafka = globalThis as unknown as {
  kafka?: Kafka;
  kafkaProducer?: Producer;
};

const KAFKA_LOG_LEVEL_MAP: Record<typeof config.LOG_LEVEL, logLevel> = {
  debug: logLevel.DEBUG,
  info: logLevel.INFO,
  warn: logLevel.WARN,
  error: logLevel.ERROR,
};

function createKafkaClient(): Kafka {
  return new Kafka({
    clientId: config.KAFKA_CLIENT_ID,
    brokers: [...config.KAFKA_BROKERS],
    logLevel: KAFKA_LOG_LEVEL_MAP[config.LOG_LEVEL],
    retry: {
      initialRetryTime: 300,
      retries: 8,
      maxRetryTime: 3000,
    },
  });
}

export const kafka = globalForKafka.kafka ?? createKafkaClient();

export const kafkaProducer =
  globalForKafka.kafkaProducer ??
  kafka.producer({
    allowAutoTopicCreation: true,
    transactionTimeout: 30000,
    idempotent: true, // Ensure exactly-once delivery
    maxInFlightRequests: 5,
    retry: {
      retries: 5,
    },
  });

// Cache only outside production (prod runs once without hot-reload)
if (config.NODE_ENV !== "production") {
  globalForKafka.kafka = kafka;
  globalForKafka.kafkaProducer = kafkaProducer;
}

let isKafkaConnected = false;

export async function connectKafkaProducer(): Promise<void> {
  if (!isKafkaConnected) {
    await kafkaProducer.connect();
    isKafkaConnected = true;
    logger.info("Kafka producer connected");
  }
}

export async function disconnectKafkaProducer(): Promise<void> {
  if (isKafkaConnected) {
    await kafkaProducer.disconnect();
    isKafkaConnected = false;
    logger.info("Kafka producer disconnected");
  }
}

// graceful shutdown for Kafka producer
process.on("SIGINT", disconnectKafkaProducer);
process.on("SIGTERM", disconnectKafkaProducer);

export default kafka;
