import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  ShoppingBag,
  Bell,
  Heart,
  User,
  Sun,
  Moon,
  Home,
  LayoutGrid,
  Package,
  LogOut,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { BrandLogo, SignatureBars } from './BrandElements';

export function Header() {
  const {
    lang,
    toggleLang,
    theme,
    toggleTheme,
    currency,
    toggleCurrency,
    settings,
    categories,
    products,
    formatPrice,
    user,
    logout,
    openAuthModal,
    wishlist,
    notifications,
    unreadCount,
    markNotificationRead,
    cartCount,
    setIsCartOpen,
    t,
  } = useStore();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const notifRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setDrawerOpen(false);
    setNotifOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search, location.hash]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  }, [searchOpen]);

  const instantSearchResults = searchTerm.trim()
    ? products
        .filter((p) => {
          const q = searchTerm.trim().toLowerCase();
          return (
            p.name_ar.toLowerCase().includes(q) ||
            p.name_en.toLowerCase().includes(q) ||
            p.description_ar.toLowerCase().includes(q) ||
            p.description_en.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const showAnnouncement = settings.announcement_enabled !== 'false';
  const announcementText = lang === 'ar' ? settings.announcement_ar : settings.announcement_en;

  return (
    <>
      {/* Top Announcement Bar */}
      {showAnnouncement && announcementText && (
        <div className="bg-[#111111] dark:bg-[#1E1915] text-white dark:text-[#F2ECE4] border-b border-[#2E261F] px-4 py-2 text-center text-[11px] tracking-[0.08em]">
          <p className="max-w-7xl mx-auto truncate">{announcementText}</p>
        </div>
      )}

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#12100E]/95 backdrop-blur-md border-b border-[#E6E1D8] dark:border-[#2E261F]">
        {/* Mobile Header: Menu, Logo (Center), Instant Search + Heart + Bell + Bag */}
        <div className="flex md:hidden items-center justify-between px-3 h-16">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('القائمة', 'Menu')}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#111111] dark:text-[#F2ECE4]"
            >
              <Menu size={20} strokeWidth={1.25} />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('بحث', 'Search')}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#111111] dark:text-[#F2ECE4]"
            >
              <Search size={18} strokeWidth={1.25} />
            </button>
          </div>

          <Link to="/" className="flex items-center justify-center min-w-0">
            <BrandLogo compact />
          </Link>

          <div className="flex items-center gap-1">
            <Link
              to="/saved"
              aria-label={t('المفضلة', 'Saved')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-[#111111] dark:text-[#F2ECE4]"
            >
              <Heart size={18} strokeWidth={1.25} className={wishlist.length > 0 ? 'text-[#8B1E24] fill-[#8B1E24]' : ''} />
              {wishlist.length > 0 && (
                <span className="absolute top-0.5 end-0.5 min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center bg-[#7C4728] text-white text-[9px] font-medium">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  openAuthModal();
                } else {
                  setNotifOpen((p) => !p);
                }
              }}
              aria-label={t('الإشعارات', 'Notifications')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-[#111111] dark:text-[#F2ECE4]"
            >
              <Bell size={18} strokeWidth={1.25} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 end-1.5 h-2 w-2 rounded-full bg-[#8B1E24]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={t('السلة', 'Bag')}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl text-[#111111] dark:text-[#F2ECE4]"
            >
              <ShoppingBag size={18} strokeWidth={1.25} />
              {cartCount > 0 && (
                <span className="absolute top-0.5 end-0.5 min-w-[15px] h-[15px] px-1 rounded-full flex items-center justify-center bg-[#7C4728] text-white text-[9px] font-medium">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Desktop Header: True Multi-Page Navigation */}
        <div className="hidden md:flex items-center justify-between gap-3 max-w-7xl mx-auto px-6 lg:px-8 h-20">
          <Link to="/" className="shrink-0">
            <BrandLogo />
          </Link>

          <nav className="flex items-center gap-3 lg:gap-4 text-[12px] tracking-[0.05em] uppercase font-medium text-[#111111] dark:text-[#F2ECE4] min-w-0">
            <Link
              to="/shop"
              className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                location.pathname === '/shop' || location.pathname === '/products'
                  ? 'text-[#7C4728] dark:text-[#C59B6D]'
                  : ''
              }`}
            >
              {t('المنتجات', 'Shop')}
            </Link>
            {categories.slice(0, 4).map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                  location.pathname === `/category/${cat.slug}`
                    ? 'text-[#7C4728] dark:text-[#C59B6D]'
                    : ''
                }`}
              >
                {lang === 'ar' ? cat.name_ar : cat.name_en}
              </Link>
            ))}
            <Link
              to="/custom-order"
              className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                location.pathname === '/custom-order' ? 'text-[#7C4728] dark:text-[#C59B6D]' : ''
              }`}
            >
              {t('طلب خاص', 'Custom Order')}
            </Link>
            <Link
              to="/track"
              className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                location.pathname === '/track' ? 'text-[#7C4728] dark:text-[#C59B6D]' : ''
              }`}
            >
              {t('تتبع الطلب', 'Track')}
            </Link>
            {user && (
              <Link
                to="/orders"
                className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                  location.pathname === '/orders' ? 'text-[#7C4728] dark:text-[#C59B6D]' : ''
                }`}
              >
                {t('طلباتي', 'My Orders')}
              </Link>
            )}
            <Link
              to="/policy"
              className={`hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors whitespace-nowrap ${
                location.pathname === '/policy' ? 'text-[#7C4728] dark:text-[#C59B6D]' : ''
              }`}
            >
              {t('السياسات', 'Policy')}
            </Link>
          </nav>

          {/* Desktop Utility Controls with Safe Edge Spacing */}
          <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={t('بحث فوري', 'Instant Search')}
              className="p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
            >
              <Search size={18} strokeWidth={1.25} />
            </button>

            <button
              type="button"
              onClick={toggleCurrency}
              className="px-2 py-1 border border-[#E6E1D8] dark:border-[#2E261F] text-[11px] font-medium tracking-wider hover:border-[#7C4728] transition-colors"
            >
              {currency}
            </button>

            <button
              type="button"
              onClick={toggleLang}
              className="px-2 py-1 border border-[#E6E1D8] dark:border-[#2E261F] text-[11px] font-medium tracking-wider hover:border-[#7C4728] transition-colors"
            >
              {lang === 'ar' ? 'EN' : 'عربي'}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('تبديل المظهر', 'Toggle theme')}
              className="p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
            >
              {theme === 'light' ? <Moon size={17} strokeWidth={1.25} /> : <Sun size={17} strokeWidth={1.25} />}
            </button>

            <Link
              to="/saved"
              aria-label={t('المحفوظات', 'Saved')}
              className="relative p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
            >
              <Heart size={18} strokeWidth={1.25} className={wishlist.length > 0 ? 'fill-[#8B1E24] text-[#8B1E24]' : ''} />
              {wishlist.length > 0 && (
                <span className="absolute -top-0.5 -end-0.5 h-3.5 min-w-[14px] px-1 flex items-center justify-center bg-[#7C4728] text-white text-[9px]">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  if (!user) openAuthModal();
                  else setNotifOpen((p) => !p);
                }}
                aria-label={t('الإشعارات', 'Notifications')}
                className="relative p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
              >
                <Bell size={18} strokeWidth={1.25} />
                {unreadCount > 0 && <span className="absolute top-1 end-1 h-2 w-2 rounded-full bg-[#8B1E24]" />}
              </button>
            </div>

            {user ? (
              <Link
                to="/profile"
                className="flex items-center gap-1.5 px-2.5 py-1.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] hover:border-[#7C4728] transition-colors"
              >
                <User size={15} strokeWidth={1.25} />
                <span className="max-w-[85px] truncate">{user.name.split(' ')[0]}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal()}
                aria-label={t('تسجيل الدخول', 'Sign In')}
                className="p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728]"
              >
                <User size={18} strokeWidth={1.25} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={t('السلة', 'Shopping Bag')}
              className="relative p-1.5 text-[#111111] dark:text-[#F2ECE4] hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
            >
              <ShoppingBag size={18} strokeWidth={1.25} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -end-0.5 h-4 min-w-[16px] px-1 flex items-center justify-center bg-[#7C4728] text-white text-[10px]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Notifications Dropdown Panel */}
      <AnimatePresence>
        {notifOpen && user && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-20 end-4 md:end-8 z-50 w-[calc(100vw-32px)] max-w-sm rounded-2xl overflow-hidden bg-white dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] shadow-xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E6E1D8] dark:border-[#2E261F]">
              <span className="text-[12px] font-semibold uppercase tracking-wider">
                {t('الإشعارات', 'Notifications')}
              </span>
              <div className="flex items-center gap-3">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead()}
                    className="text-[11px] text-[#7C4728] dark:text-[#C59B6D] underline"
                  >
                    {t('تحديد الكل كمقروء', 'Mark all read')}
                  </button>
                )}
                <button type="button" onClick={() => setNotifOpen(false)}>
                  <X size={16} strokeWidth={1.25} />
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
              {notifications.length === 0 ? (
                <p className="p-6 text-center text-[12px] text-[#6D655D] dark:text-[#A89E93]">
                  {t('لا توجد إشعارات حالياً.', 'No notifications yet.')}
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markNotificationRead(n.id);
                      setNotifOpen(false);
                      navigate('/orders');
                    }}
                    className={`w-full text-start px-4 py-3 transition-colors hover:bg-[#F8F7F4] dark:hover:bg-[#12100E] ${
                      !n.is_read ? 'bg-[#F8F7F4]/80 dark:bg-[#26201A]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#111111] dark:text-[#F2ECE4]">
                        {lang === 'ar' ? n.title_ar : n.title_en}
                      </span>
                      {!n.is_read && <span className="h-2 w-2 rounded-full bg-[#8B1E24] shrink-0" />}
                    </div>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">
                      {lang === 'ar' ? n.message_ar : n.message_en}
                    </p>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Search Overlay (Mobile & Desktop) */}
      <AnimatePresence>
        {searchOpen && (
          <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-14 md:pt-20 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSearchOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="relative z-10 w-full max-md:max-w-[92vw] md:max-w-xl bg-white dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] rounded-2xl overflow-hidden shadow-xl"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchOpen(false);
                  navigate(searchTerm.trim() ? `/shop?q=${encodeURIComponent(searchTerm.trim())}` : '/shop');
                }}
                className="flex items-center gap-2 px-4 py-3 border-b border-[#E6E1D8] dark:border-[#2E261F]"
              >
                <Search size={17} strokeWidth={1.25} className="text-[#7C4728] dark:text-[#C59B6D] shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('ابحث بالاسم أو الوصف عن أي منتج...', 'Search equestrian products...')}
                  className="flex-1 min-w-0 bg-transparent outline-none text-[13px]"
                />
                {searchTerm && (
                  <button type="button" onClick={() => setSearchTerm('')} className="p-1 text-[#6D655D]">
                    <X size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="px-2.5 py-1 max-md:rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] text-[11px]"
                >
                  {t('إغلاق', 'Close')}
                </button>
              </form>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
                {!searchTerm.trim() ? (
                  <p className="p-6 text-center text-[12px] text-[#5C554E] dark:text-[#A89E93]">
                    {t('اكتب اسم المنتج للبحث الفوري في المتجر...', 'Type a product name for instant search...')}
                  </p>
                ) : instantSearchResults.length === 0 ? (
                  <p className="p-6 text-center text-[12px] text-[#5C554E] dark:text-[#A89E93]">
                    {t('لا توجد نتائج مطابقة لبحثك.', 'No matching pieces found.')}
                  </p>
                ) : (
                  <>
                    {instantSearchResults.map((p) => (
                      <Link
                        key={p.id}
                        to={`/product/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-[#F8F7F4] dark:hover:bg-[#12100E] transition-colors"
                      >
                        <img
                          src={p.images[0] || '/logo.webp'}
                          alt=""
                          className="h-12 w-10 rounded-xl object-cover border border-[#E6E1D8] dark:border-[#2E261F] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-[13px] font-medium truncate">
                            {lang === 'ar' ? p.name_ar : p.name_en}
                          </p>
                          <p className="text-[11px] text-[#7C4728] dark:text-[#C59B6D]">
                            {formatPrice(p.discount_price_yer || p.price_yer)}
                          </p>
                        </div>
                      </Link>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/shop?q=${encodeURIComponent(searchTerm.trim())}`);
                      }}
                      className="w-full py-3 text-center text-[11px] uppercase tracking-wider font-medium text-[#7C4728] dark:text-[#C59B6D] hover:bg-[#F8F7F4] dark:hover:bg-[#12100E]"
                    >
                      {t('عرض جميع النتائج في المتجر', 'View all results in Shop')}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Slide-Over Mobile Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/40"
            />
            <motion.aside
              initial={{ x: lang === 'ar' ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: lang === 'ar' ? '100%' : '-100%' }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="relative z-10 flex h-full w-[84vw] max-w-xs flex-col bg-white dark:bg-[#12100E] border-e border-[#E6E1D8] dark:border-[#2E261F] max-md:rounded-e-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-4 border-b border-[#E6E1D8] dark:border-[#2E261F]">
                <SignatureBars height={16} className="text-[#111111] dark:text-[#F2ECE4]" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1 text-[#111111] dark:text-[#F2ECE4]"
                >
                  <X size={20} strokeWidth={1.25} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
                <div className="pb-4 border-b border-[#E6E1D8] dark:border-[#2E261F]">
                  {user ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[13px] font-semibold">{user.name}</p>
                        <p className="text-[11px] text-[#6D655D] dark:text-[#A89E93]">{user.email || user.phone}</p>
                      </div>
                      <button
                        type="button"
                        onClick={logout}
                        className="p-2 border border-[#E6E1D8] dark:border-[#2E261F] text-[#8B1E24]"
                        title={t('تسجيل الخروج', 'Sign Out')}
                      >
                        <LogOut size={15} strokeWidth={1.25} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        openAuthModal();
                      }}
                      className="w-full py-2.5 max-md:rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider font-medium"
                    >
                      {t('تسجيل الدخول / إنشاء حساب', 'Sign In / Create Account')}
                    </button>
                  )}
                </div>

                {/* Standalone Routes for Shop & All Active Categories */}
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#7C4728] dark:text-[#C59B6D]">
                    {t('الأقسام والمتجر', 'Shop & Collections')}
                  </p>
                  <div className="flex flex-col divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
                    <Link
                      to="/shop"
                      className="py-3 text-start text-[14px] font-medium hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
                    >
                      {t('جميع المنتجات', 'All Products')}
                    </Link>
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/shop?category=${cat.slug}`}
                        className="py-2.5 text-start text-[14px] flex items-center gap-2.5 hover:text-[#7C4728] dark:hover:text-[#C59B6D]"
                      >
                        {cat.image_url && (
                          <img
                            src={cat.image_url}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover border border-[#E6E1D8] dark:border-[#2E261F] shrink-0"
                          />
                        )}
                        <span>{lang === 'ar' ? cat.name_ar : cat.name_en}</span>
                      </Link>
                    ))}
                    <Link
                      to="/custom-order"
                      className={`py-3 text-start text-[14px] hover:text-[#7C4728] dark:hover:text-[#C59B6D] ${
                        location.pathname === '/custom-order' ? 'text-[#7C4728] dark:text-[#C59B6D] font-medium' : ''
                      }`}
                    >
                      {t('الطلب الخاص من المواقع العالمية', 'Global Custom Order')}
                    </Link>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#7C4728] dark:text-[#C59B6D]">
                    {t('الخدمات والحساب', 'Services')}
                  </p>
                  <div className="flex flex-col divide-y divide-[#E6E1D8] dark:divide-[#2E261F] text-[13px]">
                    <Link to="/saved" className="py-3 flex items-center justify-between">
                      <span>{t('المحفوظات', 'Saved Items')}</span>
                      <span className="text-[#7C4728] dark:text-[#C59B6D]">{wishlist.length}</span>
                    </Link>
                    <Link to="/orders" className="py-3">
                      {t('طلباتي', 'My Orders')}
                    </Link>
                    <Link to="/track" className="py-3">
                      {t('تتبع الطلب', 'Track Order')}
                    </Link>
                    <Link to="/policy" className="py-3">
                      {t('سياسة الاستيراد والشروط', 'Import Policy & Terms')}
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={toggleLang}
                    className="py-2.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] font-medium"
                  >
                    {lang === 'ar' ? 'English' : 'العربية'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleCurrency}
                    className="py-2.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] font-medium"
                  >
                    {currency}
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="py-2.5 border border-[#E6E1D8] dark:border-[#2E261F] flex items-center justify-center gap-1 text-[12px]"
                  >
                    {theme === 'light' ? <Moon size={14} strokeWidth={1.25} /> : <Sun size={14} strokeWidth={1.25} />}
                    <span>{theme === 'light' ? t('داكن', 'Dark') : t('فاتح', 'Light')}</span>
                  </button>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Bottom Mobile Thumb-Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#12100E]/95 backdrop-blur-md border-t border-[#E6E1D8] dark:border-[#2E261F] grid grid-cols-4 h-14">
        <Link
          to="/"
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#111111] dark:text-[#F2ECE4]"
        >
          <Home size={18} strokeWidth={1.25} />
          <span>{t('الرئيسية', 'Home')}</span>
        </Link>

        <Link
          to="/shop"
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#111111] dark:text-[#F2ECE4]"
        >
          <LayoutGrid size={18} strokeWidth={1.25} />
          <span>{t('المتجر', 'Shop')}</span>
        </Link>

        <Link
          to="/saved"
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#111111] dark:text-[#F2ECE4]"
        >
          <Heart size={18} strokeWidth={1.25} className={wishlist.length > 0 ? 'fill-[#8B1E24] text-[#8B1E24]' : ''} />
          <span>{t('المحفوظات', 'Saved')}</span>
          {wishlist.length > 0 && (
            <span className="absolute top-1 end-4 min-w-[14px] h-[14px] px-1 rounded-full bg-[#7C4728] text-white text-[9px] flex items-center justify-center">
              {wishlist.length}
            </span>
          )}
        </Link>

        {user ? (
          <Link
            to="/orders"
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#111111] dark:text-[#F2ECE4]"
          >
            <Package size={18} strokeWidth={1.25} />
            <span>{t('طلباتي', 'Orders')}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => openAuthModal()}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#111111] dark:text-[#F2ECE4]"
          >
            <User size={18} strokeWidth={1.25} />
            <span>{t('حسابي', 'Account')}</span>
          </button>
        )}
      </nav>
    </>
  );
}
