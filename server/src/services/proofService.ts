import { Types } from 'mongoose';
import { IOrder, Order } from '../models/Order';
import { IPaymentProof, PaymentProof } from '../models/PaymentProof';
import { AppError } from '../utils/errors';
import { writeAuditLog } from './auditService';
import { getSettings } from './settingsService';
import { saveProofImage } from './storageService';

export async function submitPaymentProof(params: {
  order: IOrder;
  utr: string;
  fileBuffer: Buffer;
  amountClaimed?: number;
}): Promise<{ proof: IPaymentProof; order: IOrder }> {
  const { order, utr, fileBuffer, amountClaimed } = params;
  const settings = await getSettings();

  if (order.paymentMethod !== 'upi') {
    throw new AppError(409, 'ORDER_NOT_AWAITING_PROOF', 'This order does not use UPI payment');
  }

  if (order.orderStatus === 'cancelled' || order.paymentStatus === 'expired') {
    throw new AppError(410, 'PROOF_WINDOW_EXPIRED', 'Payment window has expired for this order');
  }

  if (order.upiProofExpiresAt && order.upiProofExpiresAt.getTime() < Date.now()) {
    throw new AppError(410, 'PROOF_WINDOW_EXPIRED', 'Payment window has expired for this order');
  }

  if (order.paymentStatus === 'pending_verification') {
    throw new AppError(
      409,
      'PROOF_ALREADY_PENDING',
      'A payment screenshot is already under review for this order'
    );
  }

  if (!['awaiting_proof', 'rejected'].includes(order.paymentStatus)) {
    throw new AppError(
      409,
      'ORDER_NOT_AWAITING_PROOF',
      'Order is not awaiting a payment proof'
    );
  }

  const existingAttempts = await PaymentProof.countDocuments({ orderId: order._id });
  if (existingAttempts >= settings.maxProofAttempts) {
    throw new AppError(
      409,
      'MAX_ATTEMPTS',
      `Maximum of ${settings.maxProofAttempts} payment proof attempts reached`
    );
  }

  const existingApprovedUtr = await PaymentProof.findOne({
    utr,
    status: 'approved',
    orderId: { $ne: order._id }
  });
  if (existingApprovedUtr) {
    throw new AppError(
      409,
      'DUPLICATE_UTR',
      'This UTR number has already been used for another verified order'
    );
  }

  const { filename, hash } = await saveProofImage(fileBuffer);

  const reusedImage = await PaymentProof.findOne({
    imageHash: hash,
    orderId: { $ne: order._id }
  });
  if (reusedImage) {
    throw new AppError(
      409,
      'DUPLICATE_PROOF_IMAGE',
      'This screenshot has already been submitted for another order'
    );
  }

  const attempt = existingAttempts + 1;
  const proof = await PaymentProof.create({
    orderId: order._id,
    branchId: order.branchId,
    imageUrl: filename,
    imageHash: hash,
    utr,
    amountClaimed: amountClaimed ?? order.pricing.total,
    attempt,
    status: 'pending'
  });

  const updatedOrder = await Order.findByIdAndUpdate(
    order._id,
    { $set: { paymentStatus: 'pending_verification' } },
    { new: true }
  );

  return { proof, order: updatedOrder || order };
}

export async function reviewPaymentProof(params: {
  proofId: string;
  decision: 'approved' | 'rejected';
  note?: string;
  bankMatched?: boolean;
  confirmAmountMismatch?: boolean;
  staffId: string;
  staffRole: 'admin' | 'staff';
  staffBranchId?: string;
}): Promise<{ proof: IPaymentProof; order: IOrder }> {
  const {
    proofId,
    decision,
    note,
    bankMatched,
    confirmAmountMismatch,
    staffId,
    staffRole,
    staffBranchId
  } = params;

  if (!Types.ObjectId.isValid(proofId)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid proof ID');
  }

  const existing = await PaymentProof.findById(proofId);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Payment proof not found');
  }

  if (staffRole === 'staff' && String(existing.branchId) !== String(staffBranchId)) {
    throw new AppError(403, 'FORBIDDEN', 'You can only review proofs for your branch');
  }

  if (existing.status !== 'pending') {
    throw new AppError(409, 'ALREADY_REVIEWED', 'This payment proof has already been reviewed');
  }

  if (decision === 'rejected' && (!note || note.trim().length < 3)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A rejection reason is required', {
      note: 'Please enter a reason for rejecting this payment proof'
    });
  }

  const order = await Order.findById(existing.orderId);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Associated order not found');
  }

  if (
    decision === 'approved' &&
    existing.amountClaimed !== order.pricing.total &&
    !confirmAmountMismatch
  ) {
    throw new AppError(
      409,
      'AMOUNT_MISMATCH_CONFIRM_REQUIRED',
      'Claimed amount does not match order total; confirmation required'
    );
  }

  if (decision === 'approved') {
    const dupUtr = await PaymentProof.findOne({
      utr: existing.utr,
      status: 'approved',
      _id: { $ne: existing._id }
    });
    if (dupUtr) {
      throw new AppError(409, 'DUPLICATE_UTR', 'This UTR is already approved on another order');
    }
  }

  let updatedProof: IPaymentProof | null = null;
  try {
    updatedProof = await PaymentProof.findOneAndUpdate(
      { _id: existing._id, status: 'pending' },
      {
        $set: {
          status: decision,
          adminNote: note?.trim() || undefined,
          bankMatched: Boolean(bankMatched),
          reviewedBy: new Types.ObjectId(staffId),
          reviewedAt: new Date()
        }
      },
      { new: true }
    );
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) {
      throw new AppError(409, 'DUPLICATE_UTR', 'This UTR is already approved on another order');
    }
    throw err;
  }

  if (!updatedProof) {
    throw new AppError(409, 'ALREADY_REVIEWED', 'This payment proof was just reviewed by someone else');
  }

  let updatedOrder: IOrder | null;
  if (decision === 'approved') {
    updatedOrder = await Order.findByIdAndUpdate(
      order._id,
      {
        $set: {
          paymentStatus: 'verified',
          orderStatus: order.orderStatus === 'placed' ? 'payment_verified' : order.orderStatus
        },
        $push: {
          statusHistory: {
            status: 'payment_verified',
            by: new Types.ObjectId(staffId),
            at: new Date(),
            note: `UPI verified (UTR: ${updatedProof.utr})`
          }
        }
      },
      { new: true }
    );
  } else {
    updatedOrder = await Order.findByIdAndUpdate(
      order._id,
      {
        $set: {
          paymentStatus: 'rejected'
        }
      },
      { new: true }
    );
  }

  await writeAuditLog({
    actorId: staffId,
    action: `payment_proof_${decision}`,
    entity: 'PaymentProof',
    entityId: updatedProof._id,
    meta: {
      orderId: String(order._id),
      orderNumber: order.orderNumber,
      utr: updatedProof.utr,
      note: note?.trim(),
      bankMatched: Boolean(bankMatched)
    }
  });

  return { proof: updatedProof, order: updatedOrder || order };
}
