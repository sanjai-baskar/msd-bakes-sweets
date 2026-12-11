import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { IOrder, Order } from '../models/Order';
import { User, UserRole } from '../models/User';
import { AppError } from '../utils/errors';
import { verifyAccessToken } from '../utils/tokens';

export interface AuthUser {
  id: string;
  role: UserRole;
  branchId?: string;
  name: string;
  email?: string;
  phone?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      orderDoc?: IOrder;
    }
  }
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearer(req);
    if (!token) return next();
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('name email phone role branchId isActive');
    if (user && user.isActive) {
      req.user = {
        id: String(user._id),
        role: user.role,
        branchId: user.branchId ? String(user.branchId) : undefined,
        name: user.name,
        email: user.email,
        phone: user.phone
      };
    }
    return next();
  } catch {
    return next();
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearer(req);
    if (!token) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
    }
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired access token');
    }

    const user = await User.findById(payload.sub).select('name email phone role branchId isActive');
    if (!user || !user.isActive) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Account not found or inactive');
    }

    req.user = {
      id: String(user._id),
      role: user.role,
      branchId: user.branchId ? String(user.branchId) : undefined,
      name: user.name,
      email: user.email,
      phone: user.phone
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission for this action'));
    }
    if (req.user.role === 'staff' && !req.user.branchId) {
      return next(new AppError(403, 'FORBIDDEN', 'Staff account has no assigned branch'));
    }
    return next();
  };
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return phone.trim();
}

export async function requireOrderAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await optionalAuth(req, res, () => {});
    const { orderNumber } = req.params;
    const order = await Order.findOne({ orderNumber });
    if (!order) {
      throw new AppError(404, 'NOT_FOUND', 'Order not found');
    }

    if (req.user) {
      if (req.user.role === 'admin') {
        req.orderDoc = order;
        return next();
      }
      if (req.user.role === 'staff' && String(order.branchId) === req.user.branchId) {
        req.orderDoc = order;
        return next();
      }
      if (order.userId && String(order.userId) === req.user.id) {
        req.orderDoc = order;
        return next();
      }
    }

    const tokenParam =
      (typeof req.query.token === 'string' && req.query.token) ||
      (typeof req.headers['x-tracking-token'] === 'string' && req.headers['x-tracking-token']) ||
      (typeof req.body?.token === 'string' && req.body.token) ||
      '';

    if (tokenParam && safeEqual(tokenParam, order.trackingToken)) {
      req.orderDoc = order;
      return next();
    }

    const phoneParam =
      (typeof req.query.phone === 'string' && req.query.phone) ||
      (typeof req.body?.phone === 'string' && req.body.phone) ||
      '';

    if (phoneParam && normalizePhone(phoneParam) === normalizePhone(order.guest.phone)) {
      req.orderDoc = order;
      return next();
    }

    throw new AppError(403, 'FORBIDDEN', 'Valid tracking token or customer phone is required');
  } catch (err) {
    return next(err);
  }
}
