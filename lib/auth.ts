import { cache } from "react";
import { auth as clerkAuth } from "@clerk/nextjs/server";
import { prisma } from "./prisma";
import { logger } from "./logger";

export const auth = cache(async () => {
  const { userId } = await clerkAuth();
  if (!userId) return null;

  try {
    const user = await prisma.user.findUnique({ where: { clerkId: userId } });

    if (!user) return null;

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  } catch (error) {
    logger.error("Failed to resolve authenticated Clerk user", { error });
    throw error;
  }
});
