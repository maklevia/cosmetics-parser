import { DAY, MINUTE } from "@api/utils/time.js";
import { CookieOptions } from "express";

// The docker compose files set NODE_ENV explicitly per environment
// (production compose -> production, dev compose -> development). A plain
// local dev run has no NODE_ENV and must fall back to development-safe
// cookie flags: production flags (Secure + SameSite=None) over plain http
// are rejected by Safari/Firefox and break auth cookies outside Chromium.
const isProduction = process.env.NODE_ENV === "production";

export const cookiesRefreshOptions: CookieOptions = {
    httpOnly: true,
    sameSite: isProduction ? 'none' : 'strict',
    secure: isProduction,
    path: '/',
    maxAge: 30 * DAY
}

export const cookiesAccessOptions: CookieOptions = {
    httpOnly: true,
    sameSite: isProduction ? 'none' : 'strict',
    secure: isProduction,
    path: '/',
    maxAge: 15 * MINUTE
}
