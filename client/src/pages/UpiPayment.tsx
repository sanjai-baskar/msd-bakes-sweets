import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { fetchOrderTracking } from '../api/orders';
import { fetchUpiConfig, uploadPaymentProof } from '../api/payments';
import { ScreenshotUploader } from '../components/checkout/ScreenshotUploader';
import { UpiPayPanel } from '../components/checkout/UpiPayPanel';
import { Container } from '../components/layout/Container';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { useCountdown } from '../hooks/useCountdown';
import { formatPaise } from '../lib/money';
import { useUiStore } from '../store/uiStore';

export function UpiPayment() {
  const { orderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [utr, setUtr] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const orderNumber = orderId || '';

  const { data: orderData, isLoading } = useQuery({
    queryKey: ['order-tracking', orderNumber, token],
    queryFn: () => fetchOrderTracking(orderNumber, { token }),
    enabled: Boolean(orderNumber),
    refetchInterval: 10000
  });

  const order = orderData?.order;
  const latestProof = orderData?.latestProof;
  const attemptsLeft = orderData?.attemptsLeft ?? 3;

  const { data: upiConfig } = useQuery({
    queryKey: ['upi-config', order?.pricing.total, order?.orderNumber],
    queryFn: () =>
      fetchUpiConfig({
        amount: order?.pricing.total,
        orderNumber: order?.orderNumber
      }),
    enabled: Boolean(order)
  });

  const countdown = useCountdown(order?.upiProofExpiresAt);

  const uploadMutation = useMutation({
    mutationFn: uploadPaymentProof,
    onSuccess: () => {
      addToast('success', 'Payment screenshot uploaded! Our staff will verify it shortly.');
      setUtr('');
      setFile(null);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['order-tracking', orderNumber, token] });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
        addToast('error', err.message);
      } else {
        setFormError('Upload failed. Please try again.');
      }
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const errs: Record<string, string> = {};
    if (!/^\d{12}$/.test(utr.trim())) {
      errs.utr = 'Please enter the exact 12-digit UTR / UPI reference number';
    }
    if (!file) {
      errs.screenshot = 'Please attach your UPI payment screenshot';
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    uploadMutation.mutate({
      orderNumber,
      token,
      utr: utr.trim(),
      screenshot: file!
    });
  };

  if (isLoading) {
    return (
      <Container className="py-10 max-w-2xl">
        <Skeleton className="h-12 w-2/3 mb-4" />
        <Skeleton className="h-64 w-full" />
      </Container>
    );
  }

  if (!order) {
    return (
      <Container className="py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-cocoa-900">Order not found</h1>
        <Link to="/order" className="mt-4 inline-block">
          <Button>Track an order</Button>
        </Link>
      </Container>
    );
  }

  const qs = token ? `?token=${encodeURIComponent(token)}` : '';
  const canUpload =
    ['awaiting_proof', 'rejected'].includes(order.paymentStatus) &&
    order.orderStatus !== 'cancelled' &&
    !countdown.expired &&
    attemptsLeft > 0;

  return (
    <>
      <Helmet>
        <title>UPI Payment — {order.orderNumber} · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8 max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-cocoa-700">Order {order.orderNumber}</p>
            <h1 className="font-display text-3xl font-bold text-cocoa-900">
              Complete UPI Payment
            </h1>
          </div>

          {['awaiting_proof', 'rejected'].includes(order.paymentStatus) && order.upiProofExpiresAt && (
            <div className="inline-flex items-center gap-2 rounded-full border border-honey-400 bg-honey-400/20 px-4 py-2 text-sm font-semibold text-cocoa-900">
              <Clock className="h-4 w-4 text-terracotta-600" aria-hidden="true" />
              <span className="tabular-nums">
                {countdown.expired ? 'Time expired' : `Pay within ${countdown.formatted}`}
              </span>
            </div>
          )}
        </div>

        {/* Verified State */}
        {order.paymentStatus === 'verified' && (
          <div className="rounded-card border border-sage-500/40 bg-sage-100 p-6 space-y-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-7 w-7 text-sage-500 shrink-0" />
              <div>
                <h2 className="font-display text-xl font-bold text-cocoa-900">
                  Payment Verified!
                </h2>
                <p className="text-sm text-cocoa-700">
                  Thank you! Your order ({formatPaise(order.pricing.total)}) is confirmed and
                  heading to our bakers.
                </p>
              </div>
            </div>
            <Link to={`/order/${order.orderNumber}${qs}`} className="inline-block">
              <Button>Track order status</Button>
            </Link>
          </div>
        )}

        {/* Pending Verification State */}
        {order.paymentStatus === 'pending_verification' && (
          <div className="rounded-card border border-honey-400/60 bg-honey-400/15 p-6 space-y-3">
            <div className="flex items-center gap-3">
              <Clock className="h-7 w-7 text-terracotta-600 shrink-0" />
              <div>
                <h2 className="font-display text-xl font-bold text-cocoa-900">
                  Payment under review
                </h2>
                <p className="text-sm text-cocoa-700">
                  We received your screenshot (UTR {latestProof?.utr}). Branch staff will verify it
                  shortly — this page updates automatically.
                </p>
              </div>
            </div>
            <Link to={`/order/${order.orderNumber}${qs}`} className="inline-block">
              <Button variant="secondary">View order page</Button>
            </Link>
          </div>
        )}

        {/* Rejected Notice */}
        {order.paymentStatus === 'rejected' && (
          <div className="rounded-card border border-berry-600/40 bg-berry-600/10 p-5 space-y-1">
            <div className="flex items-center gap-2 text-berry-600 font-semibold">
              <AlertCircle className="h-5 w-5" />
              <span>Previous screenshot was rejected</span>
            </div>
            {latestProof?.adminNote && (
              <p className="text-sm text-cocoa-900">Staff note: {latestProof.adminNote}</p>
            )}
            <p className="text-xs text-cocoa-700">
              Attempts remaining: <strong>{attemptsLeft}</strong>
            </p>
          </div>
        )}

        {/* Expired / Cancelled */}
        {(order.paymentStatus === 'expired' || order.orderStatus === 'cancelled') && (
          <div className="rounded-card border border-berry-600/40 bg-berry-600/10 p-5 space-y-3">
            <p className="font-semibold text-berry-600">
              This order was cancelled because the payment window expired.
            </p>
            <Link to="/shop" className="inline-block">
              <Button>Order again</Button>
            </Link>
          </div>
        )}

        {canUpload && upiConfig && (
          <>
            <UpiPayPanel
              upiId={upiConfig.upiId}
              payeeName={upiConfig.payeeName}
              qrImageUrl={upiConfig.qrImageUrl}
              upiUri={upiConfig.upiUri}
              amountPaise={order.pricing.total}
            />

            <form
              onSubmit={handleSubmit}
              className="rounded-card border border-line bg-cream-50 p-5 shadow-warm space-y-4"
            >
              <h2 className="font-display text-xl font-bold text-cocoa-900">
                2. Upload payment screenshot &amp; UTR
              </h2>

              <Input
                label="12-digit UTR / UPI Reference Number"
                required
                value={utr}
                onChange={(e) => setUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                error={fieldErrors.utr}
                placeholder="e.g., 412345678901"
                hint="Found in your UPI app transaction details"
              />

              <ScreenshotUploader
                file={file}
                onFileChange={setFile}
                error={fieldErrors.screenshot}
              />

              {formError && (
                <p
                  role="alert"
                  className="flex items-center gap-2 rounded-control bg-berry-600/10 p-3 text-sm font-medium text-berry-600"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={uploadMutation.isPending}
              >
                Submit screenshot for verification
              </Button>
            </form>
          </>
        )}
      </Container>
    </>
  );
}
