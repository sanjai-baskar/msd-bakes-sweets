import { AlertCircle, CheckCircle2, Clock, CreditCard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { OrderDto } from '../../api/orders';
import { Button } from '../ui/Button';

export function PaymentStatusBanner({
  order,
  latestProof,
  token
}: {
  order: OrderDto;
  latestProof?: { status: string; adminNote?: string; utr?: string } | null;
  token?: string;
}) {
  const qs = token ? `?token=${encodeURIComponent(token)}` : '';

  if (order.paymentMethod === 'cod') {
    if (order.paymentStatus === 'cod_collected') {
      return (
        <div className="flex items-center gap-3 rounded-card border border-sage-500/40 bg-sage-100 p-4 text-cocoa-900">
          <CheckCircle2 className="h-5 w-5 text-sage-500 shrink-0" />
          <p className="text-sm font-medium">Cash on Delivery collected. Thank you!</p>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-3 rounded-card border border-line bg-cream-100 p-4 text-cocoa-900">
        <CreditCard className="h-5 w-5 text-terracotta-500 shrink-0" />
        <p className="text-sm font-medium">
          Cash on Delivery selected — please pay at delivery or pickup.
        </p>
      </div>
    );
  }

  switch (order.paymentStatus) {
    case 'verified':
      return (
        <div className="flex items-center gap-3 rounded-card border border-sage-500/40 bg-sage-100 p-4 text-cocoa-900">
          <CheckCircle2 className="h-5 w-5 text-sage-500 shrink-0" />
          <p className="text-sm font-medium">
            UPI payment verified{latestProof?.utr ? ` (UTR ${latestProof.utr})` : ''}.
          </p>
        </div>
      );
    case 'pending_verification':
      return (
        <div className="flex items-center gap-3 rounded-card border border-honey-400/50 bg-honey-400/15 p-4 text-cocoa-900">
          <Clock className="h-5 w-5 text-terracotta-600 shrink-0" />
          <p className="text-sm font-medium">
            Payment under review — our bakery staff is verifying your screenshot.
          </p>
        </div>
      );
    case 'rejected':
      return (
        <div className="flex flex-col gap-3 rounded-card border border-berry-600/40 bg-berry-600/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-berry-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-berry-600">
                Payment proof rejected — please re-upload
              </p>
              {latestProof?.adminNote && (
                <p className="mt-0.5 text-sm text-cocoa-900">Note: {latestProof.adminNote}</p>
              )}
            </div>
          </div>
          <Link to={`/checkout/upi/${order.orderNumber}${qs}`}>
            <Button size="sm">Upload again</Button>
          </Link>
        </div>
      );
    case 'expired':
      return (
        <div className="flex items-center gap-3 rounded-card border border-berry-600/40 bg-berry-600/10 p-4 text-berry-600">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-sm font-medium">UPI payment window expired.</p>
        </div>
      );
    default:
      return (
        <div className="flex flex-col gap-3 rounded-card border border-honey-400/60 bg-honey-400/15 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-terracotta-600 shrink-0" />
            <p className="text-sm font-medium text-cocoa-900">
              Awaiting UPI payment screenshot upload.
            </p>
          </div>
          <Link to={`/checkout/upi/${order.orderNumber}${qs}`}>
            <Button size="sm">Complete UPI payment</Button>
          </Link>
        </div>
      );
  }
}
