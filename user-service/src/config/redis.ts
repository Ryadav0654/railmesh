import Redis from "ioredis";
import { config } from "./index";
import logger from "./logger";

// Keep a single reference on globalThis so dev hot-reloads don't leak Redis connections
const globalForRedis = globalThis as unknown as {
  redis?: Redis;
};

function createRedisClient(): Redis {
  const client = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: 3,
    // Back off linearly (100ms, 200ms, ...) capped at 3s on reconnects
    retryStrategy(times) {
      return Math.min(times * 100, 3000);
    },
  });

  client.on("connect", () => {
    logger.info("Redis connected");
  });

  // Attach an error listener so connection drops don't crash the process as unhandled errors
  client.on("error", (err) => {
    logger.error(`Redis error: ${err.message}`);
  });

  return client;
}

// Reuse existing client if already initialized, otherwise create one
export const redis = globalForRedis.redis ?? createRedisClient();

// Cache only outside production (prod runs once without hot-reload)
if (config.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}

export default redis;
