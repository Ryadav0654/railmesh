import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { config } from "./index";

// Keep a single reference on globalThis so dev hot-reloads don't open extra DB pools
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  // Prisma 7 requires a driver adapter for PostgreSQL connections
  const adapter = new PrismaPg({
    connectionString: config.DATABASE_URL,
  });

  return new PrismaClient({
    adapter,
    log: config.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

// Reuse existing client if already initialized, otherwise create one
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Cache only outside production (prod runs once without hot-reload)
if (config.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
