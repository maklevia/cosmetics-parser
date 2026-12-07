import { Request, Response } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { HOUR, MINUTE } from "@api/utils/time.js";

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

export const perIpLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 5 * MINUTE,
  limit: 300,
});

// Server-wide ceiling across all clients. The constant key shares one counter,
// so a distributed flood cannot bypass it by rotating IPs.
export const budgetLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: MINUTE,
  limit: 300,
  keyGenerator: () => "api-budget",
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

// Shared hourly budget for the scraping endpoints, on top of the per-user limit.
export const parseBudgetLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: HOUR,
  limit: 60,
  keyGenerator: () => "parse-budget",
});

export const parseLimiter = rateLimit({
  ...rateLimitOptions,
  windowMs: 60 * MINUTE,
  limit: 20,
  keyGenerator: (req: Request, res: Response) => {
    const userId = (res.locals.user as { userId?: number } | undefined)?.userId;
    return userId ? `user:${userId}` : ipKeyGenerator(req.ip ?? "");
  },
});
