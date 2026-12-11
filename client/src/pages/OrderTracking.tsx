import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Phone, Search } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { cancelCustomerOrder, fetchOrderTracking } from '../api/orders';
import { Container } from '../components/layout/Container';
import { PaymentStatusBanner } from '../components/order/PaymentStatusBanner';
import { StatusTimeline } from '../components/order/StatusTimeline';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { formatPaise } from '../lib/money';
import { formatSlotTime } from '../lib/pricing';
import { useUiStore } from '../store/uiStore';

export function OrderTracking() {
  const { orderNumber } = useParams<{ orderNumber?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const token = searchParams.get('token') || '';
  const phoneQuery = searchParams.get('phone') || '';
  const placed = searchParams.get('placed') === '1';

  const [lookupOrderNo, setLookupOrderNo] = useState(orderNumber || '');
  const [lookupPhone, setLookupPhone] = useState(phoneQuery);

  const hasAuth = Boolean(orderNumber && (token || phoneQuery));

  const { data, isLoading, error } = useQuery({
    queryKey: ['order-tracking', orderNumber, token, phoneQuery],
    queryFn: () =>
      fetchOrderTracking(orderNumber!, {
        token: token || undefined,
        phone: phoneQuery || undefined
      }),
    enabled: Boolean(orderNumber),
    refetchInterval: 15000
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      cancelCustomerOrder(orderNumber!, {
        reason: 'Cancelled by customer',
        token: token || undefined,
        phone: phoneQuery || undefined
      }),
    onSuccess: () => {
      addToast('info', 'Order cancelled');
      queryClient.invalidateQueries({ queryKey: ['order-tracking', orderNumber] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Could not cancel order');
    }
  });

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupOrderNo.trim() || !lookupPhone.trim()) return;
    navigate(
      `/order/${encodeURIComponent(lookupOrderNo.trim())}?phone=${encodeURIComponent(
        lookupPhone.trim()
      )}`
    );
  };

  if (!orderNumber || (!hasAuth && error)) {
    return (
      <>
        <Helmet>
          <title>Track Your Order · MSD Bakes and Sweets</title>
        </Helmet>
        <Container className="py-10 max-w-md">
          <h1 className="font-display text-3xl font-bold text-cocoa-900">Track your order</h1>
          <p className="mt-1 text-sm text-cocoa-700">
            Enter your order number and the mobile number used at checkout.
          </p>

          <form
            onSubmit={handleLookup}
            className="mt-6 rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4"
          >
            <Input
              label="Order number"
              required
              value={lookupOrderNo}
              onChange={(e) => setLookupOrderNo(e.target.value)}
              placeholder="BK-20261211-0001"
            />
            <Input
              label="Mobile number"
              type="tel"
              required
              value={lookupPhone}
              onChange={(e) => setLookupPhone(e.target.value)}
              placeholder="9876543210"
            />
            {error && (
              <p role="alert" className="text-sm font-medium text-berry-600">
                Could not find a matching order. Check the order number and phone number.
              </p>
            )}
            <Button type="submit" className="w-full">
              <Search className="h-4 w-4" aria-hidden="true" />
              Find order
            </Button>
          </form>
        </Container>
      </>
    );
  }

  if (isLoading) {
    return (
      <Container className="py-10 max-w-3xl space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48 w-full" />
      </Container>
    );
  }

  const order = data?.order;
  if (!order) {
    return (
      <Container className="py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Order not found</h1>
        <Link to="/order" className="mt-4 inline-block">
          <Button>Try another order</Button>
        </Link>
      </Container>
    );
  }

  const canCancel = ['placed', 'payment_verified'].includes(order.orderStatus);

  return (
    <>
      <Helmet>
        <title>Order {order.orderNumber} · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8 max-w-4xl space-y-6">
        {placed && (
          <div className="flex items-center gap-3 rounded-card border border-sage-500/40 bg-sage-100 p-4 text-cocoa-900">
            <CheckCircle2 className="h-6 w-6 text-sage-500 shrink-0" />
            <div>
              <p className="font-semibold">Order confirmed!</p>
              <p className="text-sm text-cocoa-700">
                Save your order number <strong>{order.orderNumber}</strong> to check status
                anytime.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-cocoa-700">Order number</p>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">{order.orderNumber}</h1>
            <p className="mt-1 text-sm text-cocoa-700">
              {order.fulfilment === 'delivery' ? 'Delivery' : 'Branch pickup'} scheduled for{' '}
              <strong>{formatSlotTime(order.scheduledFor)}</strong>
            </p>
          </div>

          {order.branch?.phone && (
            <a href={`tel:${order.branch.phone}`}>
              <Button variant="secondary" size="sm">
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call {order.branch.name}
              </Button>
            </a>
          )}
        </div>

        <PaymentStatusBanner order={order} latestProof={data?.latestProof} token={token} />

        <div className="grid gap-6 md:grid-cols-12">
          <div className="md:col-span-6 rounded-card border border-line bg-cream-50 p-5 shadow-warm">
            <h2 className="mb-4 font-display text-xl font-bold text-cocoa-900">Order Progress</h2>
            <StatusTimeline order={order} />

            {canCancel && (
              <div className="mt-6 border-t border-line pt-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-berry-600"
                  loading={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate()}
                >
                  Cancel this order
                </Button>
              </div>
            )}
          </div>

          <div className="md:col-span-6 space-y-4">
            <div className="rounded-card border border-line bg-cream-50 p-5 shadow-warm">
              <h2 className="mb-3 font-display text-xl font-bold text-cocoa-900">Items</h2>
              <ul className="divide-y divide-line text-sm">
                {order.items.map((item, idx) => (
                  <li key={idx} className="flex justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-cocoa-900">
                        {item.name} × {item.quantity}
                      </p>
                      <p className="text-xs text-cocoa-700">
                        {item.variantLabel}
                        {item.eggless ? ' · Eggless' : ''}
                        {item.messageOnCake ? ` · “${item.messageOnCake}”` : ''}
                      </p>
                    </div>
                    <span className="tabular-nums font-medium text-cocoa-900">
                      {formatPaise(item.lineTotal)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPaise(order.pricing.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST</span>
                  <span className="tabular-nums">{formatPaise(order.pricing.gst)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery fee</span>
                  <span className="tabular-nums">
                    {order.pricing.deliveryFee === 0
                      ? 'Free'
                      : formatPaise(order.pricing.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-cocoa-900">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPaise(order.pricing.total)}</span>
                </div>
              </div>
            </div>

            {order.branch && (
              <div className="rounded-card border border-line bg-cream-100/70 p-4 text-sm">
                <p className="font-semibold text-cocoa-900">{order.branch.name}</p>
                <p className="text-cocoa-700">
                  {order.branch.address.line1}, {order.branch.address.city}{' '}
                  {order.branch.address.pincode}
                </p>
                {order.fulfilment === 'delivery' && order.address && (
                  <p className="mt-2 text-xs text-cocoa-700">
                    Delivering to: {order.address.line1}, {order.address.city}{' '}
                    {order.address.pincode}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </Container>
    </>
  );
}
