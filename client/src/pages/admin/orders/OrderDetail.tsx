import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import {
  fetchAdminOrderDetail,
  markAdminCodCollected,
  updateAdminOrderStatus
} from '../../../api/admin';
import { ApiError } from '../../../api/client';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatPaise } from '../../../lib/money';
import { formatSlotTime } from '../../../lib/pricing';
import { useUiStore } from '../../../store/uiStore';

export function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-order-detail', id],
    queryFn: () => fetchAdminOrderDetail(id!),
    enabled: Boolean(id)
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => updateAdminOrderStatus(id!, { status }),
    onSuccess: () => {
      addToast('success', 'Order status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-order-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Update failed');
    }
  });

  const codMutation = useMutation({
    mutationFn: (amount: number) => markAdminCodCollected(id!, amount),
    onSuccess: () => {
      addToast('success', 'COD marked collected');
      queryClient.invalidateQueries({ queryKey: ['admin-order-detail', id] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed');
    }
  });

  if (isLoading || !data) {
    return <Skeleton className="h-96 w-full" />;
  }

  const { order, proofs, allowedNextStatuses } = data;

  return (
    <>
      <Helmet>
        <title>Order {order.orderNumber} · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="max-w-4xl space-y-6">
        <Link
          to="/admin/orders"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-cocoa-900 hover:text-terracotta-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">{order.orderNumber}</h1>
            <p className="text-sm text-cocoa-700">
              {order.guest.name} · {order.guest.phone} · Scheduled{' '}
              {formatSlotTime(order.scheduledFor)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="cocoa">{order.orderStatus.replace(/_/g, ' ')}</Badge>
            <Badge variant="honey">
              {order.paymentMethod.toUpperCase()} · {order.paymentStatus.replace(/_/g, ' ')}
            </Badge>
          </div>
        </div>

        {/* Actions */}
        <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-3">
          <h2 className="font-display text-lg font-bold text-cocoa-900">Actions</h2>
          <div className="flex flex-wrap gap-2.5">
            {allowedNextStatuses.map((st) => (
              <Button
                key={st}
                variant={st === 'cancelled' ? 'danger' : 'primary'}
                size="sm"
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate(st)}
              >
                {st === 'cancelled' ? 'Cancel Order' : `Move to ${st.replace(/_/g, ' ')}`}
              </Button>
            ))}

            {order.paymentMethod === 'cod' &&
              order.orderStatus === 'delivered' &&
              order.paymentStatus === 'cod_pending' && (
                <Button
                  size="sm"
                  loading={codMutation.isPending}
                  onClick={() => codMutation.mutate(order.pricing.total)}
                >
                  Mark COD Collected ({formatPaise(order.pricing.total)})
                </Button>
              )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-card border border-line bg-white p-5 shadow-warm">
            <h2 className="mb-3 font-display text-lg font-bold text-cocoa-900">Items</h2>
            <ul className="divide-y divide-line text-sm">
              {order.items.map((item, idx) => (
                <li key={idx} className="flex justify-between gap-3 py-2">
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
                  <span className="tabular-nums font-medium">{formatPaise(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-line pt-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatPaise(order.pricing.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>GST</span>
                <span className="tabular-nums">{formatPaise(order.pricing.gst)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span className="tabular-nums">{formatPaise(order.pricing.deliveryFee)}</span>
              </div>
              <div className="flex justify-between font-bold text-cocoa-900 text-base pt-1">
                <span>Total</span>
                <span className="tabular-nums">{formatPaise(order.pricing.total)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-cocoa-900">Fulfilment</h2>
              <p className="mt-1 text-sm capitalize text-cocoa-700">{order.fulfilment}</p>
              {order.address && (
                <p className="mt-1 text-sm text-cocoa-900">
                  {order.address.line1}, {order.address.city} – {order.address.pincode}
                  {order.address.landmark ? ` (${order.address.landmark})` : ''}
                </p>
              )}
              {order.customerNote && (
                <p className="mt-2 rounded-control bg-cream-100 p-2.5 text-xs text-cocoa-900">
                  Note: {order.customerNote}
                </p>
              )}
            </div>

            {proofs.length > 0 && (
              <div>
                <h2 className="font-display text-lg font-bold text-cocoa-900">UPI Proofs</h2>
                <ul className="mt-2 space-y-2 text-xs">
                  {proofs.map((p) => (
                    <li
                      key={p._id}
                      className="flex items-center justify-between rounded-control border border-line p-2.5"
                    >
                      <span>
                        Attempt #{p.attempt} · UTR {p.utr} · <strong>{p.status}</strong>
                      </span>
                      <Link
                        to={`/admin/payments/${p._id}`}
                        className="font-semibold text-terracotta-600 hover:underline"
                      >
                        Review
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
