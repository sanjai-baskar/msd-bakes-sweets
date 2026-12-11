import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import { OrderDto } from '../../api/orders';
import { formatSlotTime } from '../../lib/pricing';

const DELIVERY_STEPS = [
  { key: 'placed', label: 'Order placed' },
  { key: 'payment_verified', label: 'Payment verified' },
  { key: 'preparing', label: 'Your order is being baked' },
  { key: 'ready', label: 'Packed & ready' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' }
];

const PICKUP_STEPS = [
  { key: 'placed', label: 'Order placed' },
  { key: 'payment_verified', label: 'Payment verified' },
  { key: 'preparing', label: 'Your order is being baked' },
  { key: 'ready', label: 'Ready for pickup' },
  { key: 'delivered', label: 'Picked up' }
];

export function StatusTimeline({ order }: { order: OrderDto }) {
  if (order.orderStatus === 'cancelled') {
    return (
      <div className="rounded-card border border-berry-600/30 bg-berry-600/5 p-5">
        <div className="flex items-center gap-3 text-berry-600">
          <XCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-display text-lg font-bold">Order Cancelled</p>
            <p className="text-sm text-cocoa-700">
              {order.cancelReason === 'payment_timeout'
                ? 'Cancelled because UPI payment proof was not received in time.'
                : order.cancelReason || 'This order was cancelled.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const rawSteps = order.fulfilment === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
  const steps =
    order.paymentMethod === 'cod'
      ? rawSteps.filter((s) => s.key !== 'payment_verified')
      : rawSteps;

  const currentIdx = steps.findIndex((s) => s.key === order.orderStatus);
  const historyMap = new Map(order.statusHistory.map((h) => [h.status, h]));

  return (
    <ol className="space-y-4">
      {steps.map((step, idx) => {
        const done = idx <= currentIdx;
        const hist = historyMap.get(step.key);
        return (
          <li key={step.key} className="flex items-start gap-3">
            {done ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-sage-500" aria-hidden="true" />
            ) : (
              <Circle className="mt-0.5 h-5 w-5 shrink-0 text-line" aria-hidden="true" />
            )}
            <div>
              <p
                className={`text-sm font-semibold ${
                  done ? 'text-cocoa-900' : 'text-cocoa-700/60'
                }`}
              >
                {step.label}
              </p>
              {hist && (
                <p className="text-xs text-cocoa-700">
                  {formatSlotTime(hist.at)}
                  {hist.note ? ` · ${hist.note}` : ''}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
