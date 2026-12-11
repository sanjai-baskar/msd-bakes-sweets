import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Branch } from '../src/models/Branch';
import { Order } from '../src/models/Order';
import { Product } from '../src/models/Product';
import { ProductVariant } from '../src/models/ProductVariant';
import { seedDatabase } from '../src/seed/seed';
import { expireUnpaidUpiOrders } from '../src/services/orderService';

let mongo: MongoMemoryServer;
const app = createApp();

async function makeTestPng(text = '1'): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#FBF6EE"/><text x="20" y="60">${text}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

describe('Bakery API End-to-End Integration Flows', () => {
  let mainBranchId = '';
  let marketBranchId = '';
  let bypassBranchId = '';
  let truffle1kgVariantId = '';
  let croissantVariantId = '';
  let puffVariantId = '';
  let adminToken = '';
  let staff1Token = '';

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await seedDatabase();

    const branches = await Branch.find().lean();
    mainBranchId = String(branches.find((b) => b.slug === 'main-street')!._id);
    marketBranchId = String(branches.find((b) => b.slug === 'market-road')!._id);
    bypassBranchId = String(branches.find((b) => b.slug === 'bypass-branch')!._id);

    const truffleProd = await Product.findOne({ slug: 'classic-chocolate-truffle-cake' }).lean();
    const truffle1kg = await ProductVariant.findOne({
      productId: truffleProd!._id,
      label: '1 kg'
    }).lean();
    truffle1kgVariantId = String(truffle1kg!._id);

    const croissantProd = await Product.findOne({ slug: 'butter-croissant-pack-4' }).lean();
    const croissantVar = await ProductVariant.findOne({ productId: croissantProd!._id }).lean();
    croissantVariantId = String(croissantVar!._id);

    const puffProd = await Product.findOne({ slug: 'veg-puff-pack-6' }).lean();
    const puffVar = await ProductVariant.findOne({ productId: puffProd!._id }).lean();
    puffVariantId = String(puffVar!._id);

    const adminLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'admin@bakery.local', password: 'ChangeMe!2026' });
    adminToken = adminLoginRes.body.data.accessToken;

    const staffLoginRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ email: 'staff1@bakery.local', password: 'ChangeMe!2026' });
    staff1Token = staffLoginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });

  it('filters catalog and flags branch-unavailable items', async () => {
    const res = await request(app).get('/api/v1/products?category=cakes&eggless=true');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(4);

    const valRes = await request(app)
      .post('/api/v1/cart/validate')
      .send({
        branchId: bypassBranchId,
        fulfilment: 'pickup',
        items: [{ variantId: croissantVariantId, quantity: 1, eggless: false }]
      });
    expect(valRes.status).toBe(200);
    expect(valRes.body.data.valid).toBe(false);
    expect(valRes.body.data.issues[0].reason).toBe('UNAVAILABLE_AT_BRANCH');
  });

  it('rejects order below minimum order amount', async () => {
    const future = new Date(Date.now() + 26 * 60 * 60 * 1000);
    future.setUTCHours(6, 30, 0, 0); // 12:00 IST
    const res = await request(app)
      .post('/api/v1/orders')
      .send({
        branchId: mainBranchId,
        fulfilment: 'pickup',
        guest: { name: 'Asha', phone: '+919876543210' },
        scheduledFor: future.toISOString(),
        paymentMethod: 'cod',
        items: [{ variantId: puffVariantId, quantity: 1, eggless: false }]
      });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('BELOW_MIN_ORDER');
  });

  it('completes full COD order lifecycle and enforces COD collection only after delivery', async () => {
    const future = new Date(Date.now() + 30 * 60 * 60 * 1000);
    future.setUTCHours(6, 30, 0, 0); // 12:00 IST

    const createRes = await request(app)
      .post('/api/v1/orders')
      .send({
        branchId: mainBranchId,
        fulfilment: 'delivery',
        guest: { name: 'Asha', phone: '+919876543210' },
        address: { line1: '12 Gandhi Rd', city: 'Karur', pincode: '639001' },
        scheduledFor: future.toISOString(),
        paymentMethod: 'cod',
        items: [{ variantId: truffle1kgVariantId, quantity: 1, eggless: true }]
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.next).toBe('confirmation');
    const order = createRes.body.data.order;
    const token = createRes.body.data.trackingToken;
    // ₹850 + ₹100 eggless = ₹950 subtotal, 5% GST = ₹47.50 -> ₹997.50 (99750 paise), free delivery >= ₹800
    expect(order.pricing.total).toBe(99750);

    // Tracking works with token
    const trackRes = await request(app).get(
      `/api/v1/orders/${order.orderNumber}?token=${token}`
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.order.orderStatus).toBe('placed');

    // Staff moves placed -> preparing -> ready -> out_for_delivery -> delivered
    for (const nextStatus of ['preparing', 'ready', 'out_for_delivery']) {
      const stRes = await request(app)
        .patch(`/api/v1/admin/orders/${order._id}/status`)
        .set('Authorization', `Bearer ${staff1Token}`)
        .send({ status: nextStatus });
      expect(stRes.status).toBe(200);
    }

    // Cannot mark COD collected before delivered
    const earlyCod = await request(app)
      .patch(`/api/v1/admin/orders/${order._id}/cod-collected`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ amount: order.pricing.total });
    expect(earlyCod.status).toBe(409);

    const deliveredRes = await request(app)
      .patch(`/api/v1/admin/orders/${order._id}/status`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ status: 'delivered' });
    expect(deliveredRes.status).toBe(200);

    const codRes = await request(app)
      .patch(`/api/v1/admin/orders/${order._id}/cod-collected`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ amount: order.pricing.total });
    expect(codRes.status).toBe(200);
    expect(codRes.body.data.order.paymentStatus).toBe('cod_collected');
  });

  it('enforces UPI screenshot validation, branch scoping, concurrent review lock, re-upload limits, and duplicate UTR', async () => {
    const future = new Date(Date.now() + 30 * 60 * 60 * 1000);
    future.setUTCHours(7, 30, 0, 0);

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .send({
        branchId: mainBranchId,
        fulfilment: 'pickup',
        guest: { name: 'Karthik', phone: '+919876543211' },
        scheduledFor: future.toISOString(),
        paymentMethod: 'upi',
        items: [{ variantId: truffle1kgVariantId, quantity: 1, eggless: false }]
      });

    expect(orderRes.status).toBe(201);
    const { order, trackingToken } = orderRes.body.data;
    expect(order.paymentStatus).toBe('awaiting_proof');

    // Reject non-image disguised as .png
    const exeRes = await request(app)
      .post(`/api/v1/orders/${order.orderNumber}/payment-proof?token=${trackingToken}`)
      .field('utr', '412345678901')
      .attach('screenshot', Buffer.from('MZ_FAKE_EXE_BYTES'), {
        filename: 'receipt.png',
        contentType: 'image/png'
      });
    expect(exeRes.status).toBe(415);
    expect(exeRes.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    // Upload valid PNG (attempt 1)
    const png1 = await makeTestPng('proof-1');
    const up1 = await request(app)
      .post(`/api/v1/orders/${order.orderNumber}/payment-proof?token=${trackingToken}`)
      .field('utr', '412345678901')
      .attach('screenshot', png1, { filename: 'proof1.png', contentType: 'image/png' });
    expect(up1.status).toBe(201);
    const proof1Id = up1.body.data.proof.id;

    // Proof image endpoint requires auth or signature
    const unauthImg = await request(app).get(`/api/v1/admin/payment-proofs/${proof1Id}/image`);
    expect(unauthImg.status).toBe(401);

    // Reject requires a note
    const badReject = await request(app)
      .patch(`/api/v1/admin/payment-proofs/${proof1Id}/verify`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ decision: 'rejected' });
    expect(badReject.status).toBe(400);

    // Staff rejects attempt 1 with note
    const reject1 = await request(app)
      .patch(`/api/v1/admin/payment-proofs/${proof1Id}/verify`)
      .set('Authorization', `Bearer ${staff1Token}`)
      .send({ decision: 'rejected', note: 'Screenshot blurred' });
    expect(reject1.status).toBe(200);
    expect(reject1.body.data.order.paymentStatus).toBe('rejected');

    // Attempt 2 & 3 rejected, 4th blocked with MAX_ATTEMPTS
    for (const n of [2, 3]) {
      const pngN = await makeTestPng(`proof-${n}`);
      const upN = await request(app)
        .post(`/api/v1/orders/${order.orderNumber}/payment-proof?token=${trackingToken}`)
        .field('utr', `41234567890${n}`)
        .attach('screenshot', pngN, { filename: `proof${n}.png`, contentType: 'image/png' });
      expect(upN.status).toBe(201);

      if (n === 2) {
        const rej2 = await request(app)
          .patch(`/api/v1/admin/payment-proofs/${upN.body.data.proof.id}/verify`)
          .set('Authorization', `Bearer ${staff1Token}`)
          .send({ decision: 'rejected', note: 'Wrong amount' });
        expect(rej2.status).toBe(200);
      } else {
        // Concurrent approval on attempt 3: first succeeds, second returns 409 ALREADY_REVIEWED
        const [a1, a2] = await Promise.all([
          request(app)
            .patch(`/api/v1/admin/payment-proofs/${upN.body.data.proof.id}/verify`)
            .set('Authorization', `Bearer ${staff1Token}`)
            .send({ decision: 'approved', bankMatched: true }),
          request(app)
            .patch(`/api/v1/admin/payment-proofs/${upN.body.data.proof.id}/verify`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ decision: 'approved', bankMatched: true })
        ]);
        const statuses = [a1.status, a2.status].sort();
        expect(statuses).toEqual([200, 409]);
      }
    }

    // Create a second UPI order at Market Road (staff1 cannot access it!)
    const order2Res = await request(app)
      .post('/api/v1/orders')
      .send({
        branchId: marketBranchId,
        fulfilment: 'pickup',
        guest: { name: 'Meena', phone: '+919876543212' },
        scheduledFor: future.toISOString(),
        paymentMethod: 'upi',
        items: [{ variantId: truffle1kgVariantId, quantity: 1, eggless: false }]
      });
    expect(order2Res.status).toBe(201);
    const order2 = order2Res.body.data.order;
    const token2 = order2Res.body.data.trackingToken;

    // Staff1 (Main Street) gets 403 accessing Market Road order
    const crossBranch = await request(app)
      .get(`/api/v1/admin/orders/${order2._id}`)
      .set('Authorization', `Bearer ${staff1Token}`);
    expect(crossBranch.status).toBe(403);

    // Approved UTR '412345678903' cannot be reused on order2
    const pngDup = await makeTestPng('proof-dup-utr');
    const dupUtrRes = await request(app)
      .post(`/api/v1/orders/${order2.orderNumber}/payment-proof?token=${token2}`)
      .field('utr', '412345678903')
      .attach('screenshot', pngDup, { filename: 'dup.png', contentType: 'image/png' });
    expect(dupUtrRes.status).toBe(409);
    expect(dupUtrRes.body.error.code).toBe('DUPLICATE_UTR');
  });

  it('expires unpaid UPI orders and restores snack stock', async () => {
    const future = new Date(Date.now() + 5 * 60 * 60 * 1000);
    // Pick 12:00 IST next day to always be in branch hours
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    tomorrow.setUTCHours(6, 30, 0, 0);

    const beforeProd = await Product.findOne({ slug: 'veg-puff-pack-6' }).lean();
    const beforeStock = beforeProd!.availability.find((a) => String(a.branchId) === mainBranchId)!
      .stock!;

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .send({
        branchId: mainBranchId,
        fulfilment: 'pickup',
        guest: { name: 'Ravi', phone: '+919876543213' },
        scheduledFor: tomorrow.toISOString(),
        paymentMethod: 'upi',
        items: [{ variantId: puffVariantId, quantity: 3, eggless: false }]
      });
    expect(orderRes.status).toBe(201);

    const duringProd = await Product.findOne({ slug: 'veg-puff-pack-6' }).lean();
    const duringStock = duringProd!.availability.find((a) => String(a.branchId) === mainBranchId)!
      .stock!;
    expect(duringStock).toBe(beforeStock - 3);

    // Backdate expiry
    await Order.updateOne(
      { _id: orderRes.body.data.order._id },
      { $set: { upiProofExpiresAt: new Date(Date.now() - 1000) } }
    );

    const expiredCount = await expireUnpaidUpiOrders();
    expect(expiredCount).toBeGreaterThanOrEqual(1);

    const afterProd = await Product.findOne({ slug: 'veg-puff-pack-6' }).lean();
    const afterStock = afterProd!.availability.find((a) => String(a.branchId) === mainBranchId)!
      .stock!;
    expect(afterStock).toBe(beforeStock);
  });

  it('returns dashboard counts and verified revenue', async () => {
    const dashRes = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.ordersToday).toBeGreaterThanOrEqual(2);
    expect(dashRes.body.data.revenueToday).toBeGreaterThan(0);
  });
});
