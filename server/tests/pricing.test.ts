import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { calculateEgglessSurcharge, calculateOrderPricing } from '../src/services/pricing';

describe('Pricing service', () => {
  const branch = {
    deliveryFee: 5000,
    freeDeliveryAbove: 80000
  };
  const settings = {
    gstPercent: 5,
    egglessSurchargePerKg: 10000
  };

  it('computes worked example: 1 kg cake ₹800, eggless, GST 5%, delivery ₹50 (when free above ₹1000)', () => {
    const result = calculateOrderPricing({
      lines: [
        {
          product: {
            _id: new Types.ObjectId(),
            name: 'Chocolate Cake',
            hasEggless: true,
            gstApplicable: true
          },
          variant: {
            _id: new Types.ObjectId(),
            label: '1 kg',
            weightKg: 1,
            price: 80000
          },
          quantity: 1,
          eggless: true
        }
      ],
      settings,
      fulfilment: 'delivery',
      branch: { deliveryFee: 5000, freeDeliveryAbove: 100000 }
    });

    expect(result.egglessTotal).toBe(10000);
    expect(result.subtotal).toBe(90000);
    expect(result.gst).toBe(4500);
    expect(result.deliveryFee).toBe(5000);
    expect(result.total).toBe(99500);
  });

  it('adds ₹50 (5000 paise) eggless surcharge on 500 g cake', () => {
    const surcharge = calculateEgglessSurcharge(
      { hasEggless: true },
      { weightKg: 0.5 },
      true,
      10000
    );
    expect(surcharge).toBe(5000);
  });

  it('applies free delivery when subtotal meets freeDeliveryAbove and 0 for pickup', () => {
    const deliveryOrder = calculateOrderPricing({
      lines: [
        {
          product: {
            _id: new Types.ObjectId(),
            name: 'Red Velvet',
            hasEggless: true,
            gstApplicable: true
          },
          variant: { _id: new Types.ObjectId(), label: '1 kg', weightKg: 1, price: 95000 },
          quantity: 1,
          eggless: false
        }
      ],
      settings,
      fulfilment: 'delivery',
      branch
    });
    expect(deliveryOrder.deliveryFee).toBe(0);

    const pickupOrder = calculateOrderPricing({
      lines: [
        {
          product: {
            _id: new Types.ObjectId(),
            name: 'Veg Puff',
            hasEggless: true,
            gstApplicable: true
          },
          variant: { _id: new Types.ObjectId(), label: 'Box', weightKg: null, price: 15000 },
          quantity: 2,
          eggless: false
        }
      ],
      settings,
      fulfilment: 'pickup',
      branch
    });
    expect(pickupOrder.deliveryFee).toBe(0);
  });
});
