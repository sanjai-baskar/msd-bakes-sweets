import { IBranch } from '../models/Branch';
import { IProduct } from '../models/Product';
import { IProductVariant } from '../models/ProductVariant';
import { ISettings } from '../models/Settings';

export interface PriceLineInput {
  product: Pick<
    IProduct,
    '_id' | 'name' | 'hasEggless' | 'egglessSurchargePerKg' | 'egglessFlat' | 'gstApplicable'
  >;
  variant: Pick<IProductVariant, '_id' | 'label' | 'weightKg' | 'price'>;
  quantity: number;
  eggless: boolean;
  messageOnCake?: string;
}

export interface PricedLine {
  productId: IProduct['_id'];
  variantId: IProductVariant['_id'];
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  eggless: boolean;
  egglessSurcharge: number;
  lineSubtotal: number;
  lineTotal: number;
  gstApplicable: boolean;
  messageOnCake?: string;
}

export interface OrderPricingSummary {
  items: PricedLine[];
  subtotal: number;
  egglessTotal: number;
  gst: number;
  deliveryFee: number;
  discount: number;
  total: number;
}

export function calculateEgglessSurcharge(
  product: Pick<IProduct, 'hasEggless' | 'egglessSurchargePerKg' | 'egglessFlat'>,
  variant: Pick<IProductVariant, 'weightKg'>,
  eggless: boolean,
  settingsEgglessRatePerKg: number
): number {
  if (!eggless || !product.hasEggless) {
    return 0;
  }
  if (variant.weightKg !== null && variant.weightKg !== undefined) {
    const rate = product.egglessSurchargePerKg ?? settingsEgglessRatePerKg;
    return Math.round(rate * variant.weightKg);
  }
  if (product.egglessFlat !== undefined && product.egglessFlat !== null) {
    return Math.round(product.egglessFlat);
  }
  return 0;
}

export function calculateOrderPricing(params: {
  lines: PriceLineInput[];
  settings: Pick<ISettings, 'gstPercent' | 'egglessSurchargePerKg'>;
  fulfilment: 'delivery' | 'pickup';
  branch?: Pick<IBranch, 'deliveryFee' | 'freeDeliveryAbove'> | null;
  discount?: number;
}): OrderPricingSummary {
  const { lines, settings, fulfilment, branch, discount = 0 } = params;

  let subtotal = 0;
  let egglessTotal = 0;
  let taxableSubtotal = 0;

  const pricedItems: PricedLine[] = lines.map((line) => {
    const unitPrice = line.variant.price;
    const isEggless = Boolean(line.eggless && line.product.hasEggless);
    const egglessSurcharge = calculateEgglessSurcharge(
      line.product,
      line.variant,
      isEggless,
      settings.egglessSurchargePerKg
    );
    const lineSubtotal = (unitPrice + egglessSurcharge) * line.quantity;

    subtotal += lineSubtotal;
    egglessTotal += egglessSurcharge * line.quantity;
    if (line.product.gstApplicable) {
      taxableSubtotal += lineSubtotal;
    }

    return {
      productId: line.product._id,
      variantId: line.variant._id,
      name: line.product.name,
      variantLabel: line.variant.label,
      unitPrice,
      quantity: line.quantity,
      eggless: isEggless,
      egglessSurcharge,
      lineSubtotal,
      lineTotal: lineSubtotal,
      gstApplicable: line.product.gstApplicable,
      messageOnCake: line.messageOnCake
    };
  });

  const gst = Math.round((taxableSubtotal * settings.gstPercent) / 100);
  let deliveryFee = 0;
  if (fulfilment === 'delivery' && branch) {
    deliveryFee = subtotal >= branch.freeDeliveryAbove ? 0 : branch.deliveryFee;
  }

  const total = Math.max(0, subtotal + gst + deliveryFee - discount);

  return {
    items: pricedItems,
    subtotal,
    egglessTotal,
    gst,
    deliveryFee,
    discount,
    total
  };
}
