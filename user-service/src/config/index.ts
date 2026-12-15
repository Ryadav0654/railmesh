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

function parseIntRange(
  key: string,
  fallback: string,
  min: number,
  max: number,
): number {
  const raw = getEnv(key, fallback);
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(
      `Invalid ${key}: "${raw}". Expected an integer between ${min} and ${max}`,
    );
  }
  return parsed;
}

function parseUrl(key: string, fallback?: string): string {
  const raw = getEnv(key, fallback);
  try {
    new URL(raw);
    return raw;
  } catch {
    throw new Error(`Invalid ${key}: "${raw}". Expected a valid URL`);
  }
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
  PORT: parseIntRange("PORT", "8001", 1, 65535),
  NODE_ENV: nodeEnv,
  LOG_LEVEL: parseEnum("LOG_LEVEL", LOG_LEVELS, "info"),
  REDIS_URL: parseUrl("REDIS_URL", "redis://localhost:6379"),
  ALLOW_ORIGIN: getEnv("ALLOW_ORIGIN", "*"),
  DATABASE_URL: parseUrl(
    "DATABASE_URL",
    "postgresql://postgres:postgres@localhost:5432/irctc?schema=public",
  ),
  JWT_ACCESS_SECRET:
    nodeEnv === "production"
      ? getEnv("JWT_ACCESS_SECRET")
      : getEnv("JWT_ACCESS_SECRET", "dev-access-secret-change-me"),
  JWT_REFRESH_SECRET:
    nodeEnv === "production"
      ? getEnv("JWT_REFRESH_SECRET")
      : getEnv("JWT_REFRESH_SECRET", "dev-refresh-secret-change-me"),
  JWT_ACCESS_EXPIRES_IN: getEnv("JWT_ACCESS_EXPIRES_IN", "15m"),
  JWT_REFRESH_EXPIRES_IN: getEnv("JWT_REFRESH_EXPIRES_IN", "7d"),
  DEFAULT_OTP_LENGTH: parseIntRange("DEFAULT_OTP_LENGTH", "6", 4, 12),
  GOOGLE_CLIENT_ID:
    nodeEnv === "production"
      ? getEnv("GOOGLE_CLIENT_ID")
      : getEnv("GOOGLE_CLIENT_ID", ""),
  KAFKA_BROKERS: parseList("KAFKA_BROKERS", "localhost:9092"),
  KAFKA_CLIENT_ID: getEnv("KAFKA_CLIENT_ID", pkg.name),
});
