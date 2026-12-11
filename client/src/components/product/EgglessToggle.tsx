import { Leaf } from 'lucide-react';
import { formatPaise } from '../../lib/money';

export function EgglessToggle({
  checked,
  onChange,
  surchargePerKg,
  flatSurcharge,
  hasWeight
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  surchargePerKg: number;
  flatSurcharge?: number;
  hasWeight: boolean;
}) {
  const hintText = hasWeight
    ? `+${formatPaise(surchargePerKg)} per kg`
    : flatSurcharge
      ? `+${formatPaise(flatSurcharge)}`
      : 'No extra charge';

  return (
    <label className="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 rounded-card border border-line bg-cream-100/60 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sage-100 text-cocoa-900">
          <Leaf className="h-4 w-4 text-sage-500" aria-hidden="true" />
        </span>
        <div>
          <span className="block text-sm font-semibold text-cocoa-900">Make it Eggless</span>
          <span className="block text-xs text-cocoa-700">{hintText}</span>
        </div>
      </div>

      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-6 w-6 accent-sage-500"
      />
    </label>
  );
}
