import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ClipboardList, Clock, IndianRupee } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { fetchAdminDashboard } from '../../api/admin';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatPaise } from '../../lib/money';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';

export function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const adminBranchFilter = useCartStore((s) => s.branchId);
  const isAdmin = user?.role === 'admin';

  const { data, isLoading } = useQuery({
    queryKey: ['admin-dashboard', isAdmin ? adminBranchFilter : user?.branchId],
    queryFn: () => fetchAdminDashboard(isAdmin ? adminBranchFilter || undefined : undefined),
    refetchInterval: 20000
  });

  if (isLoading || !data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  return (
    <>
      <Helmet>
        <title>Dashboard · Crumb &amp; Co. Admin</title>
      </Helmet>

      <div className="space-y-6">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Bakery Overview</h1>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-card border border-line bg-white p-5 shadow-warm">
            <div className="flex items-center justify-between text-cocoa-700">
              <span className="text-sm font-medium">Orders today</span>
              <ClipboardList className="h-5 w-5 text-terracotta-500" />
            </div>
            <p className="tabular-nums mt-2 font-display text-3xl font-bold text-cocoa-900">
              {data.ordersToday}
            </p>
          </div>

          <Link
            to="/admin/payments"
            className="rounded-card border border-line bg-white p-5 shadow-warm transition-shadow hover:shadow-warmLg"
          >
            <div className="flex items-center justify-between text-cocoa-700">
              <span className="text-sm font-medium">Pending UPI proofs</span>
              <Clock className="h-5 w-5 text-honey-400" />
            </div>
            <p className="tabular-nums mt-2 font-display text-3xl font-bold text-cocoa-900">
              {data.pendingVerifications}
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-terracotta-600">
              Review queue <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </Link>

          <div className="rounded-card border border-line bg-white p-5 shadow-warm">
            <div className="flex items-center justify-between text-cocoa-700">
              <span className="text-sm font-medium">Verified revenue today</span>
              <IndianRupee className="h-5 w-5 text-sage-500" />
            </div>
            <p className="tabular-nums mt-2 font-display text-3xl font-bold text-cocoa-900">
              {formatPaise(data.revenueToday)}
            </p>
          </div>

          <div className="rounded-card border border-line bg-white p-5 shadow-warm">
            <div className="flex items-center justify-between text-cocoa-700">
              <span className="text-sm font-medium">Revenue (7 days)</span>
              <IndianRupee className="h-5 w-5 text-sage-500" />
            </div>
            <p className="tabular-nums mt-2 font-display text-3xl font-bold text-cocoa-900">
              {formatPaise(data.revenueWeek)}
            </p>
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-warm">
          <h2 className="font-display text-xl font-bold text-cocoa-900">Orders by Status</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              'placed',
              'payment_verified',
              'preparing',
              'ready',
              'out_for_delivery',
              'delivered',
              'cancelled'
            ].map((status) => (
              <div
                key={status}
                className="rounded-control border border-line bg-cream-50 p-3 text-center"
              >
                <p className="tabular-nums font-display text-2xl font-bold text-cocoa-900">
                  {data.byStatus[status] || 0}
                </p>
                <p className="mt-1 text-xs capitalize text-cocoa-700">
                  {status.replace(/_/g, ' ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
