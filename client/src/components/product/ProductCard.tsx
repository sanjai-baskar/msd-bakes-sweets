import { Leaf, Plus, Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../../api/client';
import { ProductDto } from '../../api/products';
import { formatPaise } from '../../lib/money';
import { useCartStore } from '../../store/cartStore';
import { useUiStore } from '../../store/uiStore';
import { Badge } from '../ui/Badge';

export function ProductCard({ product }: { product: ProductDto }) {
  const addItem = useCartStore((s) => s.addItem);
  const addToast = useUiStore((s) => s.addToast);
  const setCartDrawerOpen = useUiStore((s) => s.setCartDrawerOpen);

  const image = resolveMediaUrl(product.images[0]?.url) || '/images/cat-cakes.svg';
  const imageAlt = product.images[0]?.alt || product.name;
  const defaultVariant = product.variants?.[0];
  const isAvailableAtBranch = product.branchAvailability
    ? product.branchAvailability.isAvailable
    : true;

  const handleQuickAdd = () => {
    if (!defaultVariant || !isAvailableAtBranch) return;
    addItem({
      productId: product._id,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: image,
      variantId: defaultVariant._id,
      variantLabel: defaultVariant.label,
      weightKg: defaultVariant.weightKg,
      unitPrice: defaultVariant.price,
      eggless: false,
      egglessSurcharge: 0,
      quantity: 1
    });
    addToast('success', `${product.name} (${defaultVariant.label}) added to cart`);
    setCartDrawerOpen(true);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-line bg-cream-50 shadow-warm transition-shadow duration-150 hover:shadow-warmLg">
      <Link
        to={`/product/${product.slug}`}
        className="relative block aspect-[4/5] overflow-hidden bg-cream-100"
      >
        <img
          src={image}
          alt={imageAlt}
          width={600}
          height={750}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {product.hasEggless && (
            <Badge variant="sage" icon={<Leaf className="h-3.5 w-3.5" />}>
              Eggless option
            </Badge>
          )}
          {product.tags.includes('bestseller') && (
            <Badge variant="honey" icon={<Star className="h-3.5 w-3.5" />}>
              Bestseller
            </Badge>
          )}
          {product.tags.includes('new') && (
            <Badge variant="cream" icon={<Sparkles className="h-3.5 w-3.5" />}>
              New
            </Badge>
          )}
        </div>
        {!isAvailableAtBranch && (
          <div className="absolute inset-x-0 bottom-0 bg-cocoa-900/80 px-3 py-2 text-center text-xs font-medium text-cream-50">
            Unavailable at selected branch
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <Link to={`/product/${product.slug}`} className="flex-1">
          <h3 className="font-display text-lg font-semibold leading-snug text-cocoa-900 group-hover:text-terracotta-600">
            {product.name}
          </h3>
        </Link>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div>
            <span className="text-xs text-cocoa-700">From </span>
            <span className="tabular-nums text-base font-bold text-cocoa-900">
              {formatPaise(product.basePrice)}
            </span>
          </div>

          {defaultVariant && (
            <button
              type="button"
              disabled={!isAvailableAtBranch}
              onClick={handleQuickAdd}
              aria-label={`Quick add ${product.name}`}
              className="flex min-h-[44px] items-center gap-1 rounded-control bg-terracotta-500 px-3 text-sm font-medium text-cream-50 hover:bg-terracotta-600 disabled:cursor-not-allowed disabled:bg-line disabled:text-cocoa-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
