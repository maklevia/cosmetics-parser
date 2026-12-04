import { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { MINUTE } from "@api/utils/time.js";

// The default in-memory store keeps counters per API process. That matches the
// current single-container deployment; switch to a shared store before running
// more than one API instance.
const rateLimitOptions = {
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) => {
    res.status(429).json({
      status: "error",
      statusCode: 429,
      message: "Too many requests, please try again later",
    });
  },
};

export const globalLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 5 * MINUTE,
  limit: 300,
});

// Brute-force protection for the public auth endpoints.
export const loginLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 10 * MINUTE,
  limit: 10,
});

export const signupLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 60 * MINUTE,
  limit: 5,
});

export const refreshLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 15 * MINUTE,
  limit: 60,
});

// Scraping is expensive, so the budget is per user: one person hammering the
// parse endpoints must not lock out everyone else on the same IP.
export const parseLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 60 * MINUTE,
  limit: 20,
  keyGenerator: (req: Request, res: Response) => {
    const userId = (res.locals.user as { userId?: number } | undefined)?.userId;
    return userId ? `user:${userId}` : ipKeyGenerator(req.ip ?? "");
  },
});
