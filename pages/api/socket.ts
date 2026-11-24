import type { NextApiRequest, NextApiResponse } from "next";

/**
 * Real-time delivery is deliberately unavailable until the application has a
 * server-authenticated and resource-authorized transport. The previous route
 * trusted client-supplied user and workspace identifiers and could persist
 * cross-tenant data.
 */
export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  return res.status(503).json({
    error: "Real-time delivery is temporarily unavailable.",
  });
}
