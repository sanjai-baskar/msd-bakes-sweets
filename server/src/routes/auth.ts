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

function serializeAddress(address: any) {
  return {
    id: address._id ? String(address._id) : undefined,
    label: address.label,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    pincode: address.pincode,
    landmark: address.landmark
  };
}

function serializeUser(user: any) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    branchId: user.branchId ? String(user.branchId) : undefined,
    mustChangePassword: Boolean(user.mustChangePassword),
    addresses: Array.isArray(user.addresses) ? user.addresses.map(serializeAddress) : []
  };
}

async function createSession(user: any, res: any) {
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
    role: user.role,
    branchId: user.branchId ? String(user.branchId) : undefined
  });

  setRefreshCookie(res, refreshToken);
  return {
    accessToken,
    user: serializeUser(user)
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

const registerCustomerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required').max(80),
    phone: z.string().trim().min(10).max(20),
    email: z
      .union([z.string().trim().email('Enter a valid email').max(120), z.literal('')])
      .optional(),
    password: z.string().min(6, 'Password must be at least 6 characters').max(100)
  })
  .strict();

router.post(
  '/customer/register',
  loginRateLimiter,
  validate({ body: registerCustomerSchema }),
  async (req, res, next) => {
    try {
      const phone = normalizePhone(req.body.phone);
      if (!/^\+\d{10,15}$/.test(phone)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 10-digit mobile number', {
          phone: 'Invalid phone number'
        });
      }

      const email = req.body.email ? req.body.email.toLowerCase() : undefined;
      const orFilter: Record<string, unknown>[] = [{ phone }];
      if (email) orFilter.push({ email });
      const existing = await User.findOne({ $or: orFilter });

      if (existing) {
        // Legacy phone-only accounts (created before passwords) can be claimed
        // by registering with the same mobile number.
        if (existing.role === 'customer' && !existing.passwordHash) {
          existing.name = req.body.name;
          existing.passwordHash = await bcrypt.hash(req.body.password, 10);
          if (email && email !== existing.email) {
            const emailTaken = await User.findOne({ email, _id: { $ne: existing._id } });
            if (emailTaken) {
              throw new AppError(409, 'CONFLICT', 'An account with this email already exists', {
                email: 'Already registered'
              });
            }
            existing.email = email;
          }
          existing.failedLoginAttempts = 0;
          existing.lockUntil = undefined;
          await existing.save();
          const session = await createSession(existing, res);
          res.status(201).json({ data: session });
          return;
        }
        const isPhone = existing.phone === phone;
        throw new AppError(
          409,
          'CONFLICT',
          isPhone
            ? 'An account with this mobile number already exists. Please sign in.'
            : 'An account with this email already exists. Please sign in.',
          isPhone ? { phone: 'Already registered' } : { email: 'Already registered' }
        );
      }

      const passwordHash = await bcrypt.hash(req.body.password, 10);
      const user = await User.create({
        name: req.body.name,
        phone,
        ...(email ? { email } : {}),
        passwordHash,
        role: 'customer',
        isActive: true
      });

      const session = await createSession(user, res);
      res.status(201).json({ data: session });
    } catch (err) {
      next(err);
    }
  }
);

const directCustomerLoginSchema = z
  .object({
    phone: z.string().min(10).max(20),
    password: z.string().min(1).max(100).optional(),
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

      const { name, password } = req.body;
      let user = await User.findOne({ phone });
      if (!user) {
        if (password) {
          throw new AppError(
            401,
            'UNAUTHENTICATED',
            'No account found for this mobile number. Please create an account first.',
            { phone: 'No account found' }
          );
        }
        // Preserve the original phone-only quick login for legacy API callers.
        user = await User.create({
          name: name || 'Valued Guest',
          phone,
          role: 'customer',
          isActive: true
        });
      } else {
        if (!user.isActive) {
          throw new AppError(403, 'FORBIDDEN', 'Account is inactive');
        }

        if (user.passwordHash) {
          if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
            throw new AppError(
              429,
              'ACCOUNT_LOCKED',
              'Account temporarily locked due to failed attempts. Try again in 15 minutes.'
            );
          }

          const valid = password ? await bcrypt.compare(password, user.passwordHash) : false;
          if (!valid) {
            const attempts = (user.failedLoginAttempts || 0) + 1;
            const update: Record<string, unknown> = { failedLoginAttempts: attempts };
            if (attempts >= 5) {
              update.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
              update.failedLoginAttempts = 0;
            }
            await User.updateOne({ _id: user._id }, { $set: update });
            throw new AppError(401, 'UNAUTHENTICATED', 'Invalid mobile number or password');
          }

          await User.updateOne(
            { _id: user._id },
            { $set: { failedLoginAttempts: 0, lockUntil: null } }
          );
        } else {
          // Legacy accounts without a password: upgrade them if a password is supplied.
          if (password) {
            user.passwordHash = await bcrypt.hash(password, 10);
          }
          if (name && user.name === 'Valued Guest') {
            user.name = name;
          }
          if (password || name) await user.save();
        }
      }

      if (!user.isActive) {
        throw new AppError(403, 'FORBIDDEN', 'Account is inactive');
      }

      const session = await createSession(user, res);
      res.json({ data: session });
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

const profileAddressSchema = z
  .object({
    label: z.string().trim().max(40).optional(),
    line1: z.string().trim().min(3, 'Street address is required').max(200),
    line2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2, 'City is required').max(80),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit pincode'),
    landmark: z.string().trim().max(120).optional()
  })
  .strict();

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is required').max(80).optional(),
    email: z
      .union([z.string().trim().email('Enter a valid email').max(120), z.literal('')])
      .optional(),
    phone: z.string().trim().min(10).max(20).optional(),
    address: profileAddressSchema.optional()
  })
  .strict();

router.patch(
  '/profile',
  requireAuth,
  validate({ body: updateProfileSchema }),
  async (req, res, next) => {
    try {
      const user = await User.findById(req.user!.id);
      if (!user) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Account not found or inactive');
      }

      if (req.body.name !== undefined) {
        user.name = req.body.name;
      }

      if (req.body.email !== undefined) {
        const email = req.body.email ? req.body.email.toLowerCase() : undefined;
        if (email && email !== user.email) {
          const conflict = await User.findOne({ email, _id: { $ne: user._id } }).lean();
          if (conflict) {
            throw new AppError(409, 'CONFLICT', 'This email is already used by another account', {
              email: 'Already registered'
            });
          }
        }
        user.email = email;
      }

      if (req.body.phone !== undefined) {
        const phone = normalizePhone(req.body.phone);
        if (!/^\+\d{10,15}$/.test(phone)) {
          throw new AppError(400, 'VALIDATION_ERROR', 'Enter a valid 10-digit mobile number', {
            phone: 'Invalid phone number'
          });
        }
        if (phone !== user.phone) {
          const conflict = await User.findOne({ phone, _id: { $ne: user._id } }).lean();
          if (conflict) {
            throw new AppError(
              409,
              'CONFLICT',
              'This mobile number is already used by another account',
              { phone: 'Already registered' }
            );
          }
          user.phone = phone;
        }
      }

      if (req.body.address !== undefined) {
        const input = req.body.address;
        const existing = user.addresses[0];
        if (existing) {
          existing.label = input.label || existing.label || 'Home';
          existing.line1 = input.line1;
          existing.line2 = input.line2 || '';
          existing.city = input.city;
          existing.pincode = input.pincode;
          existing.landmark = input.landmark || '';
        } else {
          user.addresses.push({
            label: input.label || 'Home',
            line1: input.line1,
            line2: input.line2,
            city: input.city,
            pincode: input.pincode,
            landmark: input.landmark
          });
        }
      }

      await user.save();

      res.json({ data: { user: serializeUser(user) } });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user || !user.isActive) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Account not found or inactive');
    }
    res.json({
      data: {
        user: serializeUser(user)
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
