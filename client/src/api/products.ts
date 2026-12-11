import { apiFetch, apiFetchWithMeta } from './client';

export interface CategoryDto {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  sortOrder: number;
  type: 'cake' | 'snack' | 'hamper';
}

export interface ProductVariantDto {
  _id: string;
  productId: string;
  label: string;
  weightKg: number | null;
  price: number;
  sku: string;
  isActive: boolean;
  sortOrder: number;
}

export interface BranchAvailabilityDto {
  branchId: string;
  isAvailable: boolean;
  stock: number | null;
}

export interface ProductDto {
  _id: string;
  name: string;
  slug: string;
  categoryId: CategoryDto | string;
  description: string;
  ingredients?: string;
  allergens?: string;
  images: Array<{ url: string; alt: string }>;
  basePrice: number;
  priceUnit: 'per_kg' | 'per_piece' | 'per_box';
  hasEggless: boolean;
  egglessSurchargePerKg?: number;
  egglessFlat?: number;
  gstApplicable: boolean;
  tags: string[];
  availability: BranchAvailabilityDto[];
  status: 'draft' | 'published' | 'archived';
  variants: ProductVariantDto[];
  branchAvailability?: { isAvailable: boolean; stock: number | null };
  gstPercent?: number;
  defaultEgglessSurchargePerKg?: number;
}

export interface BranchDto {
  _id: string;
  name: string;
  slug: string;
  address: {
    line1: string;
    city: string;
    pincode: string;
    lat?: number;
    lng?: number;
  };
  phone: string;
  timings: Array<{ day: number; open: string; close: string; closed: boolean }>;
  servicePincodes: string[];
  deliveryFee: number;
  freeDeliveryAbove: number;
  isActive: boolean;
}

export interface PublicConfigDto {
  brandName: string;
  gstPercent: number;
  egglessSurchargePerKg: number;
  minOrderAmount: number;
  upiProofWindowMinutes: number;
  maxProofAttempts: number;
  codEnabled: boolean;
  upiEnabled: boolean;
  currency: string;
  leadTimeHours: number;
}

export function fetchCategories() {
  return apiFetch<CategoryDto[]>('/categories');
}

export function fetchProducts(params: {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  eggless?: boolean;
  branch?: string;
  q?: string;
  sort?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.minPrice !== undefined) qs.set('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) qs.set('maxPrice', String(params.maxPrice));
  if (params.eggless) qs.set('eggless', 'true');
  if (params.branch) qs.set('branch', params.branch);
  if (params.q) qs.set('q', params.q);
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  return apiFetchWithMeta<
    ProductDto[],
    { page: number; limit: number; total: number; totalPages: number }
  >(`/products?${qs.toString()}`);
}

export function fetchProductBySlug(slug: string) {
  return apiFetch<ProductDto>(`/products/${slug}`);
}

export function fetchPriceQuote(payload: {
  variantId: string;
  quantity: number;
  eggless: boolean;
}) {
  return apiFetch<{
    unitPrice: number;
    egglessSurcharge: number;
    subtotal: number;
    gst: number;
    total: number;
  }>('/products/price-quote', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function fetchBranches() {
  return apiFetch<BranchDto[]>('/branches');
}

export function suggestBranchByPincode(pincode: string) {
  return apiFetch<BranchDto | null>(`/branches/suggest?pincode=${encodeURIComponent(pincode)}`);
}

export function fetchPublicConfig() {
  return apiFetch<PublicConfigDto>('/branches/public-config');
}
