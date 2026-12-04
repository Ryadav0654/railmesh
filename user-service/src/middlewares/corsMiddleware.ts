import cors from "cors";
import { config } from "../config";

const allowedOrigins = config.ALLOW_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean);
const allowAll = allowedOrigins.includes("*");

export const corsMiddleware = cors({
  origin: allowAll ? "*" : allowedOrigins,
  credentials: !allowAll,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});
