import { ProductVariantDto } from '../../api/products';
import { formatPaise } from '../../lib/money';

export function VariantPicker({
  variants,
  selectedId,
  onSelect
}: {
  variants: ProductVariantDto[];
  selectedId: string;
  onSelect: (variant: ProductVariantDto) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-cocoa-900">Choose size / pack</legend>
      <div className="flex flex-wrap gap-2.5">
        {variants.map((v) => {
          const active = v._id === selectedId;
          return (
            <button
              key={v._id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(v)}
              className={`min-h-[48px] rounded-control border-2 px-4 py-2 text-left text-sm transition-colors ${
                active
                  ? 'border-terracotta-500 bg-cream-100 font-semibold text-cocoa-900'
                  : 'border-line bg-white text-cocoa-700 hover:border-cocoa-700'
              }`}
            >
              <span>{v.label}</span>
              <span className="ml-2 tabular-nums text-cocoa-900">{formatPaise(v.price)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
