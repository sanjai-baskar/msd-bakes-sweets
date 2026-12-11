import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { requireOrderAccess } from '../middleware/auth';
import { proofUploadIpLimiter, proofUploadOrderLimiter } from '../middleware/rateLimit';
import { uploadProofScreenshot } from '../middleware/upload';
import { PaymentProof } from '../models/PaymentProof';
import { submitPaymentProof } from '../services/proofService';
import { getSettings } from '../services/settingsService';
import { AppError } from '../utils/errors';

const router = Router();

router.get('/payments/upi-config', async (req, res, next) => {
  try {
    const settings = await getSettings();
    const amountPaise = Number(req.query.amount);
    const orderNumber =
      typeof req.query.orderNumber === 'string' ? req.query.orderNumber : undefined;

    const upiParams = new URLSearchParams({
      pa: settings.upi.id,
      pn: settings.upi.payeeName,
      cu: settings.currency || 'INR'
    });
    if (Number.isFinite(amountPaise) && amountPaise > 0) {
      upiParams.set('am', (amountPaise / 100).toFixed(2));
    }
    if (orderNumber) {
      upiParams.set('tn', `Order ${orderNumber}`);
    }
    const upiUri = `upi://pay?${upiParams.toString()}`;
    const generatedQr = await QRCode.toDataURL(upiUri, {
      width: 260,
      margin: 2,
      color: { dark: '#3B2418', light: '#FBF6EE' }
    });

    res.json({
      data: {
        upiId: settings.upi.id,
        payeeName: settings.upi.payeeName,
        qrImageUrl: settings.upi.qrImageUrl || generatedQr,
        upiUri
      }
    });
  } catch (err) {
    next(err);
  }
});

const proofBodySchema = z.object({
  utr: z
    .string()
    .trim()
    .regex(/^\d{12}$/, 'UTR / Reference number must be exactly 12 digits'),
  amountClaimed: z.coerce.number().int().min(0).optional()
});

router.post(
  '/orders/:orderNumber/payment-proof',
  requireOrderAccess,
  proofUploadIpLimiter,
  proofUploadOrderLimiter,
  uploadProofScreenshot,
  async (req, res, next) => {
    try {
      const parsed = proofBodySchema.safeParse(req.body);
      if (!parsed.success) {
        const fields: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = issue.path.join('.') || 'body';
          if (!fields[key]) fields[key] = issue.message;
        }
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid payment proof details', fields);
      }

      if (!req.file?.buffer) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Payment screenshot image is required', {
          screenshot: 'Please upload a screenshot'
        });
      }

      const { proof, order } = await submitPaymentProof({
        order: req.orderDoc!,
        utr: parsed.data.utr,
        fileBuffer: req.file.buffer,
        amountClaimed: parsed.data.amountClaimed
      });

      res.status(201).json({
        data: {
          proof: {
            id: String(proof._id),
            status: proof.status,
            attempt: proof.attempt,
            utr: proof.utr
          },
          order: {
            paymentStatus: order.paymentStatus,
            orderStatus: order.orderStatus
          }
        }
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/orders/:orderNumber/payment-proof', requireOrderAccess, async (req, res, next) => {
  try {
    const order = req.orderDoc!;
    const [latestProof, count, settings] = await Promise.all([
      PaymentProof.findOne({ orderId: order._id })
        .sort({ attempt: -1 })
        .select('status adminNote attempt utr amountClaimed createdAt reviewedAt')
        .lean(),
      PaymentProof.countDocuments({ orderId: order._id }),
      getSettings()
    ]);

    if (!latestProof) {
      throw new AppError(404, 'NOT_FOUND', 'No payment proof uploaded yet');
    }

    res.json({
      data: {
        proof: latestProof,
        attemptsUsed: count,
        attemptsLeft: Math.max(0, settings.maxProofAttempts - count),
        maxAttempts: settings.maxProofAttempts
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
