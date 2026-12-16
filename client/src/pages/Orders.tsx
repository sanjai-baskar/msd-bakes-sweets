import { useQuery } from '@tanstack/react-query';
import { LogOut, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, Navigate } from 'react-router-dom';
import { logout } from '../api/auth';
import { fetchMyOrders } from '../api/orders';
import { Container } from '../components/layout/Container';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { formatPaise } from '../lib/money';
import { formatSlotTime } from '../lib/pricing';
import { useAuthStore } from '../store/authStore';

export function Orders() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['my-orders', page],
    queryFn: () => fetchMyOrders(page),
    enabled: Boolean(user)
  });

  if (initialized && !user) {
    return <Navigate to="/account/login" replace />;
  }

  const orders = data?.data || [];
  const meta = data?.meta;

  return (
    <>
      <Helmet>
        <title>My Orders · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8 max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">Your Orders</h1>
            {user && (
              <p className="text-sm text-cocoa-700">
                Signed in as {user.name}
                {user.phone ? ` · ${user.phone.replace(/^\+91/, '')}` : ''}
              </p>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => logout()}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </Button>
        </div>

        <div className="flex gap-1 rounded-control bg-cream-100 p-1">
          <Link
            to="/account/profile"
            className="flex-1 rounded-control px-4 py-2.5 text-center text-sm font-semibold text-cocoa-700 hover:text-cocoa-900"
          >
            Profile &amp; Address
          </Link>
          <Link
            to="/account/orders"
            className="flex-1 rounded-control bg-white px-4 py-2.5 text-center text-sm font-semibold text-cocoa-900 shadow-warm"
          >
            My Orders
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="No orders yet"
            description="When you place an order while signed in (or using your registered mobile number), it will appear here."
            action={
              <Link to="/shop">
                <Button>Browse menu</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <Link
                key={order._id}
                to={`/order/${order.orderNumber}?phone=${encodeURIComponent(order.guest.phone)}`}
                className="block rounded-card border border-line bg-cream-50 p-5 shadow-warm transition-shadow hover:shadow-warmLg"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-bold text-cocoa-900">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-cocoa-700">{formatSlotTime(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={order.orderStatus === 'cancelled' ? 'berry' : 'sage'}>
                      {order.orderStatus.replace(/_/g, ' ')}
                    </Badge>
                    <span className="tabular-nums font-bold text-cocoa-900">
                      {formatPaise(order.pricing.total)}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-cocoa-700">
                  {order.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                </p>
              </Link>
            ))}

            {meta && meta.totalPages > 1 && (
              <div className="flex justify-center gap-3 pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </Container>
    </>
  );
}
