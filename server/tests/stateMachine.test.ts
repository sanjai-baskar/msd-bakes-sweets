import { describe, expect, it } from 'vitest';
import { assertValidOrderTransition } from '../src/services/orderStateMachine';

describe('Order state machine', () => {
  it('blocks UPI order from moving to preparing before payment is verified', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'placed',
        nextStatus: 'preparing',
        paymentMethod: 'upi',
        paymentStatus: 'awaiting_proof',
        fulfilment: 'delivery'
      })
    ).toThrow(/payment is verified/i);
  });

  it('allows COD order to move directly from placed to preparing', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'placed',
        nextStatus: 'preparing',
        paymentMethod: 'cod',
        paymentStatus: 'cod_pending',
        fulfilment: 'delivery'
      })
    ).not.toThrow();
  });

  it('enforces delivery vs pickup transitions from ready', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'ready',
        nextStatus: 'delivered',
        paymentMethod: 'cod',
        paymentStatus: 'cod_pending',
        fulfilment: 'delivery'
      })
    ).toThrow();

    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'ready',
        nextStatus: 'out_for_delivery',
        paymentMethod: 'cod',
        paymentStatus: 'cod_pending',
        fulfilment: 'pickup'
      })
    ).toThrow();

    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'ready',
        nextStatus: 'delivered',
        paymentMethod: 'cod',
        paymentStatus: 'cod_pending',
        fulfilment: 'pickup'
      })
    ).not.toThrow();
  });

  it('blocks cancelling a delivered order', () => {
    expect(() =>
      assertValidOrderTransition({
        currentStatus: 'delivered',
        nextStatus: 'cancelled',
        paymentMethod: 'cod',
        paymentStatus: 'cod_collected',
        fulfilment: 'delivery'
      })
    ).toThrow();
  });
});
