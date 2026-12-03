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
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const TrackOrderPage = lazy(() => import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));
const PolicyPage = lazy(() => import('./pages/PolicyPage').then((m) => ({ default: m.PolicyPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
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

function RouteSeoManager() {
  const location = useLocation();
  useEffect(() => {
    const baseUrl = window.location.origin || 'https://sovereign-saddle.vercel.app';
    const pathname = location.pathname || '/';
    const canonicalUrl = `${baseUrl}${pathname === '/' ? '/' : pathname}`;

    let title = 'Sovereign Saddle | متجر أدوات ومستلزمات الفروسية والخيل في صنعاء واليمن';
    let desc =
      'متجر Sovereign Saddle لأفخم أدوات الفروسية، سروج الخيل، الخوذ المعتمدة، ملابس الفرسان، واللجام في صنعاء. توصيل لجميع أحياء صنعاء ومحافظات اليمن.';

    if (pathname.startsWith('/shop')) {
      title = 'المتجر الكامل | Sovereign Saddle — مستلزمات الفروسية في صنعاء واليمن';
      desc = 'تصفح جميع منتجات ومعدات الفروسية والخيل المتوفرة في Sovereign Saddle مع خيارات الحجز والدفع بعدة عملات.';
    } else if (pathname.startsWith('/category/')) {
      const slugPart = decodeURIComponent(pathname.replace('/category/', '').split('/')[0] || '');
      const catLabels: Record<string, { title: string; desc: string }> = {
        'horse-gear': {
          title: 'سروج ومعدات الخيل | Sovereign Saddle — صنعاء واليمن',
          desc: 'سروج جلد طبيعي، لجم مبطنة، وإكسسوارات الخيل الفاخرة لدى Sovereign Saddle في صنعاء.',
        },
        'helmets-protection': {
          title: 'الخوذ ومعدات حماية الفارس | Sovereign Saddle — صنعاء واليمن',
          desc: 'خوذ فروسية معتمدة وسترات حماية عالية الجودة للفرسان في صنعاء وجميع محافظات اليمن.',
        },
        'equestrian-apparel': {
          title: 'ملابس الفروسية والفرسان | Sovereign Saddle — صنعاء واليمن',
          desc: 'جاكيتات عروض فروسية، بناطيل ركوب، وتجهيزات متقنة للفرسان في صنعاء.',
        },
        'boots-belts': {
          title: 'أحذية وأحزمة الفروسية | Sovereign Saddle — صنعاء واليمن',
          desc: 'أحذية فروسية جلدية وأحزمة متقنة بتصاميم كلاسيكية وعملية للفرسان.',
        },
        'horse-care': {
          title: 'العناية بالخيل | Sovereign Saddle — صنعاء واليمن',
          desc: 'مستلزمات العناية بالخيل وتنظيف وتلميع المعدات لدى Sovereign Saddle.',
        },
        'special-packages': {
          title: 'الباكجات والعروض الخاصة | Sovereign Saddle — صنعاء واليمن',
          desc: 'باكجات متكاملة للفرسان والخيل بمقاسات مخصصة وعروض مميزة.',
        },
      };
      if (catLabels[slugPart]) {
        title = catLabels[slugPart].title;
        desc = catLabels[slugPart].desc;
      } else if (slugPart) {
        title = `${slugPart} | Sovereign Saddle`;
      }
    } else if (pathname.startsWith('/product/')) {
      title = 'تفاصيل المنتج | Sovereign Saddle — مستلزمات الفروسية';
      desc = 'تعرف على مواصفات القطعة، الألوان، المقاسات، وخيارات الحجز والتوصيل من Sovereign Saddle.';
    } else if (pathname.startsWith('/custom-order')) {
      title = 'الطلب الخاص والاستيراد العالمي | Sovereign Saddle';
      desc = 'اطلب أي قطعة أو معدة فروسية من المتاجر العالمية مباشرة عبر خدمة الطلب الخاص من Sovereign Saddle.';
    } else if (pathname.startsWith('/track')) {
      title = 'تتبع حالة الطلب | Sovereign Saddle';
      desc = 'تابع حالة طلبك أو طلبك الخاص لحظياً برقم الطلب ورقم الجوال في Sovereign Saddle.';
    } else if (pathname.startsWith('/profile')) {
      title = 'الملف الشخصي وحسابي | Sovereign Saddle';
      desc = 'إدارة بيانات حسابك الشخصي، رقم التواصل، وموقع التوصيل في Sovereign Saddle.';
    } else if (pathname.startsWith('/policy')) {
      title = 'السياسات وشروط الحجز والاستيراد | Sovereign Saddle';
      desc = 'اطلع على شروط الحجز، نظام العربون 50%، التوصيل، وسياسة الاستيراد لدى Sovereign Saddle.';
    }

    document.title = title;

    const setMeta = (selector: string, attr: 'name' | 'property', key: string, val: string) => {
      let el = document.querySelector(selector) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', val);
    };

    setMeta('meta[name="description"]', 'name', 'description', desc);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', desc);
    setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);
  }, [location.pathname]);

  return null;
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
      {!isAdmin && <RouteSeoManager />}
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
                <Route path="/wishlist" element={<SavedPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/track" element={<TrackOrderPage />} />
                <Route path="/policy" element={<PolicyPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/admin/*" element={<AdminPage />} />
                <Route path="*" element={<NotFoundPage />} />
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
