import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AuthModal } from './components/AuthModal';
import { LoadingScreen, SignatureBars } from './components/BrandElements';
import { HomePage } from './pages/HomePage';

// Route-based Code Splitting (Lazy Loaded Pages + Admin Dashboard)
const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const CategoryPage = lazy(() => import('./pages/CategoryPage').then((m) => ({ default: m.CategoryPage })));
const CustomOrderPage = lazy(() => import('./pages/CustomOrderPage').then((m) => ({ default: m.CustomOrderPage })));
const ProductPage = lazy(() => import('./pages/ProductPage').then((m) => ({ default: m.ProductPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const SavedPage = lazy(() => import('./pages/SavedPage').then((m) => ({ default: m.SavedPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));
const PolicyPage = lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
      <SignatureBars height={18} className="text-[#111111] dark:text-[#F2ECE4]" />
      <div className="w-24 h-[1px] bg-[#E6E1D8] dark:bg-[#2E261F] overflow-hidden">
        <div className="h-full w-1/2 bg-[#7C4728] dark:bg-[#C59B6D] animate-pulse" />
      </div>
    </div>
  );
}

function AppShell() {
  const { loading, settings } = useStore();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (link && settings.logo_url) {
      link.href = settings.logo_url;
    }
  }, [settings.logo_url]);

  if (loading && !isAdmin) return <LoadingScreen />;

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#12100E] text-[#111111] dark:text-[#F2ECE4] max-md:max-w-full max-md:overflow-x-hidden">
      <ScrollToTop />
      {!isAdmin && <Header />}

      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              <Routes location={location}>
                <Route path="/" element={<HomePage />} />
                <Route path="/shop" element={<ShopPage />} />
                <Route path="/products" element={<ShopPage />} />
                <Route path="/category/:slug" element={<CategoryPage />} />
                <Route path="/custom-order" element={<CustomOrderPage />} />
                <Route path="/product/:slug" element={<ProductPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/saved" element={<SavedPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/track" element={<TrackOrderPage />} />
                <Route path="/policy" element={<PolicyPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/*" element={<AdminPage />} />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>

      {!isAdmin && <Footer />}
      <CartDrawer />
      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </StoreProvider>
  );
}
