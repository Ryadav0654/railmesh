export type NodeEnv = "development" | "production" | "test";
export type LogLevel = "debug" | "info" | "warn" | "error";

export interface AppConfig {
  readonly SERVICE_NAME: string;
  readonly NODE_ENV: NodeEnv;
  readonly LOG_LEVEL: LogLevel;
  readonly KAFKA_BROKERS: readonly string[];
  readonly KAFKA_CLIENT_ID: string;
  readonly KAFKA_GROUP_ID: string;
  readonly SENDGRID_API_KEY: string;
  readonly SENDGRID_FROM_EMAIL: string;
  readonly SENDGRID_FROM_NAME: string;
}
