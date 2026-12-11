import { useQuery } from '@tanstack/react-query';
import { Cake } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate, useParams } from 'react-router-dom';
import { fetchCategories, fetchProducts } from '../api/products';
import { Container } from '../components/layout/Container';
import { FilterBar } from '../components/product/FilterBar';
import { ProductGrid } from '../components/product/ProductGrid';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useDebounce } from '../hooks/useDebounce';
import { useCartStore } from '../store/cartStore';

export function Shop() {
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const navigate = useNavigate();
  const branchId = useCartStore((s) => s.branchId);

  const [egglessOnly, setEgglessOnly] = useState(false);
  const [sort, setSort] = useState('popular');
  const [maxPriceRs, setMaxPriceRs] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 250);

  useEffect(() => {
    setPage(1);
  }, [categorySlug, egglessOnly, sort, maxPriceRs, debouncedSearch, branchId]);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      'products',
      categorySlug || '',
      egglessOnly,
      sort,
      maxPriceRs,
      debouncedSearch,
      branchId,
      page
    ],
    queryFn: () =>
      fetchProducts({
        category: categorySlug || undefined,
        eggless: egglessOnly || undefined,
        sort,
        maxPrice: maxPriceRs ? Number(maxPriceRs) * 100 : undefined,
        q: debouncedSearch || undefined,
        branch: branchId || undefined,
        page,
        limit: 12
      })
  });

  const activeCategoryObj = categories?.find((c) => c.slug === categorySlug);
  const products = data?.data || [];
  const meta = data?.meta;

  const handleCategoryChange = (slug: string) => {
    if (!slug) navigate('/shop');
    else navigate(`/shop/${slug}`);
  };

  return (
    <>
      <Helmet>
        <title>
          {activeCategoryObj ? `${activeCategoryObj.name} — Menu` : 'Bakery Menu'} · MSD Bakes and Sweets
        </title>
      </Helmet>

      <Container className="py-8 space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-cocoa-900 sm:text-4xl">
            {activeCategoryObj ? activeCategoryObj.name : 'Our Bakery Menu'}
          </h1>
          <p className="mt-1 text-sm text-cocoa-700 sm:text-base">
            {activeCategoryObj?.description ||
              'Fresh cakes, warm oven snacks, and gift boxes made to order.'}
          </p>
        </div>

        <FilterBar
          categories={categories || []}
          activeCategory={categorySlug || ''}
          onCategoryChange={handleCategoryChange}
          egglessOnly={egglessOnly}
          onEgglessChange={setEgglessOnly}
          sort={sort}
          onSortChange={setSort}
          maxPriceRs={maxPriceRs}
          onMaxPriceChange={setMaxPriceRs}
          search={search}
          onSearchChange={setSearch}
        />

        {!isLoading && products.length === 0 ? (
          <EmptyState
            icon={<Cake className="h-6 w-6" />}
            title="No bakes match those filters"
            description="Try clearing your search or choosing a different category."
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setEgglessOnly(false);
                  setMaxPriceRs('');
                  setSearch('');
                  navigate('/shop');
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <ProductGrid products={products} loading={isLoading} />
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <Button
              variant="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="tabular-nums text-sm text-cocoa-700">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              variant="secondary"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </Container>
    </>
  );
}
