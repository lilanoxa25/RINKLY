import { PrismaClient } from "@prisma/client";
import { env } from "../config/env";

declare global {
  // eslint-disable-next-line no-var
  var __rinklyPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__rinklyPrisma ??
  new PrismaClient({
    log: env.isProduction ? ["error"] : ["warn", "error"],
  });

if (!env.isProduction) {
  global.__rinklyPrisma = prisma;
}
