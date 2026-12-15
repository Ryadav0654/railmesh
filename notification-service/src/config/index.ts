import pkg from "../../package.json" with { type: "json" };
import type { AppConfig, LogLevel, NodeEnv } from "../types/config";

const NODE_ENVS: readonly NodeEnv[] = ["development", "production", "test"];
const LOG_LEVELS: readonly LogLevel[] = ["debug", "info", "warn", "error"];

function getEnv(key: string, fallback?: string): string {
  const raw = process.env[key]?.trim();
  if (raw) {
    return raw;
  }
  if (fallback !== undefined) {
    return fallback;
  }
  throw new Error(`Missing required environment variable: ${key}`);
}

function parseEnum<const T extends readonly string[]>(
  key: string,
  allowed: T,
  fallback: T[number],
): T[number] {
  const value = getEnv(key, fallback);
  if (allowed.includes(value)) {
    return value as T[number];
  }
  throw new Error(
    `Invalid ${key}: "${value}". Expected one of: ${allowed.join(", ")}`,
  );
}

function parseList(key: string, fallback: string): readonly string[] {
  const items = getEnv(key, fallback)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (items.length === 0) {
    throw new Error(`Invalid ${key}: expected at least one value`);
  }

  return Object.freeze(items);
}

const nodeEnv = parseEnum("NODE_ENV", NODE_ENVS, "development");

/** Validated, immutable service configuration loaded from environment variables. */
export const config: AppConfig = Object.freeze({
  SERVICE_NAME: getEnv("SERVICE_NAME", pkg.name),
  NODE_ENV: nodeEnv,
  LOG_LEVEL: parseEnum("LOG_LEVEL", LOG_LEVELS, "info"),
  KAFKA_BROKERS: parseList("KAFKA_BROKERS", "localhost:9092"),
  KAFKA_CLIENT_ID: getEnv("KAFKA_CLIENT_ID", pkg.name),
  KAFKA_GROUP_ID: getEnv("KAFKA_GROUP_ID", "notification-service-group"),
  SENDGRID_API_KEY:
    nodeEnv === "production"
      ? getEnv("SENDGRID_API_KEY")
      : getEnv("SENDGRID_API_KEY", ""),
  SENDGRID_FROM_EMAIL:
    nodeEnv === "production"
      ? getEnv("SENDGRID_FROM_EMAIL")
      : getEnv("SENDGRID_FROM_EMAIL", "no-reply@irctc.local"),
  SENDGRID_FROM_NAME: getEnv("SENDGRID_FROM_NAME", "RailMesh"),
});
