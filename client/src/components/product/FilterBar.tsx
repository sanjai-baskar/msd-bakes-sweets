import { Leaf, Search } from 'lucide-react';
import { CategoryDto } from '../../api/products';

export function FilterBar({
  categories,
  activeCategory,
  onCategoryChange,
  egglessOnly,
  onEgglessChange,
  sort,
  onSortChange,
  maxPriceRs,
  onMaxPriceChange,
  search,
  onSearchChange
}: {
  categories: CategoryDto[];
  activeCategory: string;
  onCategoryChange: (slug: string) => void;
  egglessOnly: boolean;
  onEgglessChange: (val: boolean) => void;
  sort: string;
  onSortChange: (val: string) => void;
  maxPriceRs: string;
  onMaxPriceChange: (val: string) => void;
  search: string;
  onSearchChange: (val: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-card border border-line bg-cream-100/60 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onCategoryChange('')}
          className={`min-h-[42px] rounded-full px-4 text-sm font-medium transition-colors ${
            activeCategory === ''
              ? 'bg-cocoa-900 text-cream-50'
              : 'border border-line bg-white text-cocoa-900 hover:bg-cream-100'
          }`}
        >
          All items
        </button>
        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            onClick={() => onCategoryChange(cat.slug)}
            className={`min-h-[42px] rounded-full px-4 text-sm font-medium transition-colors ${
              activeCategory === cat.slug
                ? 'bg-cocoa-900 text-cream-50'
                : 'border border-line bg-white text-cocoa-900 hover:bg-cream-100'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <label htmlFor="shop-search" className="sr-only">
            Search bakery menu
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cocoa-700"
            aria-hidden="true"
          />
          <input
            id="shop-search"
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search cakes, puffs, brownies..."
            className="min-h-[48px] w-full rounded-control border border-line bg-white pl-10 pr-3 text-sm text-cocoa-900"
          />
        </div>

        <div>
          <label htmlFor="shop-price-filter" className="sr-only">
            Maximum price
          </label>
          <select
            id="shop-price-filter"
            value={maxPriceRs}
            onChange={(e) => onMaxPriceChange(e.target.value)}
            className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm text-cocoa-900"
          >
            <option value="">Any price</option>
            <option value="250">Under ₹250</option>
            <option value="500">Under ₹500</option>
            <option value="1000">Under ₹1,000</option>
          </select>
        </div>

        <div>
          <label htmlFor="shop-sort" className="sr-only">
            Sort products
          </label>
          <select
            id="shop-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value)}
            className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-sm text-cocoa-900"
          >
            <option value="popular">Popular first</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="new">Newest first</option>
          </select>
        </div>

        <label className="flex min-h-[48px] cursor-pointer items-center justify-between rounded-control border border-line bg-white px-3.5">
          <span className="flex items-center gap-2 text-sm font-medium text-cocoa-900">
            <Leaf className="h-4 w-4 text-sage-500" aria-hidden="true" />
            Eggless available
          </span>
          <input
            type="checkbox"
            checked={egglessOnly}
            onChange={(e) => onEgglessChange(e.target.checked)}
            className="h-5 w-5 accent-sage-500"
          />
        </label>
      </div>
    </div>
  );
}
