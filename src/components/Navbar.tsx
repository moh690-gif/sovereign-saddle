import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ShoppingBag,
  User,
  Bell,
  Heart,
  Moon,
  Sun,
  Search,
  Menu,
  X,
} from 'lucide-react';

interface NavbarProps {
  lang: 'ar' | 'en';
  onToggleLang: () => void;
  currency: string;
  onToggleCurrency: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  user: { id?: number; name?: string; phone?: string; email?: string } | null;
  cartCount: number;
  wishlistCount: number;
  unreadNotifications: number;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onToggleLang,
  currency,
  onToggleCurrency,
  darkMode,
  onToggleDarkMode,
  user,
  cartCount,
  wishlistCount,
  unreadNotifications,
  onOpenCart,
  onOpenSearch,
  onOpenNotifications,
  onOpenAuth,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAr = lang === 'ar';

  const navItems = [
    { to: '/shop', labelAr: 'المنتجات', labelEn: 'Products' },
    { to: '/shop?cat=helmets', labelAr: 'الخوذ ومعدات الحماية', labelEn: 'Helmets & Safety' },
    { to: '/shop?cat=apparel', labelAr: 'ملابس الفروسية', labelEn: 'Rider Apparel' },
    { to: '/shop?cat=tack', labelAr: 'معدات الخيل', labelEn: 'Horse Tack' },
    { to: '/shop?cat=boots', labelAr: 'أحذية وأحزمة الفروسية', labelEn: 'Boots & Belts' },
    { to: '/custom-order', labelAr: 'طلب خاص', labelEn: 'Custom Order' },
    { to: '/track', labelAr: 'تتبع الطلب', labelEn: 'Track Order' },
    ...(user
      ? [{ to: '/orders', labelAr: 'طلباتي', labelEn: 'My Orders' }]
      : []),
    { to: '/policy', labelAr: 'السياسات', labelEn: 'Policies' },
  ];

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : '';

  return (
    <header
      dir={isAr ? 'rtl' : 'ltr'}
      className="sticky top-0 z-40 w-full border-b border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-950/95 backdrop-blur"
    >
      <div className="bg-stone-900 text-stone-100 text-[11px] sm:text-xs py-1.5 px-4 text-center">
        {isAr
          ? 'تشكيلة الفروسية الجديدة 2026 — شحن آمن لجميع المحافظات مع نظام العربون 50%'
          : 'New 2026 Equestrian Collection — Safe Shipping Across All Governorates with 50% Deposit'}
      </div>

      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="flex h-16 lg:h-[72px] items-center justify-between gap-2 xl:gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden inline-flex items-center justify-center rounded-lg p-2 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <img
                src="/logo.png"
                alt="Sovereign Saddle"
                className="h-9 w-9 sm:h-10 sm:w-10 object-contain rounded"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <div className="flex flex-col leading-tight">
                <span className="text-sm sm:text-base font-bold tracking-wider text-stone-900 dark:text-white">
                  SOVEREIGN SADDLE
                </span>
                <span className="text-[9px] sm:text-[10px] tracking-[0.18em] text-stone-500 dark:text-stone-400">
                  EQUESTRIAN CENTER
                </span>
              </div>
            </Link>
          </div>

          <nav className="hidden lg:flex items-center justify-center flex-wrap gap-x-3 xl:gap-x-4 gap-y-1 min-w-0">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `whitespace-nowrap text-xs xl:text-[13px] font-medium transition-colors py-1 ${
                    isActive
                      ? 'text-amber-800 dark:text-amber-400 font-semibold'
                      : 'text-stone-700 dark:text-stone-300 hover:text-amber-800 dark:hover:text-amber-400'
                  }`
                }
              >
                {isAr ? item.labelAr : item.labelEn}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              title={isAr ? 'بحث' : 'Search'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleCurrency}
              className="hidden sm:inline-flex h-7 items-center justify-center rounded-full border border-stone-300 dark:border-stone-700 px-2.5 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            >
              {currency}
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              className="hidden sm:inline-flex h-7 items-center justify-center rounded-full border border-stone-300 dark:border-stone-700 px-2.5 text-[11px] font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            >
              {isAr ? 'EN' : 'عربي'}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              title={isAr ? 'المظهر' : 'Theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/wishlist"
              title={isAr ? 'المفضلة' : 'Wishlist'}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
            >
              <Heart className="h-4 w-4" />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-800 px-1 text-[10px] font-bold text-white">
                  {wishlistCount}
                </span>
              )}
            </Link>

            {user && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title={isAr ? 'الإشعارات' : 'Notifications'}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <Link
                to="/profile"
                title={isAr ? 'الملف الشخصي وإعدادات الحساب' : 'My Profile & Account'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:border-amber-700 transition max-w-[115px]"
              >
                <User className="h-3.5 w-3.5 shrink-0 text-amber-800 dark:text-amber-400" />
                <span className="truncate">{firstName}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 px-2.5 py-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span>{isAr ? 'دخول' : 'Login'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              title={isAr ? 'سلة التسوق' : 'Cart'}
              className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-stone-900 dark:bg-amber-600 px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-950 px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-900"
              >
                {isAr ? item.labelAr : item.labelEn}
              </NavLink>
            ))}
            {user && (
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-amber-800 dark:text-amber-400 hover:bg-stone-100 dark:hover:bg-stone-900"
              >
                <User className="h-4 w-4" />
                <span>{isAr ? 'الملف الشخصي وحسابي' : 'My Profile'}</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
