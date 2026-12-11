export function computeLineEgglessSurcharge(params: {
  hasEggless: boolean;
  eggless: boolean;
  weightKg: number | null;
  egglessSurchargePerKg?: number;
  egglessFlat?: number;
  defaultEgglessPerKg?: number;
}): number {
  if (!params.eggless || !params.hasEggless) return 0;
  if (params.weightKg !== null && params.weightKg !== undefined) {
    const rate = params.egglessSurchargePerKg ?? params.defaultEgglessPerKg ?? 10000;
    return Math.round(rate * params.weightKg);
  }
  return params.egglessFlat ?? 0;
}

export function formatSlotTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export function getDefaultScheduledSlot(leadTimeHours = 24): string {
  const now = new Date();
  const target = new Date(now.getTime() + (leadTimeHours + 2) * 60 * 60 * 1000);
  // Snap hour between 10:00 and 19:00 local
  if (target.getHours() < 10) {
    target.setHours(11, 0, 0, 0);
  } else if (target.getHours() > 19) {
    target.setDate(target.getDate() + 1);
    target.setHours(11, 0, 0, 0);
  } else {
    target.setMinutes(0, 0, 0);
  }
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  const hh = String(target.getHours()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:00`;
}
