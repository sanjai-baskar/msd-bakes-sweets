import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import { CartDrawer } from '../components/cart/CartDrawer';
import { Container } from '../components/layout/Container';
import { Footer } from '../components/layout/Footer';
import { Header } from '../components/layout/Header';
import { MobileNav } from '../components/layout/MobileNav';
import { Skeleton } from '../components/ui/Skeleton';
import { RequireRole } from '../pages/admin/RequireRole';

const Home = lazy(() => import('../pages/Home').then((m) => ({ default: m.Home })));
const Shop = lazy(() => import('../pages/Shop').then((m) => ({ default: m.Shop })));
const ProductDetail = lazy(() =>
  import('../pages/ProductDetail').then((m) => ({ default: m.ProductDetail }))
);
const Cart = lazy(() => import('../pages/Cart').then((m) => ({ default: m.Cart })));
const Checkout = lazy(() => import('../pages/Checkout').then((m) => ({ default: m.Checkout })));
const UpiPayment = lazy(() =>
  import('../pages/UpiPayment').then((m) => ({ default: m.UpiPayment }))
);
const OrderTracking = lazy(() =>
  import('../pages/OrderTracking').then((m) => ({ default: m.OrderTracking }))
);
const Login = lazy(() => import('../pages/Login').then((m) => ({ default: m.Login })));
const Orders = lazy(() => import('../pages/Orders').then((m) => ({ default: m.Orders })));
const Profile = lazy(() => import('../pages/Profile').then((m) => ({ default: m.Profile })));
const Branches = lazy(() => import('../pages/Branches').then((m) => ({ default: m.Branches })));
const StaticPage = lazy(() =>
  import('../pages/Static').then((m) => ({ default: m.StaticPage }))
);

const AdminLogin = lazy(() =>
  import('../pages/admin/Login').then((m) => ({ default: m.AdminLogin }))
);
const AdminLayout = lazy(() =>
  import('../pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const Dashboard = lazy(() =>
  import('../pages/admin/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const VerificationQueue = lazy(() =>
  import('../pages/admin/payments/VerificationQueue').then((m) => ({
    default: m.VerificationQueue
  }))
);
const ProofReview = lazy(() =>
  import('../pages/admin/payments/ProofReview').then((m) => ({ default: m.ProofReview }))
);
const OrderBoard = lazy(() =>
  import('../pages/admin/orders/OrderBoard').then((m) => ({ default: m.OrderBoard }))
);
const OrderDetail = lazy(() =>
  import('../pages/admin/orders/OrderDetail').then((m) => ({ default: m.OrderDetail }))
);
const ProductList = lazy(() =>
  import('../pages/admin/products/ProductList').then((m) => ({ default: m.ProductList }))
);
const ProductEditor = lazy(() =>
  import('../pages/admin/products/ProductEditor').then((m) => ({ default: m.ProductEditor }))
);
const StockManager = lazy(() =>
  import('../pages/admin/StockManager').then((m) => ({ default: m.StockManager }))
);
const CategoryManager = lazy(() =>
  import('../pages/admin/CategoryManager').then((m) => ({ default: m.CategoryManager }))
);
const BranchManager = lazy(() =>
  import('../pages/admin/BranchManager').then((m) => ({ default: m.BranchManager }))
);
const StaffManager = lazy(() =>
  import('../pages/admin/StaffManager').then((m) => ({ default: m.StaffManager }))
);
const Settings = lazy(() =>
  import('../pages/admin/Settings').then((m) => ({ default: m.Settings }))
);

function PageFallback() {
  return (
    <Container className="py-10 space-y-4">
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-64 w-full" />
    </Container>
  );
}

function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <MobileNav />
      <CartDrawer />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/shop/:categorySlug" element={<Shop />} />
            <Route path="/product/:slug" element={<ProductDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/checkout/upi/:orderId" element={<UpiPayment />} />
            <Route path="/order" element={<OrderTracking />} />
            <Route path="/order/:orderNumber" element={<OrderTracking />} />
            <Route path="/account/login" element={<Login />} />
            <Route path="/account/orders" element={<Orders />} />
            <Route path="/account/profile" element={<Profile />} />
            <Route path="/branches" element={<Branches />} />
            <Route path="/about" element={<StaticPage type="about" />} />
            <Route path="/contact" element={<StaticPage type="contact" />} />
            <Route path="/terms" element={<StaticPage type="terms" />} />
            <Route path="/privacy" element={<StaticPage type="privacy" />} />
          </Route>

          <Route path="/admin/login" element={<AdminLogin />} />

          <Route
            path="/admin"
            element={
              <RequireRole roles={['admin', 'staff']}>
                <AdminLayout />
              </RequireRole>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="payments" element={<VerificationQueue />} />
            <Route path="payments/:proofId" element={<ProofReview />} />
            <Route path="orders" element={<OrderBoard />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="stock" element={<StockManager />} />

            <Route
              path="products"
              element={
                <RequireRole roles={['admin']}>
                  <ProductList />
                </RequireRole>
              }
            />
            <Route
              path="products/:id"
              element={
                <RequireRole roles={['admin']}>
                  <ProductEditor />
                </RequireRole>
              }
            />
            <Route
              path="categories"
              element={
                <RequireRole roles={['admin']}>
                  <CategoryManager />
                </RequireRole>
              }
            />
            <Route
              path="branches"
              element={
                <RequireRole roles={['admin']}>
                  <BranchManager />
                </RequireRole>
              }
            />
            <Route
              path="staff"
              element={
                <RequireRole roles={['admin']}>
                  <StaffManager />
                </RequireRole>
              }
            />
            <Route
              path="settings"
              element={
                <RequireRole roles={['admin']}>
                  <Settings />
                </RequireRole>
              }
            />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
