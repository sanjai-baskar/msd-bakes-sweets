import { useQuery } from '@tanstack/react-query';
import {
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Settings as SettingsIcon,
  Store,
  Users
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { fetchAdminDashboard } from '../../api/admin';
import { logout } from '../../api/auth';
import { fetchBranches } from '../../api/products';
import { useAuthStore } from '../../store/authStore';
import { useCartStore } from '../../store/cartStore';

export function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const adminBranchFilter = useCartStore((s) => s.branchId);
  const setAdminBranchFilter = useCartStore((s) => s.setBranchId);

  const isAdmin = user?.role === 'admin';
  const effectiveBranch = isAdmin ? adminBranchFilter : user?.branchId || '';

  const { data: branches } = useQuery({
    queryKey: ['branches'],
    queryFn: fetchBranches
  });

  const { data: dash } = useQuery({
    queryKey: ['admin-dashboard', effectiveBranch],
    queryFn: () => fetchAdminDashboard(isAdmin ? adminBranchFilter || undefined : undefined),
    refetchInterval: 20000
  });

  const navItems = [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    {
      to: '/admin/payments',
      label: 'UPI Queue',
      icon: CreditCard,
      badge: dash?.pendingVerifications || 0
    },
    { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
    ...(isAdmin
      ? [
          { to: '/admin/products', label: 'Products', icon: Package },
          { to: '/admin/categories', label: 'Categories', icon: FolderTree },
          { to: '/admin/branches', label: 'Branches', icon: Building2 },
          { to: '/admin/staff', label: 'Staff', icon: Users },
          { to: '/admin/settings', label: 'Settings', icon: SettingsIcon }
        ]
      : [{ to: '/admin/stock', label: 'Branch Stock', icon: Boxes }])
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <div className="min-h-screen bg-cream-50 flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-line md:bg-cream-100/70">
        <div className="border-b border-line px-5 py-4">
          <Link to="/admin" className="font-display text-xl font-bold text-cocoa-900">
            Crumb &amp; Co. Admin
          </Link>
          <p className="mt-0.5 text-xs text-cocoa-700 capitalize">
            {user?.name} · {user?.role}
          </p>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-[44px] items-center justify-between rounded-control px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-terracotta-500 text-cream-50'
                      : 'text-cocoa-900 hover:bg-cream-100'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="tabular-nums rounded-full bg-honey-400 px-2 py-0.5 text-xs font-bold text-cocoa-900">
                    {item.badge}
                  </span>
                ) : null}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-line p-3 space-y-1">
          <Link
            to="/"
            className="flex min-h-[44px] items-center gap-2.5 rounded-control px-3 text-sm font-medium text-cocoa-900 hover:bg-cream-100"
          >
            <Store className="h-4 w-4" />
            Storefront
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-sm font-medium text-berry-600 hover:bg-berry-600/10"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col pb-20 md:pb-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream-50 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="font-display text-lg font-bold text-cocoa-900 md:hidden">
              Crumb &amp; Co.
            </span>
            {isAdmin && branches && (
              <div className="flex items-center gap-2">
                <label htmlFor="admin-branch-filter" className="text-xs font-medium text-cocoa-700">
                  Branch:
                </label>
                <select
                  id="admin-branch-filter"
                  value={adminBranchFilter}
                  onChange={(e) => setAdminBranchFilter(e.target.value)}
                  className="min-h-[40px] rounded-control border border-line bg-white px-2.5 text-sm text-cocoa-900"
                >
                  <option value="">All branches</option>
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[40px] items-center gap-1.5 rounded-control px-2.5 text-sm font-medium text-berry-600 md:hidden"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-cream-50 md:hidden"
      >
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center py-2 text-xs font-medium ${
                  isActive ? 'text-terracotta-600' : 'text-cocoa-700'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span className="mt-0.5 truncate max-w-[72px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
