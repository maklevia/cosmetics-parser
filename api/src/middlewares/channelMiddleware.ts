import { ForbiddenError } from "@api/errors/AppError.js";
import { getEnvOrThrow } from "@api/utils/getEnvOrThrow.js";
import { NextFunction, Request, Response } from "express";
import { timingSafeEqual } from "node:crypto";

export const channelMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const validApiKey = getEnvOrThrow('API_KEY');

    const apiKeyHeader = req.headers['x-api-key'];
    const apiKey = Array.isArray(apiKeyHeader) ? apiKeyHeader[0] : apiKeyHeader;

    if (!apiKey) {
        throw new ForbiddenError('Invalid API key');
    }

    const providedKey = Buffer.from(apiKey);
    const expectedKey = Buffer.from(validApiKey);

    if (
        providedKey.length !== expectedKey.length ||
        !timingSafeEqual(providedKey, expectedKey)
    ) {
        throw new ForbiddenError('Invalid API key');
    }

    next();
}
