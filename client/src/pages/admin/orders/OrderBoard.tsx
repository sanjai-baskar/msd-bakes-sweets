import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Columns, List, Search } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  fetchAdminOrders,
  markAdminCodCollected,
  updateAdminOrderStatus
} from '../../../api/admin';
import { ApiError } from '../../../api/client';
import { OrderDto } from '../../../api/orders';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { formatPaise } from '../../../lib/money';
import { formatSlotTime } from '../../../lib/pricing';
import { useAuthStore } from '../../../store/authStore';
import { useCartStore } from '../../../store/cartStore';
import { useUiStore } from '../../../store/uiStore';

const BOARD_COLUMNS = [
  { key: 'placed', label: 'Placed' },
  { key: 'payment_verified', label: 'Payment Verified' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' }
];

function getValidNext(order: OrderDto): string[] {
  switch (order.orderStatus) {
    case 'placed':
      return order.paymentMethod === 'cod' ? ['preparing'] : [];
    case 'payment_verified':
      return ['preparing'];
    case 'preparing':
      return ['ready'];
    case 'ready':
      return order.fulfilment === 'delivery' ? ['out_for_delivery'] : ['delivered'];
    case 'out_for_delivery':
      return ['delivered'];
    default:
      return [];
  }
}

export function OrderBoard() {
  const user = useAuthStore((s) => s.user);
  const adminBranchFilter = useCartStore((s) => s.branchId);
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);
  const isAdmin = user?.role === 'admin';

  const [view, setView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [fulfilmentFilter, setFulfilmentFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: [
      'admin-orders',
      isAdmin ? adminBranchFilter : user?.branchId,
      search,
      fulfilmentFilter
    ],
    queryFn: () =>
      fetchAdminOrders({
        branchId: isAdmin ? adminBranchFilter || undefined : undefined,
        q: search || undefined,
        fulfilment: fulfilmentFilter || undefined,
        limit: 100
      }),
    refetchInterval: 20000
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateAdminOrderStatus(id, { status }),
    onSuccess: () => {
      addToast('success', 'Order status updated');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Status update failed');
    }
  });

  const codMutation = useMutation({
    mutationFn: ({ id, amount }: { id: string; amount: number }) =>
      markAdminCodCollected(id, amount),
    onSuccess: () => {
      addToast('success', 'COD marked as collected');
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Failed to mark COD collected');
    }
  });

  const orders = data?.data || [];

  return (
    <>
      <Helmet>
        <title>Orders · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold text-cocoa-900">Orders</h1>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setView('board')}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-control px-3 text-sm font-medium ${
                view === 'board'
                  ? 'bg-cocoa-900 text-cream-50'
                  : 'border border-line bg-white text-cocoa-900'
              }`}
            >
              <Columns className="h-4 w-4" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-control px-3 text-sm font-medium ${
                view === 'list'
                  ? 'bg-cocoa-900 text-cream-50'
                  : 'border border-line bg-white text-cocoa-900'
              }`}
            >
              <List className="h-4 w-4" />
              List
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-700" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, phone or name..."
              className="min-h-[44px] w-full rounded-control border border-line bg-white pl-10 pr-3 text-sm text-cocoa-900"
            />
          </div>

          <select
            value={fulfilmentFilter}
            onChange={(e) => setFulfilmentFilter(e.target.value)}
            className="min-h-[44px] rounded-control border border-line bg-white px-3 text-sm text-cocoa-900"
          >
            <option value="">All fulfilment</option>
            <option value="delivery">Delivery</option>
            <option value="pickup">Pickup</option>
          </select>
        </div>

        {isLoading ? (
          <p className="text-sm text-cocoa-700">Loading orders...</p>
        ) : view === 'board' ? (
          <div className="grid gap-4 overflow-x-auto pb-4 lg:grid-cols-6">
            {BOARD_COLUMNS.map((col) => {
              const colOrders = orders.filter((o) => o.orderStatus === col.key);
              return (
                <div
                  key={col.key}
                  className="min-w-[240px] rounded-card border border-line bg-cream-100/60 p-3 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-cocoa-900">{col.label}</h2>
                    <span className="tabular-nums rounded-full bg-cream-50 px-2 py-0.5 text-xs font-semibold text-cocoa-900">
                      {colOrders.length}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {colOrders.map((order) => {
                      const nextOptions = getValidNext(order);
                      return (
                        <div
                          key={order._id}
                          className="rounded-control border border-line bg-white p-3 shadow-warm space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              to={`/admin/orders/${order._id}`}
                              className="font-semibold text-sm text-terracotta-600 hover:underline"
                            >
                              {order.orderNumber}
                            </Link>
                            <Badge variant={order.paymentMethod === 'upi' ? 'honey' : 'cream'}>
                              {order.paymentMethod.toUpperCase()}
                            </Badge>
                          </div>

                          <p className="text-xs text-cocoa-900 font-medium">{order.guest.name}</p>
                          <p className="text-xs text-cocoa-700 line-clamp-2">
                            {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                          </p>
                          <p className="text-[11px] text-cocoa-700">
                            {order.fulfilment} · {formatSlotTime(order.scheduledFor)}
                          </p>

                          {nextOptions.map((nextStatus) => (
                            <Button
                              key={nextStatus}
                              size="sm"
                              variant="secondary"
                              className="w-full text-xs"
                              onClick={() =>
                                statusMutation.mutate({ id: order._id, status: nextStatus })
                              }
                            >
                              Move to {nextStatus.replace(/_/g, ' ')}
                            </Button>
                          ))}

                          {order.paymentMethod === 'cod' &&
                            order.orderStatus === 'delivered' &&
                            order.paymentStatus === 'cod_pending' && (
                              <Button
                                size="sm"
                                className="w-full text-xs"
                                onClick={() =>
                                  codMutation.mutate({
                                    id: order._id,
                                    amount: order.pricing.total
                                  })
                                }
                              >
                                Collect {formatPaise(order.pricing.total)}
                              </Button>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line bg-white shadow-warm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Slot</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((o) => (
                  <tr key={o._id} className="hover:bg-cream-100/40">
                    <td className="p-3 font-semibold">
                      <Link
                        to={`/admin/orders/${o._id}`}
                        className="text-terracotta-600 hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="p-3">
                      {o.guest.name}
                      <span className="block text-xs text-cocoa-700">{o.guest.phone}</span>
                    </td>
                    <td className="p-3 text-xs text-cocoa-700">
                      {formatSlotTime(o.scheduledFor)}
                    </td>
                    <td className="p-3 tabular-nums font-bold text-cocoa-900">
                      {formatPaise(o.pricing.total)}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          o.paymentStatus === 'verified' || o.paymentStatus === 'cod_collected'
                            ? 'sage'
                            : o.paymentStatus === 'rejected' || o.paymentStatus === 'expired'
                              ? 'berry'
                              : 'honey'
                        }
                      >
                        {o.paymentMethod.toUpperCase()} · {o.paymentStatus.replace(/_/g, ' ')}
                      </Badge>
                    </td>
                    <td className="p-3 capitalize">{o.orderStatus.replace(/_/g, ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
