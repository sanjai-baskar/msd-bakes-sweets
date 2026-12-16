import { useQuery } from '@tanstack/react-query';
import { MapPin, Menu, ShoppingBag, User } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { fetchBranches, fetchPublicConfig } from '../../api/products';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useUiStore } from '../../store/uiStore';
import { Container } from './Container';

export function Header() {
  const user = useAuthStore((s) => s.user);
  const items = useCartStore((s) => s.items);
  const branchId = useCartStore((s) => s.branchId);
  const setBranchId = useCartStore((s) => s.setBranchId);
  const setCartDrawerOpen = useCartStore((s) => s.items) && useUiStore((s) => s.setCartDrawerOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);

  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: fetchPublicConfig,
    staleTime: 5 * 60 * 1000
  });

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches,
    staleTime: 5 * 60 * 1000
  });

  useEffect(() => {
    if (!branchId && branches && branches.length > 0) {
      setBranchId(branches[0]._id);
    }
  }, [branchId, branches, setBranchId]);

  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0);
  const brandName = config?.brandName || 'MSD Bakes and Sweets';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2 py-1.5 text-sm font-medium rounded-control transition-colors ${
      isActive ? 'text-terracotta-600 bg-cream-100' : 'text-cocoa-900 hover:text-terracotta-500'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-cream-50/95 backdrop-blur-sm">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-cocoa-900 focus:px-4 focus:py-2 focus:text-cream-50"
      >
        Skip to main content
      </a>

      <Container className="flex min-h-[72px] items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-12 w-12 items-center justify-center rounded-control text-cocoa-900 hover:bg-cream-100 md:hidden"
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link to="/" className="font-display text-2xl font-bold tracking-tight text-cocoa-900">
            {brandName}
          </Link>
        </div>

        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          <NavLink to="/shop" className={navLinkClass}>
            Shop
          </NavLink>
          <NavLink to="/branches" className={navLinkClass}>
            Branches
          </NavLink>
          <NavLink to="/order" className={navLinkClass}>
            Track Order
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            Our Story
          </NavLink>
          <NavLink
            to={user && user.role !== 'customer' ? '/admin' : '/admin/login'}
            className={navLinkClass}
          >
            Admin
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {branches && branches.length > 0 && (
            <div className="hidden items-center gap-1.5 rounded-full border border-line bg-cream-100 px-3 py-1.5 sm:flex">
              <MapPin className="h-4 w-4 text-terracotta-500 shrink-0" aria-hidden="true" />
              <label htmlFor="header-branch-select" className="sr-only">
                Select bakery branch
              </label>
              <select
                id="header-branch-select"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="bg-transparent text-xs font-medium text-cocoa-900 focus:outline-none"
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Link
            to={
              user
                ? user.role === 'customer'
                  ? '/account/profile'
                  : '/admin'
                : '/account/login'
            }
            aria-label={user ? 'Your account' : 'Sign in'}
            className="flex h-12 items-center gap-1.5 rounded-control px-3 text-sm font-medium text-cocoa-900 hover:bg-cream-100"
          >
            <User className="h-5 w-5" aria-hidden="true" />
            <span className="hidden lg:inline">
              {user ? (user.role === 'customer' ? 'Account' : 'Admin') : 'Sign in'}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label={`Open cart, ${totalItems} item${totalItems === 1 ? '' : 's'}`}
            className="relative flex h-12 items-center gap-2 rounded-control bg-terracotta-500 px-3.5 text-sm font-medium text-cream-50 hover:bg-terracotta-600 shadow-warm"
          >
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            <span className="tabular-nums font-semibold">{totalItems}</span>
          </button>
        </div>
      </Container>
    </header>
  );
}
