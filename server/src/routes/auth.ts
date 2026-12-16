import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { normalizePhone, requireAuth } from '../middleware/auth';
import { loginRateLimiter, otpRequestRateLimiter } from '../middleware/rateLimit';
import { validate } from '../middleware/validate';
import { User } from '../models/User';
import { AppError } from '../utils/errors';
import {
  generateRefreshToken,
  hashToken,
  parseDurationMs,
  signAccessToken
} from '../utils/tokens';

const router = Router();

const REFRESH_COOKIE_NAME = 'bakery_refresh_token';

function setRefreshCookie(res: any, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    // In production the frontend (Vercel) and API (Render/Railway) are on
    // different sites, so the cookie must be SameSite=None to be sent cross-site.
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: parseDurationMs(env.REFRESH_TOKEN_TTL),
    path: '/api/v1/auth'
  });
}

function clearRefreshCookie(res: any): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/api/v1/auth'
  });
}

function serializeUser(user: any) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    branchId: user.branchId ? String(user.branchId) : undefined,
    mustChangePassword: Boolean(user.mustChangePassword)
  };
}

// In-memory OTP store for mock / dev mode (cleaned up on verify)
const otpStore = new Map<string, { code: string; expiresAt: number }>();

const adminLoginSchema = z
  .object({
    email: z.string().email().transform((v) => v.toLowerCase().trim()),
    password: z.string().min(1)
  })
  .strict();

router.post(
  '/admin/login',
  loginRateLimiter,
  validate({ body: adminLoginSchema }),
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email, role: { $in: ['admin', 'staff'] } });
      if (!user || !user.passwordHash || !user.isActive) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
      }

      if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
        throw new AppError(
          429,
          'ACCOUNT_LOCKED',
          'Account temporarily locked due to failed attempts. Try again in 15 minutes.'
        );
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        const attempts = (user.failedLoginAttempts || 0) + 1;
        const update: Record<string, unknown> = { failedLoginAttempts: attempts };
        if (attempts >= 5) {
          update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
          update.failedLoginAttempts = 0;
        }
        await User.updateOne({ _id: user._id }, { $set: update });
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid email or password');
      }

      const refreshToken = generateRefreshToken();
      const refreshHash = hashToken(refreshToken);
      const refreshExpires = new Date(Date.now() + parseDurationMs(env.REFRESH_TOKEN_TTL));

      await User.updateOne(
        { _id: user._id },
        {
          $set: {
            failedLoginAttempts: 0,
            lockUntil: null,
            lastLoginAt: new Date()
          },
          $push: {
            refreshTokens: {
              $each: [{ tokenHash: refreshHash, expiresAt: refreshExpires }],
              $slice: -10
            }
          }
        }
      );

      const accessToken = signAccessToken({
        sub: String(user._id),
        role: user.role,
        branchId: user.branchId ? String(user.branchId) : undefined
      });

      setRefreshCookie(res, refreshToken);
      res.json({
        data: {
          accessToken,
          user: serializeUser(user)
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

const directCustomerLoginSchema = z
  .object({
    phone: z.string().min(10).max(20),
    name: z.string().trim().min(1).max(80).optional()
  })
  .strict();

router.post(
  '/customer/login',
  loginRateLimiter,
  validate({ body: directCustomerLoginSchema }),
  async (req, res, next) => {
    try {
      const phone = normalizePhone(req.body.phone);
      if (!/^\+\d{10,15}$/.test(phone)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 10-digit mobile number', {
          phone: 'Invalid phone number'
        });
      }

      const { name } = req.body;
      let user = await User.findOne({ phone });
      if (!user) {
        user = await User.create({
          name: name || 'Valued Guest',
          phone,
          role: 'customer',
          isActive: true
        });
      } else if (name && user.name === 'Valued Guest') {
        user.name = name;
        await user.save();
      }

      if (!user.isActive) {
        throw new AppError(403, 'FORBIDDEN', 'Account is inactive');
      }

      const refreshToken = generateRefreshToken();
      const refreshHash = hashToken(refreshToken);
      const refreshExpires = new Date(Date.now() + parseDurationMs(env.REFRESH_TOKEN_TTL));

      await User.updateOne(
        { _id: user._id },
        {
          $set: { lastLoginAt: new Date() },
          $push: {
            refreshTokens: {
              $each: [{ tokenHash: refreshHash, expiresAt: refreshExpires }],
              $slice: -10
            }
          }
        }
      );

      const accessToken = signAccessToken({
        sub: String(user._id),
        role: user.role
      });

      setRefreshCookie(res, refreshToken);
      res.json({
        data: {
          accessToken,
          user: serializeUser(user)
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

const otpRequestSchema = z
  .object({
    phone: z.string().min(10).max(20)
  })
  .strict();

router.post(
  '/customer/otp/request',
  otpRequestRateLimiter,
  validate({ body: otpRequestSchema }),
  async (req, res, next) => {
    try {
      const phone = normalizePhone(req.body.phone);
      if (!/^\+\d{10,15}$/.test(phone)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 10-digit mobile number', {
          phone: 'Invalid phone number'
        });
      }

      const code = env.OTP_MODE === 'mock' ? env.OTP_MOCK_CODE : String(Math.floor(100000 + Math.random() * 900000));
      otpStore.set(phone, { code, expiresAt: Date.now() + 10 * 60 * 1000 });

      res.json({
        data: {
          sent: true,
          ...(env.NODE_ENV !== 'production' ? { hint: 'Mock OTP mode enabled (123456)' } : {})
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

const otpVerifySchema = z
  .object({
    phone: z.string().min(10).max(20),
    otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits'),
    name: z.string().trim().min(1).max(80).optional()
  })
  .strict();

router.post(
  '/customer/otp/verify',
  loginRateLimiter,
  validate({ body: otpVerifySchema }),
  async (req, res, next) => {
    try {
      const phone = normalizePhone(req.body.phone);
      const { otp, name } = req.body;
      const entry = otpStore.get(phone);

      const isMockMatch = env.OTP_MODE === 'mock' && otp === env.OTP_MOCK_CODE;
      const isStoredMatch = entry && entry.expiresAt > Date.now() && entry.code === otp;

      if (!isMockMatch && !isStoredMatch) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired OTP');
      }
      otpStore.delete(phone);

      let user = await User.findOne({ phone });
      if (!user) {
        user = await User.create({
          name: name || 'Valued Guest',
          phone,
          role: 'customer',
          isActive: true
        });
      } else if (name && user.name === 'Valued Guest') {
        user.name = name;
        await user.save();
      }

      if (!user.isActive) {
        throw new AppError(403, 'FORBIDDEN', 'Account is inactive');
      }

      const refreshToken = generateRefreshToken();
      const refreshHash = hashToken(refreshToken);
      const refreshExpires = new Date(Date.now() + parseDurationMs(env.REFRESH_TOKEN_TTL));

      await User.updateOne(
        { _id: user._id },
        {
          $set: { lastLoginAt: new Date() },
          $push: {
            refreshTokens: {
              $each: [{ tokenHash: refreshHash, expiresAt: refreshExpires }],
              $slice: -10
            }
          }
        }
      );

      const accessToken = signAccessToken({
        sub: String(user._id),
        role: user.role
      });

      setRefreshCookie(res, refreshToken);
      res.json({
        data: {
          accessToken,
          user: serializeUser(user)
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/refresh', async (req, res, next) => {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Missing refresh token');
    }

    const oldHash = hashToken(token);
    const now = new Date();
    const user = await User.findOne({
      refreshTokens: {
        $elemMatch: {
          tokenHash: oldHash,
          expiresAt: { $gt: now }
        }
      }
    });

    if (!user || !user.isActive) {
      clearRefreshCookie(res);
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired refresh token');
    }

    const newRefreshToken = generateRefreshToken();
    const newHash = hashToken(newRefreshToken);
    const newExpires = new Date(Date.now() + parseDurationMs(env.REFRESH_TOKEN_TTL));

    await User.updateOne(
      { _id: user._id },
      {
        $pull: { refreshTokens: { tokenHash: oldHash } }
      }
    );
    await User.updateOne(
      { _id: user._id },
      {
        $push: {
          refreshTokens: {
            $each: [{ tokenHash: newHash, expiresAt: newExpires }],
            $slice: -10
          }
        }
      }
    );

    const accessToken = signAccessToken({
      sub: String(user._id),
      role: user.role,
      branchId: user.branchId ? String(user.branchId) : undefined
    });

    setRefreshCookie(res, newRefreshToken);
    res.json({
      data: {
        accessToken,
        user: serializeUser(user)
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (token) {
      const tokenHash = hashToken(token);
      await User.updateOne(
        { 'refreshTokens.tokenHash': tokenHash },
        { $pull: { refreshTokens: { tokenHash } } }
      );
    }
    clearRefreshCookie(res);
    res.json({ data: { ok: true } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({
    data: {
      user: req.user
    }
  });
});

export default router;
