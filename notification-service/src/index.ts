import { config } from "./config";
import logger from "./config/logger";
import notificationConsumer from "./kafka/consumer/notificationConsumer";

async function startService() {
  try {
    await notificationConsumer.start();
    logger.info(`${config.SERVICE_NAME} is running`);
  } catch (error) {
    logger.error("Failed to start notification-service", error);
    process.exit(1);
  }
}

async function shutdown(signal: string) {
  logger.info(`Received ${signal}, shutting down notification-service...`);
  await notificationConsumer.stop();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

void startService();
