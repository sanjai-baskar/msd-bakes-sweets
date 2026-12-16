import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  RotateCw,
  XCircle,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchAdminProofDetail, verifyAdminProof } from '../../../api/admin';
import { ApiError, resolveMediaUrl } from '../../../api/client';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { Skeleton } from '../../../components/ui/Skeleton';
import { formatPaise } from '../../../lib/money';
import { formatSlotTime } from '../../../lib/pricing';
import { useUiStore } from '../../../store/uiStore';

const REJECT_PRESETS = [
  'Wrong amount transferred',
  'Unclear or cropped screenshot',
  'Wrong payee / UPI ID',
  'Duplicate UTR number',
  'Transaction pending or failed'
];

export function ProofReview() {
  const { proofId } = useParams<{ proofId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [bankMatched, setBankMatched] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [mismatchModalOpen, setMismatchModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-proof-detail', proofId],
    queryFn: () => fetchAdminProofDetail(proofId!),
    enabled: Boolean(proofId)
  });

  const verifyMutation = useMutation({
    mutationFn: (payload: {
      decision: 'approved' | 'rejected';
      note?: string;
      bankMatched?: boolean;
      confirmAmountMismatch?: boolean;
    }) => verifyAdminProof(proofId!, payload),
    onSuccess: (_res, vars) => {
      addToast(
        'success',
        vars.decision === 'approved' ? 'Payment approved! Order moved to verified.' : 'Payment rejected.'
      );
      queryClient.invalidateQueries({ queryKey: ['admin-proofs'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      navigate('/admin/payments');
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'AMOUNT_MISMATCH_CONFIRM_REQUIRED') {
        setMismatchModalOpen(true);
        return;
      }
      addToast('error', err instanceof ApiError ? err.message : 'Verification failed');
    }
  });

  const handleApprove = useCallback(() => {
    if (!data?.proof || data.proof.status !== 'pending') return;
    verifyMutation.mutate({ decision: 'approved', bankMatched });
  }, [data, bankMatched, verifyMutation]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        handleApprove();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (data?.proof.status === 'pending') setRejectOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleApprove, data?.proof.status]);

  if (isLoading || !data) {
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[480px]" />
        <Skeleton className="h-[480px]" />
      </div>
    );
  }

  const { proof, order, previousAttempts } = data;
  const isPending = proof.status === 'pending';

  const handleCopyUtr = async () => {
    try {
      await navigator.clipboard.writeText(proof.utr);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <>
      <Helmet>
        <title>Review Proof {order.orderNumber} · MSD Bakes and Sweets</title>
      </Helmet>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/admin/payments"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-cocoa-900 hover:text-terracotta-600"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to queue
          </Link>
          <span className="text-xs text-cocoa-700">Shortcuts: A = Approve · R = Reject</span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Screenshot Inspector */}
          <div className="lg:col-span-7 rounded-card border border-line bg-white p-4 shadow-warm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-cocoa-900">
                Payment Screenshot (Attempt #{proof.attempt})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  aria-label="Zoom out"
                  className="flex h-10 w-10 items-center justify-center rounded-control border border-line hover:bg-cream-100"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                  aria-label="Zoom in"
                  className="flex h-10 w-10 items-center justify-center rounded-control border border-line hover:bg-cream-100"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate 90 degrees"
                  className="flex h-10 w-10 items-center justify-center rounded-control border border-line hover:bg-cream-100"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="h-[520px] overflow-auto rounded-control border border-line bg-cream-50 flex items-center justify-center p-4">
              {proof.signedImageUrl && (
                <img
                  src={resolveMediaUrl(proof.signedImageUrl)}
                  alt={`UPI screenshot for ${order.orderNumber}`}
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center'
                  }}
                  className="max-h-full max-w-full object-contain transition-transform duration-150"
                />
              )}
            </div>
          </div>

          {/* Verification Panel */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-cocoa-700">Order</p>
                  <h1 className="font-display text-2xl font-bold text-cocoa-900">
                    {order.orderNumber}
                  </h1>
                </div>
                <Badge
                  variant={
                    proof.status === 'approved'
                      ? 'sage'
                      : proof.status === 'rejected'
                        ? 'berry'
                        : 'honey'
                  }
                >
                  {proof.status}
                </Badge>
              </div>

              <div className="rounded-control bg-cream-100 p-4">
                <span className="block text-xs text-cocoa-700">Expected order amount</span>
                <span className="tabular-nums font-display text-3xl font-bold text-cocoa-900">
                  {formatPaise(order.pricing.total)}
                </span>
              </div>

              <div className="rounded-control border border-line p-3.5">
                <span className="block text-xs text-cocoa-700">UTR / Reference entered</span>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="text-base font-bold text-cocoa-900">{proof.utr}</code>
                  <button
                    type="button"
                    onClick={handleCopyUtr}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-control border border-line px-2.5 text-xs font-medium hover:bg-cream-100"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-sage-500" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>

              <div className="text-sm text-cocoa-700 space-y-1">
                <p>
                  Customer: <strong className="text-cocoa-900">{order.guest.name}</strong> (
                  {order.guest.phone})
                </p>
                <p>Submitted: {formatSlotTime(proof.createdAt)}</p>
              </div>

              {isPending ? (
                <>
                  <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-control border border-line bg-cream-50 px-3.5 py-2">
                    <input
                      type="checkbox"
                      checked={bankMatched}
                      onChange={(e) => setBankMatched(e.target.checked)}
                      className="h-5 w-5 accent-sage-500"
                    />
                    <span className="text-sm font-medium text-cocoa-900">
                      Matched UTR &amp; amount in bank / UPI app
                    </span>
                  </label>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <Button
                      variant="danger"
                      onClick={() => setRejectOpen(true)}
                      disabled={verifyMutation.isPending}
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </Button>
                    <Button
                      onClick={handleApprove}
                      loading={verifyMutation.isPending}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve
                    </Button>
                  </div>
                </>
              ) : (
                <div className="rounded-control border border-line bg-cream-50 p-3 text-sm">
                  <p className="font-semibold text-cocoa-900 capitalize">Status: {proof.status}</p>
                  {proof.adminNote && <p className="mt-1 text-cocoa-700">Note: {proof.adminNote}</p>}
                  {proof.reviewedBy && (
                    <p className="mt-1 text-xs text-cocoa-700">
                      Reviewed by {proof.reviewedBy.name}
                    </p>
                  )}
                </div>
              )}
            </div>

            {previousAttempts.length > 0 && (
              <div className="rounded-card border border-line bg-white p-4 shadow-warm">
                <h2 className="font-display text-base font-bold text-cocoa-900">
                  Previous attempts
                </h2>
                <ul className="mt-2 space-y-2 text-xs">
                  {previousAttempts.map((prev) => (
                    <li
                      key={prev._id}
                      className="rounded-control border border-line bg-cream-50 p-2.5"
                    >
                      Attempt #{prev.attempt} · UTR {prev.utr} ·{' '}
                      <strong className="uppercase">{prev.status}</strong>
                      {prev.adminNote && <p className="mt-0.5 text-cocoa-700">{prev.adminNote}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reject Reason Modal */}
      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Reject Payment Proof">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setRejectNote(preset)}
                className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-cocoa-900 hover:bg-cream-100"
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="reject-note"
              className="mb-1.5 block text-sm font-medium text-cocoa-900"
            >
              Reason shown to customer <span className="text-berry-600">*</span>
            </label>
            <textarea
              id="reject-note"
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Explain what went wrong so the customer can re-upload..."
              className="w-full rounded-control border border-line bg-white p-3 text-sm text-cocoa-900"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={verifyMutation.isPending}
              disabled={rejectNote.trim().length < 3}
              onClick={() =>
                verifyMutation.mutate({
                  decision: 'rejected',
                  note: rejectNote.trim(),
                  bankMatched
                })
              }
            >
              Confirm Reject
            </Button>
          </div>
        </div>
      </Modal>

      {/* Amount Mismatch Modal */}
      <Modal
        open={mismatchModalOpen}
        onClose={() => setMismatchModalOpen(false)}
        title="Confirm Amount Mismatch"
      >
        <p className="text-sm text-cocoa-700">
          The claimed amount ({formatPaise(proof.amountClaimed)}) differs from the order total (
          {formatPaise(order.pricing.total)}). Are you sure you want to approve?
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setMismatchModalOpen(false)}>
            Cancel
          </Button>
          <Button
            loading={verifyMutation.isPending}
            onClick={() => {
              setMismatchModalOpen(false);
              verifyMutation.mutate({
                decision: 'approved',
                bankMatched,
                confirmAmountMismatch: true
              });
            }}
          >
            Yes, Approve Anyway
          </Button>
        </div>
      </Modal>
    </>
  );
}
