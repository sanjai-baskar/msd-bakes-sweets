import { Leaf, Minus, Plus, Trash2 } from 'lucide-react';
import { resolveMediaUrl } from '../../api/client';
import { formatPaise } from '../../lib/money';
import { CartItem } from '../../store/cartStore';

export function CartLine({
  item,
  issueMessage,
  onUpdateQty,
  onRemove
}: {
  item: CartItem;
  issueMessage?: string;
  onUpdateQty: (qty: number) => void;
  onRemove: () => void;
}) {
  const lineTotal = (item.unitPrice + item.egglessSurcharge) * item.quantity;

  return (
    <div
      className={`rounded-card border p-3.5 ${
        issueMessage ? 'border-berry-600 bg-berry-600/5' : 'border-line bg-white'
      }`}
    >
      <div className="flex gap-3">
        <img
          src={resolveMediaUrl(item.imageUrl)}
          alt={item.productName}
          width={72}
          height={90}
          className="h-20 w-16 shrink-0 rounded-control object-cover bg-cream-100"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-display text-base font-semibold text-cocoa-900">
                {item.productName}
              </h4>
              <p className="text-xs text-cocoa-700">{item.variantLabel}</p>
            </div>
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${item.productName}`}
              className="flex h-10 w-10 items-center justify-center rounded-control text-cocoa-700 hover:bg-cream-100 hover:text-berry-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-1 flex flex-wrap gap-1.5">
            {item.eggless && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-2 py-0.5 text-xs font-medium text-cocoa-900">
                <Leaf className="h-3 w-3 text-sage-500" aria-hidden="true" />
                Eggless (+{formatPaise(item.egglessSurcharge)})
              </span>
            )}
            {item.messageOnCake && (
              <span className="rounded-full bg-cream-100 px-2 py-0.5 text-xs text-cocoa-700">
                “{item.messageOnCake}”
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between">
            <div className="inline-flex items-center rounded-control border border-line bg-cream-50">
              <button
                type="button"
                onClick={() => onUpdateQty(item.quantity - 1)}
                aria-label={`Decrease quantity of ${item.productName}`}
                className="flex h-10 w-10 items-center justify-center text-cocoa-900 hover:bg-cream-100"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="tabular-nums min-w-[2rem] text-center text-sm font-semibold text-cocoa-900">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(item.quantity + 1)}
                aria-label={`Increase quantity of ${item.productName}`}
                className="flex h-10 w-10 items-center justify-center text-cocoa-900 hover:bg-cream-100"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <span className="tabular-nums text-base font-bold text-cocoa-900">
              {formatPaise(lineTotal)}
            </span>
          </div>
        </div>
      </div>

      {issueMessage && (
        <p role="alert" className="mt-2 text-xs font-medium text-berry-600">
          {issueMessage}
        </p>
      )}
    </div>
  );
}
