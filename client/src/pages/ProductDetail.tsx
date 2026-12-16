import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Leaf, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { resolveMediaUrl } from '../api/client';
import { CategoryDto, fetchBranches, fetchPriceQuote, fetchProductBySlug } from '../api/products';
import { Container } from '../components/layout/Container';
import { EgglessToggle } from '../components/product/EgglessToggle';
import { PriceBreakdown } from '../components/product/PriceBreakdown';
import { VariantPicker } from '../components/product/VariantPicker';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { formatPaise } from '../lib/money';
import { computeLineEgglessSurcharge } from '../lib/pricing';
import { useCartStore } from '../store/cartStore';
import { useUiStore } from '../store/uiStore';

export function ProductDetail() {
  const { slug } = useParams<{ slug: string }>();
  const branchId = useCartStore((s) => s.branchId);
  const addItem = useCartStore((s) => s.addItem);
  const addToast = useUiStore((s) => s.addToast);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);

  const { data: product, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProductBySlug(slug || ''),
    enabled: Boolean(slug)
  });

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [eggless, setEggless] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [messageOnCake, setMessageOnCake] = useState('');
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  useEffect(() => {
    if (product && product.variants.length > 0) {
      setSelectedVariantId(product.variants[0]._id);
      setEggless(false);
      setQuantity(1);
      setMessageOnCake('');
      setActiveImgIdx(0);
    }
  }, [product]);

  const selectedVariant =
    product?.variants.find((v) => v._id === selectedVariantId) || product?.variants[0];

  const { data: serverQuote } = useQuery({
    queryKey: ['price-quote', selectedVariant?._id, quantity, eggless],
    queryFn: () =>
      fetchPriceQuote({
        variantId: selectedVariant!._id,
        quantity,
        eggless
      }),
    enabled: Boolean(selectedVariant?._id)
  });

  if (isLoading) {
    return (
      <Container className="py-10">
        <div className="grid gap-8 md:grid-cols-2">
          <Skeleton className="aspect-[4/5] w-full" />
          <div className="space-y-4">
            <Skeleton className="h-10 w-3/4" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        </div>
      </Container>
    );
  }

  if (error || !product) {
    return (
      <Container className="py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-cocoa-900">Product not found</h1>
        <p className="mt-2 text-cocoa-700">This item may no longer be on the menu.</p>
        <Link to="/shop" className="mt-6 inline-block">
          <Button>Back to shop</Button>
        </Link>
      </Container>
    );
  }

  const category = product.categoryId as CategoryDto;
  const isCake = category?.type === 'cake';

  const branchAvail = branchId
    ? product.availability.find((a) => a.branchId === branchId)
    : product.availability[0];
  const isAvailableAtBranch = branchAvail
    ? branchAvail.isAvailable && (branchAvail.stock === null || branchAvail.stock > 0)
    : true;
  const activeBranchName =
    branches?.find((b) => b._id === branchId)?.name || 'selected branch';

  const localEgglessSurcharge = selectedVariant
    ? computeLineEgglessSurcharge({
        hasEggless: product.hasEggless,
        eggless,
        weightKg: selectedVariant.weightKg,
        egglessSurchargePerKg: product.egglessSurchargePerKg,
        egglessFlat: product.egglessFlat,
        defaultEgglessPerKg: product.defaultEgglessSurchargePerKg
      })
    : 0;

  const unitPrice = serverQuote?.unitPrice ?? selectedVariant?.price ?? product.basePrice;
  const egglessSurcharge = serverQuote?.egglessSurcharge ?? localEgglessSurcharge;
  const gstPercent = product.gstPercent ?? 5;
  const subtotal = serverQuote?.subtotal ?? (unitPrice + egglessSurcharge) * quantity;
  const gst =
    serverQuote?.gst ??
    (product.gstApplicable ? Math.round((subtotal * gstPercent) / 100) : 0);
  const total = serverQuote?.total ?? subtotal + gst;

  const handleAddToCart = () => {
    if (!selectedVariant || !isAvailableAtBranch) return;
    addItem({
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: resolveMediaUrl(product.images[0]?.url) || '/images/cat-cakes.svg',
      variantId: selectedVariant._id,
      variantLabel: selectedVariant.label,
      weightKg: selectedVariant.weightKg,
      unitPrice,
      eggless,
      egglessSurcharge,
      quantity,
      messageOnCake: isCake && messageOnCake.trim() ? messageOnCake.trim() : undefined
    });
    addToast('success', `Added ${product.name} to your basket`);
    setCartDrawerOpen(true);
  };

  return (
    <>
      <Helmet>
        <title>{product.name} · MSD Bakes and Sweets</title>
      </Helmet>

      <Container className="py-8 pb-28 sm:pb-12">
        <Link
          to="/shop"
          className="mb-6 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-cocoa-900 hover:text-terracotta-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to menu
        </Link>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-3">
            <div className="aspect-[4/5] overflow-hidden rounded-card border border-line bg-cream-100 shadow-warm">
              <img
                src={
                  resolveMediaUrl(product.images[activeImgIdx]?.url) || '/images/cat-cakes.svg'
                }
                alt={product.images[activeImgIdx]?.alt || product.name}
                width={600}
                height={750}
                className="h-full w-full object-cover"
              />
            </div>
            {product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {product.images.map((img, i) => (
                  <button
                    key={img.url + i}
                    type="button"
                    onClick={() => setActiveImgIdx(i)}
                    className={`h-20 w-16 shrink-0 overflow-hidden rounded-control border-2 ${
                      i === activeImgIdx ? 'border-terracotta-500' : 'border-line'
                    }`}
                  >
                    <img
                      src={resolveMediaUrl(img.url)}
                      alt={img.alt}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap gap-2">
              {category?.name && <Badge variant="cream">{category.name}</Badge>}
              {product.hasEggless && (
                <Badge variant="sage" icon={<Leaf className="h-3.5 w-3.5" />}>
                  Eggless available
                </Badge>
              )}
              {product.tags.includes('bestseller') && (
                <Badge variant="honey" icon={<Star className="h-3.5 w-3.5" />}>
                  Bestseller
                </Badge>
              )}
            </div>

            <div>
              <h1 className="font-display text-3xl font-bold text-cocoa-900 sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-2 text-base text-cocoa-700">{product.description}</p>
            </div>

            {selectedVariant && (
              <VariantPicker
                variants={product.variants}
                selectedId={selectedVariant._id}
                onSelect={(v) => setSelectedVariantId(v._id)}
              />
            )}

            {product.hasEggless && selectedVariant && (
              <EgglessToggle
                checked={eggless}
                onChange={setEggless}
                surchargePerKg={
                  product.egglessSurchargePerKg ?? product.defaultEgglessSurchargePerKg ?? 10000
                }
                flatSurcharge={product.egglessFlat}
                hasWeight={selectedVariant.weightKg !== null && selectedVariant.weightKg !== undefined}
              />
            )}

            {isCake && (
              <Input
                label="Message on cake (optional)"
                value={messageOnCake}
                onChange={(e) => setMessageOnCake(e.target.value)}
                maxLength={80}
                placeholder="e.g., Happy Birthday Amma"
              />
            )}

            <div>
              <span className="mb-1.5 block text-sm font-medium text-cocoa-900">Quantity</span>
              <div className="inline-flex items-center rounded-control border border-line bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-12 w-12 items-center justify-center text-cocoa-900 hover:bg-cream-100"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="tabular-nums min-w-[3rem] text-center text-base font-bold text-cocoa-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-12 w-12 items-center justify-center text-cocoa-900 hover:bg-cream-100"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <PriceBreakdown
              unitPrice={unitPrice}
              egglessSurcharge={egglessSurcharge}
              quantity={quantity}
              gst={gst}
              gstPercent={gstPercent}
              total={total}
            />

            {!isAvailableAtBranch && (
              <p role="alert" className="rounded-control bg-berry-600/10 p-3 text-sm font-medium text-berry-600">
                Currently unavailable at {activeBranchName}. Switch your branch at the top to check
                other kitchens.
              </p>
            )}

            <div className="hidden sm:block">
              <Button
                size="lg"
                className="w-full"
                disabled={!isAvailableAtBranch}
                onClick={handleAddToCart}
              >
                <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                Add to basket · {formatPaise(total)}
              </Button>
            </div>

            {(product.ingredients || product.allergens) && (
              <div className="space-y-3 border-t border-line pt-5 text-sm">
                {product.ingredients && (
                  <div>
                    <h2 className="font-display text-base font-bold text-cocoa-900">Ingredients</h2>
                    <p className="mt-1 text-cocoa-700">{product.ingredients}</p>
                  </div>
                )}
                {product.allergens && (
                  <div>
                    <h2 className="font-display text-base font-bold text-cocoa-900">Allergens</h2>
                    <p className="mt-1 text-cocoa-700">{product.allergens}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </Container>

      {/* Sticky mobile bottom add bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream-50 p-3 shadow-warmLg sm:hidden">
        <Button
          size="lg"
          className="w-full"
          disabled={!isAvailableAtBranch}
          onClick={handleAddToCart}
        >
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          Add to basket · {formatPaise(total)}
        </Button>
      </div>
    </>
  );
}
