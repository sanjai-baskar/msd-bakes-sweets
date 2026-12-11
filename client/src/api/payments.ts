import { apiFetch } from './client';

export function fetchUpiConfig(params?: { amount?: number; orderNumber?: string }) {
  const qs = new URLSearchParams();
  if (params?.amount) qs.set('amount', String(params.amount));
  if (params?.orderNumber) qs.set('orderNumber', params.orderNumber);
  return apiFetch<{
    upiId: string;
    payeeName: string;
    qrImageUrl: string;
    upiUri: string;
  }>(`/payments/upi-config?${qs.toString()}`);
}

export function uploadPaymentProof(params: {
  orderNumber: string;
  token?: string;
  phone?: string;
  utr: string;
  screenshot: File;
}) {
  const form = new FormData();
  form.append('utr', params.utr);
  form.append('screenshot', params.screenshot);

  const qs = new URLSearchParams();
  if (params.token) qs.set('token', params.token);
  if (params.phone) qs.set('phone', params.phone);

  return apiFetch<{
    proof: { id: string; status: string; attempt: number; utr: string };
    order: { paymentStatus: string; orderStatus: string };
  }>(`/orders/${encodeURIComponent(params.orderNumber)}/payment-proof?${qs.toString()}`, {
    method: 'POST',
    body: form
  });
}
