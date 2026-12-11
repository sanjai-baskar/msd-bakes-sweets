import { formatPaise } from '../../lib/money';

export function PriceBreakdown({
  unitPrice,
  egglessSurcharge,
  quantity,
  gst,
  gstPercent,
  total
}: {
  unitPrice: number;
  egglessSurcharge: number;
  quantity: number;
  gst: number;
  gstPercent: number;
  total: number;
}) {
  return (
    <div className="rounded-card border border-line bg-cream-100/70 p-4 text-sm">
      <div className="space-y-1.5">
        <div className="flex justify-between">
          <span>
            Base price × {quantity}
          </span>
          <span className="tabular-nums font-medium text-cocoa-900">
            {formatPaise(unitPrice * quantity)}
          </span>
        </div>
        {egglessSurcharge > 0 && (
          <div className="flex justify-between text-cocoa-700">
            <span>Eggless ({formatPaise(egglessSurcharge)} × {quantity})</span>
            <span className="tabular-nums font-medium text-cocoa-900">
              {formatPaise(egglessSurcharge * quantity)}
            </span>
          </div>
        )}
        <div className="flex justify-between text-cocoa-700">
          <span>GST ({gstPercent}%)</span>
          <span className="tabular-nums font-medium text-cocoa-900">{formatPaise(gst)}</span>
        </div>
        <div className="mt-2 flex justify-between border-t border-line pt-2 text-base font-bold text-cocoa-900">
          <span>Estimated total</span>
          <span className="tabular-nums">{formatPaise(total)}</span>
        </div>
      </div>
    </div>
  );
}
