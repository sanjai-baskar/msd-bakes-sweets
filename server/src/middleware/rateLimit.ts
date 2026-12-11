import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const isTest = env.NODE_ENV === 'test';

function makeLimiter(windowMs: number, max: number, keyGenerator?: (req: any) => string) {
  return rateLimit({
    windowMs,
    max: isTest ? 10000 : max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please wait a moment and try again.'
        }
      });
    }
  });
}

export const globalRateLimiter = makeLimiter(15 * 60 * 1000, 300);

export const loginRateLimiter = makeLimiter(15 * 60 * 1000, 10);

export const otpRequestRateLimiter = makeLimiter(
  60 * 60 * 1000,
  5,
  (req) => `otp:${req.body?.phone || req.ip}`
);

export const proofUploadIpLimiter = makeLimiter(60 * 60 * 1000, 20);

export const proofUploadOrderLimiter = makeLimiter(
  60 * 60 * 1000,
  6,
  (req) => `proof:${req.params?.orderNumber || req.ip}`
);
