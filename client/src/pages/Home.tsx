import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { fetchBranches, fetchCategories, fetchProducts, fetchPublicConfig } from '../api/products';
import { Container } from '../components/layout/Container';
import { ProductGrid } from '../components/product/ProductGrid';
import { Button } from '../components/ui/Button';
import { formatPaise } from '../lib/money';
import { useCartStore } from '../store/cartStore';

export function Home() {
  const branchId = useCartStore((s) => s.branchId);

  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: fetchPublicConfig
  });
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });
  const { data: featured, isLoading: loadingProducts } = useQuery({
    queryKey: ['products-featured', branchId],
    queryFn: () => fetchProducts({ sort: 'popular', limit: 8, branch: branchId || undefined })
  });
  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const brandName = config?.brandName || 'MSD Bakes and Sweets';

  return (
    <>
      <Helmet>
        <title>{brandName} — Fresh Cakes, Snacks &amp; Gift Hampers</title>
      </Helmet>

      {/* Hero */}
      <section className="border-b border-line bg-cream-100/70">
        <Container className="grid items-center gap-8 py-12 lg:grid-cols-2 lg:py-16">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-cream-50 px-3.5 py-1.5 text-xs font-medium text-cocoa-900">
              <Clock className="h-3.5 w-3.5 text-terracotta-500" aria-hidden="true" />
              Baked fresh every morning across 3 Karur branches
            </span>
            <h1 className="font-display text-[40px] font-bold leading-[46px] text-cocoa-900 sm:text-[56px] sm:leading-[62px]">
              Warm bakes made for your table.
            </h1>
            <p className="max-w-lg text-base text-cocoa-700 sm:text-lg">
              Celebration cakes, flaky butter croissants, hot puffs and festive hampers — order
              online for doorstep delivery or quick branch pickup.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/shop">
                <Button size="lg" fullWidthMobile>
                  Order now
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/branches">
                <Button variant="secondary" size="lg" fullWidthMobile>
                  See our 3 branches
                </Button>
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-card border border-line bg-cream-50 shadow-warm">
            <img
              src="/images/hero-bakery.svg"
              alt="Layered chocolate celebration cake with berries from our bakery"
              width={800}
              height={500}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </Container>
      </section>

      {/* Category Strip */}
      <section className="py-12">
        <Container>
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-cocoa-900 sm:text-3xl">
                Shop by category
              </h2>
              <p className="mt-1 text-sm text-cocoa-700">
                Choose from celebration cakes, daily oven snacks, or gift hampers.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
            {(categories || []).map((cat) => (
              <Link
                key={cat._id}
                to={`/shop/${cat.slug}`}
                className="group overflow-hidden rounded-card border border-line bg-cream-100/60 shadow-warm transition-shadow hover:shadow-warmLg"
              >
                <div className="aspect-[16/10] overflow-hidden bg-cream-100">
                  <img
                    src={cat.image || '/images/cat-cakes.svg'}
                    alt={cat.name}
                    width={600}
                    height={375}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-display text-xl font-bold text-cocoa-900 group-hover:text-terracotta-600">
                    {cat.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-sm text-cocoa-700">{cat.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* Featured Products */}
      <section className="py-8">
        <Container>
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-cocoa-900 sm:text-3xl">
                Baked favourites
              </h2>
              <p className="mt-1 text-sm text-cocoa-700">
                Handcrafted classics loved by families across Karur.
              </p>
            </div>
            <Link
              to="/shop"
              className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-terracotta-600 hover:underline"
            >
              View full menu
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <ProductGrid products={featured?.data || []} loading={loadingProducts} />
        </Container>
      </section>

      {/* Story Section */}
      <section className="my-12 border-y border-line bg-cream-100/80 py-12">
        <Container className="grid gap-8 md:grid-cols-3">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-cocoa-900">
              Honest ingredients, small batches.
            </h2>
            <p className="text-sm text-cocoa-700">
              We bake with cultured butter, real dairy cream and pure cocoa — never premixes or
              artificial shortening.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-1 h-6 w-6 shrink-0 text-sage-500" aria-hidden="true" />
            <div>
              <h3 className="font-display text-lg font-bold text-cocoa-900">
                Dedicated Eggless Kitchen Prep
              </h3>
              <p className="mt-1 text-sm text-cocoa-700">
                Every celebration cake can be ordered 100% eggless using separate tins and tools.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 h-6 w-6 shrink-0 text-terracotta-500" aria-hidden="true" />
            <div>
              <h3 className="font-display text-lg font-bold text-cocoa-900">
                Pay by UPI or Cash on Delivery
              </h3>
              <p className="mt-1 text-sm text-cocoa-700">
                Simple ordering with no account required. Upload a quick UPI screenshot or pay on
                delivery.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Branches Preview */}
      <section className="pb-8">
        <Container>
          <h2 className="font-display text-2xl font-bold text-cocoa-900 sm:text-3xl">
            Our 3 Karur branches
          </h2>
          <p className="mt-1 text-sm text-cocoa-700">
            Open daily 6:00 AM – 11:00 PM for pickup and local delivery.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {(branches || []).map((branch) => (
              <div
                key={branch._id}
                className="rounded-card border border-line bg-cream-50 p-5 shadow-warm"
              >
                <h3 className="font-display text-lg font-bold text-cocoa-900">{branch.name}</h3>
                <p className="mt-1 text-sm text-cocoa-700">
                  {branch.address.line1}, {branch.address.city} {branch.address.pincode}
                </p>
                <p className="mt-2 text-sm font-medium text-cocoa-900">{branch.phone}</p>
                <p className="mt-2 text-xs text-cocoa-700">
                  Delivery {formatPaise(branch.deliveryFee)} · Free above{' '}
                  {formatPaise(branch.freeDeliveryAbove)}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
