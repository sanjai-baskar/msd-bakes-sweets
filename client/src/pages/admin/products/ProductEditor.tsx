import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  fetchAdminBranches,
  fetchAdminCategories,
  fetchAdminProduct,
  saveAdminProduct,
  uploadAdminProductImages
} from '../../../api/admin';
import { ApiError, resolveMediaUrl } from '../../../api/client';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { useUiStore } from '../../../store/uiStore';

interface VariantForm {
  _id?: string;
  label: string;
  weightKg: string;
  priceRs: string;
  sku: string;
  isActive: boolean;
}

interface AvailabilityForm {
  branchId: string;
  branchName: string;
  isAvailable: boolean;
  madeToOrder: boolean;
  stock: string;
}

export function ProductEditor() {
  const { id } = useParams<{ id?: string }>();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const addToast = useUiStore((s) => s.addToast);

  const [tab, setTab] = useState<'basics' | 'images' | 'variants' | 'availability'>('basics');

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [allergens, setAllergens] = useState('');
  const [priceUnit, setPriceUnit] = useState<'per_kg' | 'per_piece' | 'per_box'>('per_kg');
  const [hasEggless, setHasEggless] = useState(true);
  const [gstApplicable, setGstApplicable] = useState(true);
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('published');
  const [images, setImages] = useState<Array<{ url: string; alt: string }>>([]);
  const [variants, setVariants] = useState<VariantForm[]>([
    { label: '500 g', weightKg: '0.5', priceRs: '450', sku: '', isActive: true }
  ]);
  const [availability, setAvailability] = useState<AvailabilityForm[]>([]);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: fetchAdminCategories
  });
  const { data: branches } = useQuery({
    queryKey: ['admin-branches'],
    queryFn: fetchAdminBranches
  });
  const { data: existing } = useQuery({
    queryKey: ['admin-product', id],
    queryFn: () => fetchAdminProduct(id!),
    enabled: !isNew
  });

  useEffect(() => {
    if (categories && categories.length > 0 && !categoryId && isNew) {
      setCategoryId(categories[0]._id);
    }
  }, [categories, categoryId, isNew]);

  useEffect(() => {
    if (branches && isNew && availability.length === 0) {
      setAvailability(
        branches.map((b) => ({
          branchId: b._id,
          branchName: b.name,
          isAvailable: true,
          madeToOrder: true,
          stock: '20'
        }))
      );
    }
  }, [branches, isNew, availability.length]);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setSlug(existing.slug);
    setCategoryId(
      typeof existing.categoryId === 'string' ? existing.categoryId : existing.categoryId._id
    );
    setDescription(existing.description || '');
    setIngredients(existing.ingredients || '');
    setAllergens(existing.allergens || '');
    setPriceUnit(existing.priceUnit);
    setHasEggless(existing.hasEggless);
    setGstApplicable(existing.gstApplicable);
    setTags((existing.tags || []).join(', '));
    setStatus(existing.status);
    setImages(existing.images || []);
    setVariants(
      existing.variants.map((v) => ({
        _id: v._id,
        label: v.label,
        weightKg: v.weightKg !== null ? String(v.weightKg) : '',
        priceRs: String(Math.round(v.price / 100)),
        sku: v.sku,
        isActive: v.isActive
      }))
    );
    if (branches) {
      setAvailability(
        branches.map((b) => {
          const found = existing.availability.find((a) => a.branchId === b._id);
          return {
            branchId: b._id,
            branchName: b.name,
            isAvailable: found ? found.isAvailable : false,
            madeToOrder: found ? found.stock === null : false,
            stock: found && found.stock !== null ? String(found.stock) : '20'
          };
        })
      );
    }
  }, [existing, branches]);

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      saveAdminProduct(isNew ? null : id!, payload),
    onSuccess: (saved) => {
      addToast('success', 'Product saved');
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      if (isNew) {
        navigate(`/admin/products/${saved._id}`, { replace: true });
      }
    },
    onError: (err) => {
      addToast('error', err instanceof ApiError ? err.message : 'Save failed');
    }
  });

  const handleUploadImages = async (files: FileList | null) => {
    if (!files || files.length === 0 || isNew) return;
    try {
      const res = await uploadAdminProductImages(id!, Array.from(files));
      setImages(res.images);
      addToast('success', 'Images uploaded');
    } catch (err) {
      addToast('error', err instanceof ApiError ? err.message : 'Upload failed');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      name: name.trim(),
      slug: (slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).trim(),
      categoryId,
      description: description.trim(),
      ingredients: ingredients.trim(),
      allergens: allergens.trim(),
      images,
      priceUnit,
      hasEggless,
      gstApplicable,
      tags: tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status,
      variants: variants.map((v, idx) => ({
        ...(v._id ? { _id: v._id } : {}),
        label: v.label.trim(),
        weightKg: v.weightKg ? Number(v.weightKg) : null,
        price: Math.round(Number(v.priceRs || 0) * 100),
        sku: v.sku.trim(),
        isActive: v.isActive,
        sortOrder: idx
      })),
      availability: availability.map((a) => ({
        branchId: a.branchId,
        isAvailable: a.isAvailable,
        stock: a.madeToOrder ? null : Number(a.stock || 0)
      }))
    });
  };

  return (
    <>
      <Helmet>
        <title>{isNew ? 'New Product' : `Edit ${name || 'Product'}`} · MSD Bakes and Sweets</title>
      </Helmet>

      <form onSubmit={handleSave} className="max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/admin/products"
              className="flex h-10 w-10 items-center justify-center rounded-control border border-line hover:bg-cream-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="font-display text-2xl font-bold text-cocoa-900">
              {isNew ? 'New Product' : name || 'Edit Product'}
            </h1>
          </div>

          <Button type="submit" loading={saveMutation.isPending}>
            Save Product
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-line pb-3">
          {(['basics', 'images', 'variants', 'availability'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[40px] rounded-full px-4 text-sm font-medium capitalize ${
                tab === t
                  ? 'bg-cocoa-900 text-cream-50'
                  : 'border border-line bg-white text-cocoa-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'basics' && (
          <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Product name"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (isNew) {
                    setSlug(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                    );
                  }
                }}
              />
              <Input
                label="URL Slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-cocoa-900">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
                >
                  {(categories || []).map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-cocoa-900">
                  Price unit
                </label>
                <select
                  value={priceUnit}
                  onChange={(e) =>
                    setPriceUnit(e.target.value as 'per_kg' | 'per_piece' | 'per_box')
                  }
                  className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
                >
                  <option value="per_kg">Per kg</option>
                  <option value="per_box">Per box</option>
                  <option value="per_piece">Per piece</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-cocoa-900">Status</label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as 'draft' | 'published' | 'archived')
                  }
                  className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-cocoa-900">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-control border border-line bg-white p-3 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Ingredients"
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
              />
              <Input
                label="Allergens"
                value={allergens}
                onChange={(e) => setAllergens(e.target.value)}
              />
            </div>

            <Input
              label="Tags (comma separated)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="bestseller, chocolate, gift"
            />

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={hasEggless}
                  onChange={(e) => setHasEggless(e.target.checked)}
                  className="h-5 w-5 accent-sage-500"
                />
                Eggless option available
              </label>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={gstApplicable}
                  onChange={(e) => setGstApplicable(e.target.checked)}
                  className="h-5 w-5 accent-sage-500"
                />
                GST applicable
              </label>
            </div>
          </div>
        )}

        {tab === 'images' && (
          <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
            {isNew ? (
              <p className="text-sm text-cocoa-700">
                Save the product first, then upload product photos here (up to 6 images, 3 MB each).
              </p>
            ) : (
              <label className="flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed border-line bg-cream-50 p-4">
                <Upload className="mb-2 h-6 w-6 text-terracotta-500" />
                <span className="text-sm font-semibold">Upload product images</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => handleUploadImages(e.target.files)}
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {images.map((img, i) => (
                <div key={img.url + i} className="rounded-control border border-line p-2 space-y-2">
                  <img
                    src={resolveMediaUrl(img.url)}
                    alt={img.alt}
                    className="aspect-[4/5] w-full rounded object-cover bg-cream-100"
                  />
                  <button
                    type="button"
                    onClick={() => setImages(images.filter((_, idx) => idx !== i))}
                    className="w-full text-xs font-medium text-berry-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'variants' && (
          <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-4">
            {variants.map((v, idx) => (
              <div
                key={idx}
                className="grid items-end gap-3 rounded-control border border-line bg-cream-50 p-3 sm:grid-cols-5"
              >
                <Input
                  label="Label"
                  required
                  value={v.label}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx] = { ...v, label: e.target.value };
                    setVariants(next);
                  }}
                />
                <Input
                  label="Weight (kg)"
                  type="number"
                  step="0.1"
                  value={v.weightKg}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx] = { ...v, weightKg: e.target.value };
                    setVariants(next);
                  }}
                  placeholder="Optional"
                />
                <Input
                  label="Price (₹)"
                  type="number"
                  required
                  value={v.priceRs}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx] = { ...v, priceRs: e.target.value };
                    setVariants(next);
                  }}
                />
                <Input
                  label="SKU"
                  required
                  value={v.sku}
                  onChange={(e) => {
                    const next = [...variants];
                    next[idx] = { ...v, sku: e.target.value };
                    setVariants(next);
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    variants.length > 1 && setVariants(variants.filter((_, i) => i !== idx))
                  }
                  className="flex h-12 items-center justify-center rounded-control border border-line text-berry-600 hover:bg-berry-600/10"
                  aria-label="Remove variant"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() =>
                setVariants([
                  ...variants,
                  { label: '', weightKg: '', priceRs: '500', sku: '', isActive: true }
                ])
              }
            >
              <Plus className="h-4 w-4" />
              Add variant
            </Button>
          </div>
        )}

        {tab === 'availability' && (
          <div className="rounded-card border border-line bg-white p-5 shadow-warm space-y-3">
            {availability.map((a, idx) => (
              <div
                key={a.branchId}
                className="flex flex-wrap items-center justify-between gap-4 rounded-control border border-line bg-cream-50 p-3.5"
              >
                <span className="font-semibold text-cocoa-900">{a.branchName}</span>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={a.isAvailable}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx] = { ...a, isAvailable: e.target.checked };
                        setAvailability(next);
                      }}
                      className="h-5 w-5 accent-sage-500"
                    />
                    Available
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={a.madeToOrder}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx] = { ...a, madeToOrder: e.target.checked };
                        setAvailability(next);
                      }}
                      className="h-5 w-5 accent-sage-500"
                    />
                    Made to order (unlimited)
                  </label>
                  {!a.madeToOrder && (
                    <input
                      type="number"
                      min={0}
                      value={a.stock}
                      onChange={(e) => {
                        const next = [...availability];
                        next[idx] = { ...a, stock: e.target.value };
                        setAvailability(next);
                      }}
                      aria-label={`Stock for ${a.branchName}`}
                      className="h-10 w-24 rounded-control border border-line bg-white px-2.5 text-sm"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </form>
    </>
  );
}
