import { useQuery } from '@tanstack/react-query';
import { Clock, CreditCard } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { fetchAdminProofs } from '../../../api/admin';
import { resolveMediaUrl } from '../../../api/client';
import { OrderDto } from '../../../api/orders';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatPaise } from '../../../lib/money';
import { useAuthStore } from '../../../store/authStore';
import { useCartStore } from '../../../store/cartStore';

export function VerificationQueue() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const adminBranchFilter = useCartStore((s) => s.branchId);
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-proofs', tab, isAdmin ? adminBranchFilter : user?.branchId],
    queryFn: () =>
      fetchAdminProofs({
        status: tab,
        branchId: isAdmin ? adminBranchFilter || undefined : undefined
      }),
    refetchInterval: 20000
  });

  const proofs = data?.data || [];

  const getWaitMinutes = (iso: string) =>
    Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));

  return (
    <>
      <Helmet>
        <title>UPI Verification Queue · MSD Bakes and Sweets</title>
      </Helmet>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">
              UPI Verification Queue
            </h1>
            <p className="text-sm text-cocoa-700">
              Oldest pending proofs appear first. Click any row to inspect screenshot.
            </p>
          </div>
        </div>

        <div className="flex gap-2 border-b border-line pb-3">
          {(['pending', 'approved', 'rejected'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setTab(status)}
              className={`min-h-[42px] rounded-full px-4 text-sm font-medium capitalize transition-colors ${
                tab === status
                  ? 'bg-cocoa-900 text-cream-50'
                  : 'border border-line bg-white text-cocoa-900 hover:bg-cream-100'
              }`}
            >
              {status}
              {status === 'pending' && tab === 'pending' ? ` (${data?.meta.total || 0})` : ''}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : proofs.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="h-6 w-6" />}
            title={`No ${tab} payment proofs`}
            description={
              tab === 'pending'
                ? 'All uploaded UPI screenshots have been reviewed.'
                : `No ${tab} proofs found.`
            }
          />
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-white shadow-warm">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream-100/70 text-xs uppercase text-cocoa-700">
                <tr>
                  <th className="p-3">Proof</th>
                  <th className="p-3">Order</th>
                  <th className="p-3 hidden sm:table-cell">Customer</th>
                  <th className="p-3">Expected</th>
                  <th className="p-3 hidden md:table-cell">UTR</th>
                  <th className="p-3">Attempt</th>
                  <th className="p-3">Waiting</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {proofs.map((proof) => {
                  const order = proof.orderId as OrderDto;
                  const waitMins = getWaitMinutes(proof.createdAt);
                  return (
                    <tr
                      key={proof._id}
                      onClick={() => navigate(`/admin/payments/${proof._id}`)}
                      className="cursor-pointer transition-colors hover:bg-cream-100/50"
                    >
                      <td className="p-3">
                        {proof.thumbnailUrl && (
                          <img
                            src={resolveMediaUrl(proof.thumbnailUrl)}
                            alt={`Proof for ${order?.orderNumber}`}
                            className="h-14 w-12 rounded-control border border-line object-cover bg-cream-50"
                          />
                        )}
                      </td>
                      <td className="p-3 font-semibold text-cocoa-900">
                        {order?.orderNumber || '—'}
                      </td>
                      <td className="p-3 hidden sm:table-cell text-cocoa-700">
                        {order?.guest?.name}
                        <span className="block text-xs">{order?.guest?.phone}</span>
                      </td>
                      <td className="p-3 tabular-nums font-bold text-cocoa-900">
                        {order ? formatPaise(order.pricing.total) : '—'}
                      </td>
                      <td className="p-3 hidden md:table-cell font-mono text-xs text-cocoa-900">
                        {proof.utr}
                      </td>
                      <td className="p-3">
                        <Badge variant="cream">#{proof.attempt}</Badge>
                      </td>
                      <td className="p-3">
                        {proof.status === 'pending' ? (
                          <Badge
                            variant={
                              waitMins > 30 ? 'berry' : waitMins > 15 ? 'honey' : 'cream'
                            }
                            icon={<Clock className="h-3.5 w-3.5" />}
                          >
                            {waitMins}m
                          </Badge>
                        ) : (
                          <Badge variant={proof.status === 'approved' ? 'sage' : 'berry'}>
                            {proof.status}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
