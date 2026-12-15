import { Kafka, logLevel, type Consumer } from "kafkajs";
import { config } from "./index";
import logger from "./logger";

// Keep Kafka client/consumer on globalThis so dev hot-reloads don't leak consumer connections
const globalForKafka = globalThis as unknown as {
  kafka?: Kafka;
  kafkaConsumer?: Consumer;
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

export const kafkaConsumer =
  globalForKafka.kafkaConsumer ??
  kafka.consumer({
    groupId: config.KAFKA_GROUP_ID,
  });

if (config.NODE_ENV !== "production") {
  globalForKafka.kafka = kafka;
  globalForKafka.kafkaConsumer = kafkaConsumer;
}

let isConsumerConnected = false;

export async function connectKafkaConsumer(): Promise<void> {
  if (!isConsumerConnected) {
    await kafkaConsumer.connect();
    isConsumerConnected = true;
    logger.info("Kafka consumer connected");
  }
}

export async function disconnectKafkaConsumer(): Promise<void> {
  if (isConsumerConnected) {
    await kafkaConsumer.disconnect();
    isConsumerConnected = false;
    logger.info("Kafka consumer disconnected");
  }
}

export default kafka;
