import { apiFetch, apiFetchWithMeta } from './client';
import { OrderDto } from './orders';
import { BranchDto, CategoryDto, ProductDto } from './products';

export interface DashboardStats {
  ordersToday: number;
  pendingVerifications: number;
  revenueToday: number;
  revenueWeek: number;
  byStatus: Record<string, number>;
}

export interface PaymentProofItem {
  _id: string;
  orderId: OrderDto | string;
  branchId: { _id: string; name: string } | string;
  utr: string;
  amountClaimed: number;
  attempt: number;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  bankMatched?: boolean;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: { _id: string; name: string; email: string };
  thumbnailUrl?: string;
  signedImageUrl?: string;
}

export function fetchAdminDashboard(branchId?: string) {
  const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
  return apiFetch<DashboardStats>(`/admin/dashboard${qs}`);
}

export function fetchAdminProofs(params: {
  status?: string;
  branchId?: string;
  page?: number;
}) {
  const qs = new URLSearchParams();
  if (params.status) qs.set('status', params.status);
  if (params.branchId) qs.set('branchId', params.branchId);
  if (params.page) qs.set('page', String(params.page));
  return apiFetchWithMeta<
    PaymentProofItem[],
    { page: number; limit: number; total: number; totalPages: number }
  >(`/admin/payment-proofs?${qs.toString()}`);
}

export function fetchAdminProofDetail(id: string) {
  return apiFetch<{
    proof: PaymentProofItem;
    order: OrderDto;
    previousAttempts: PaymentProofItem[];
  }>(`/admin/payment-proofs/${id}`);
}

export function verifyAdminProof(
  id: string,
  payload: {
    decision: 'approved' | 'rejected';
    note?: string;
    bankMatched?: boolean;
    confirmAmountMismatch?: boolean;
  }
) {
  return apiFetch<{ proof: PaymentProofItem; order: OrderDto }>(
    `/admin/payment-proofs/${id}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
}

export function fetchAdminOrders(params: {
  branchId?: string;
  orderStatus?: string;
  paymentStatus?: string;
  fulfilment?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.branchId) qs.set('branchId', params.branchId);
  if (params.orderStatus) qs.set('orderStatus', params.orderStatus);
  if (params.paymentStatus) qs.set('paymentStatus', params.paymentStatus);
  if (params.fulfilment) qs.set('fulfilment', params.fulfilment);
  if (params.q) qs.set('q', params.q);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return apiFetchWithMeta<
    OrderDto[],
    { page: number; limit: number; total: number; totalPages: number }
  >(`/admin/orders?${qs.toString()}`);
}

export function fetchAdminOrderDetail(id: string) {
  return apiFetch<{
    order: OrderDto;
    proofs: PaymentProofItem[];
    allowedNextStatuses: string[];
  }>(`/admin/orders/${id}`);
}

export function updateAdminOrderStatus(id: string, payload: { status: string; note?: string }) {
  return apiFetch<{ order: OrderDto }>(`/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export function markAdminCodCollected(id: string, amount: number) {
  return apiFetch<{ order: OrderDto }>(`/admin/orders/${id}/cod-collected`, {
    method: 'PATCH',
    body: JSON.stringify({ amount })
  });
}

export function fetchAdminProducts(status?: string) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : '';
  return apiFetch<ProductDto[]>(`/admin/products${qs}`);
}

export function fetchAdminProduct(id: string) {
  return apiFetch<ProductDto>(`/admin/products/${id}`);
}

export function saveAdminProduct(id: string | null, payload: Record<string, unknown>) {
  return apiFetch<ProductDto>(id ? `/admin/products/${id}` : '/admin/products', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(payload)
  });
}

export function uploadAdminProductImages(id: string, files: File[]) {
  const form = new FormData();
  for (const f of files) {
    form.append('images', f);
  }
  return apiFetch<{ images: Array<{ url: string; alt: string }> }>(
    `/admin/products/${id}/images`,
    {
      method: 'POST',
      body: form
    }
  );
}

export function deleteAdminProduct(id: string) {
  return apiFetch(`/admin/products/${id}`, { method: 'DELETE' });
}

export function fetchAdminCategories() {
  return apiFetch<CategoryDto[]>('/admin/categories');
}

export function saveAdminCategory(id: string | null, payload: Record<string, unknown>) {
  return apiFetch<CategoryDto>(id ? `/admin/categories/${id}` : '/admin/categories', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(payload)
  });
}

export function deleteAdminCategory(id: string) {
  return apiFetch(`/admin/categories/${id}`, { method: 'DELETE' });
}

export function fetchAdminBranches() {
  return apiFetch<BranchDto[]>('/admin/branches');
}

export function saveAdminBranch(id: string | null, payload: Record<string, unknown>) {
  return apiFetch<BranchDto>(id ? `/admin/branches/${id}` : '/admin/branches', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(payload)
  });
}

export function fetchAdminStaff() {
  return apiFetch<
    Array<{
      _id: string;
      name: string;
      email: string;
      role: 'staff' | 'admin';
      branchId?: { _id: string; name: string } | string;
      isActive: boolean;
    }>
  >('/admin/staff');
}

export function createAdminStaff(payload: Record<string, unknown>) {
  return apiFetch('/admin/staff', { method: 'POST', body: JSON.stringify(payload) });
}

export function updateAdminStaff(id: string, payload: Record<string, unknown>) {
  return apiFetch(`/admin/staff/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export function resetAdminStaffPassword(id: string, password: string) {
  return apiFetch(`/admin/staff/${id}/reset-password`, {
    method: 'POST',
    body: JSON.stringify({ password })
  });
}

export function fetchAdminSettings() {
  return apiFetch<Record<string, any>>('/admin/settings');
}

export function updateAdminSettings(payload: Record<string, unknown>) {
  return apiFetch<Record<string, any>>('/admin/settings', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export function fetchStockProducts(branchId?: string) {
  const qs = branchId ? `?branchId=${encodeURIComponent(branchId)}` : '';
  return apiFetch<
    Array<{
      _id: string;
      name: string;
      category?: { name: string };
      status: string;
      availability: { branchId: string; isAvailable: boolean; stock: number | null };
    }>
  >(`/admin/stock-products${qs}`);
}

export function updateBranchStock(
  updates: Array<{ productId: string; branchId: string; stock: number | null; isAvailable: boolean }>
) {
  return apiFetch('/admin/stock', { method: 'PATCH', body: JSON.stringify(updates) });
}
