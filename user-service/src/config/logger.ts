import winston from "winston";
import { config } from "./index";

const logger = winston.createLogger({
  level: config.LOG_LEVEL,
  defaultMeta: { service: config.SERVICE_NAME },
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ timestamp, level, message, service, stack, ...meta }) => {
      const extra = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
      const detail = stack ? `\n${stack}` : extra;
      return `${timestamp} [${level.toUpperCase()}] [${service}]: ${message}${detail}`;
    }),
  ),
  transports: [
    new winston.transports.Console(),
  ],
});

export default logger;
