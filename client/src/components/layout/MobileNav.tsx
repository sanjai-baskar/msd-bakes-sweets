import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchBranches, fetchPublicConfig } from '../../api/products';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';
import { useUiStore } from '../../store/uiStore';
import { Drawer } from '../ui/Drawer';

export function MobileNav() {
  const open = useUiStore((s) => s.mobileNavOpen);
  const setOpen = useUiStore((s) => s.setMobileNavOpen);
  const branchId = useCartStore((s) => s.branchId);
  const setBranchId = useCartStore((s) => s.setBranchId);
  const user = useAuthStore((s) => s.user);
  const adminPath = user && user.role !== 'customer' ? '/admin' : '/admin/login';

  const { data: config } = useQuery({
    queryKey: ['public-config'],
    queryFn: fetchPublicConfig
  });

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const links = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Shop Menu' },
    { to: '/shop/cakes', label: 'Cakes' },
    { to: '/shop/snacks', label: 'Snacks' },
    { to: '/shop/hampers', label: 'Hampers' },
    { to: '/branches', label: 'Our Branches' },
    { to: '/order', label: 'Track Order' },
    { to: user && user.role === 'customer' ? '/account/orders' : '/account/login',
      label: user && user.role === 'customer' ? 'My Orders' : 'Sign In / Create Account' },
    ...(user && user.role === 'customer'
      ? [{ to: '/account/profile', label: 'My Account' }]
      : []),
    { to: '/about', label: 'Our Story' },
    { to: '/contact', label: 'Contact' },
    { to: adminPath, label: 'Admin' }
  ];

  return (
    <Drawer
      open={open}
      onClose={() => setOpen(false)}
      title={config?.brandName || 'MSD Bakes and Sweets'}
      side="left"
    >
      <div className="flex flex-col gap-5 p-5">
        {branches && branches.length > 0 && (
          <div>
            <label
              htmlFor="mobile-branch-select"
              className="mb-1.5 block text-sm font-medium text-cocoa-900"
            >
              Ordering from branch
            </label>
            <select
              id="mobile-branch-select"
              value={branchId}
              onChange={(e) => setBranchId(e.target.value)}
              className="min-h-[48px] w-full rounded-control border border-line bg-white px-3 text-base text-cocoa-900"
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
          {links.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setOpen(false)}
              className="flex min-h-[48px] items-center rounded-control px-3 text-base font-medium text-cocoa-900 hover:bg-cream-100"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </Drawer>
  );
}
