import type { Role } from "@prisma/client";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        clubId: string;
        role: Role;
        membershipId: string;
      };
    }
  }
}

export {};
