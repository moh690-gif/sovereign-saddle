import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import type {
  BankAccount,
  CartItem,
  Category,
  Currency,
  DeliveryCity,
  HeroSlide,
  Lang,
  NotificationItem,
  Product,
  StoreSettings,
  Theme,
  User,
} from '../types';

interface StoreContextValue {
  loading: boolean;
  lang: Lang;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  theme: Theme;
  toggleTheme: () => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  toggleCurrency: () => void;
  settings: StoreSettings;
  categories: Category[];
  slides: HeroSlide[];
  products: Product[];
  cities: DeliveryCity[];
  banks: BankAccount[];
  user: User | null;
  updateUser: (updatedUser: User) => void;
  wishlist: number[];
  notifications: NotificationItem[];
  unreadCount: number;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalYer: number;
  isCartOpen: boolean;
  setIsCartOpen: (v: boolean) => void;
  isAuthOpen: boolean;
  openAuthModal: (onSuccess?: () => void) => void;
  closeAuthModal: () => void;
  authSuccessCallback: (() => void) | null;
  refreshBootstrap: () => Promise<void>;
  setAuthData: (data: { user: User | null; wishlist: number[]; notifications: NotificationItem[]; cart?: CartItem[] }) => void;
  logout: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  markNotificationRead: (id?: number) => Promise<void>;
  addToCart: (item: Omit<CartItem, 'key'>) => void;
  updateCartQty: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  formatPrice: (yerAmount: number, forceCurrency?: Currency) => string;
  convertToSar: (yerAmount: number) => number;
  convertToUsd: (yerAmount: number) => number;
  convertCurrency: (yerAmount: number, target?: Currency) => number;
  sarRate: number;
  usdRate: number;
  t: (ar: string, en: string) => string;
}

const DEFAULT_SETTINGS: StoreSettings = {
  logo_url: '/logo.webp',
  show_signature_bars: 'true',
  announcement_enabled: 'true',
  announcement_ar: 'تشكيلة الفروسية الجديدة 2026 — شحن آمن لجميع المحافظات مع نظام العربون 50%',
  announcement_en: 'THE 2026 EQUESTRIAN COLLECTION — SECURED 50% DEPOSIT BOOKING',
  sar_rate: '140',
  usd_rate: '530',
  whatsapp_number: '967778998833',
  instagram_url: 'https://instagram.com/sov_sdl',
  google_client_id: '',
  booking_terms_ar: '',
  booking_terms_en: '',
  import_policy_ar: '',
  import_policy_en: '',
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('ss_lang') as Lang) || 'ar');
  const [theme, setThemeState] = useState<Theme>(() => (localStorage.getItem('ss_theme') as Theme) || 'light');
  const [currency, setCurrencyState] = useState<Currency>(() => (localStorage.getItem('ss_currency') as Currency) || 'YER');

  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>([]);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cities, setCities] = useState<DeliveryCity[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ss_guest_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ss_cart') || '[]');
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authSuccessCallback, setAuthSuccessCallback] = useState<(() => void) | null>(null);

  useEffect(() => {
    localStorage.setItem('ss_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('ss_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('ss_currency', currency);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem('ss_cart', JSON.stringify(cart));
    if (user) {
      fetch('/api/cart', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ items: cart }),
      }).catch(() => {});
    }
  }, [cart, user?.id]);

  const refreshBootstrap = useCallback(async () => {
    try {
      const tok = localStorage.getItem('ss_user_tok') || '';
      const res = await fetch('/api/bootstrap', {
        credentials: 'include',
        headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      setSettings(data.settings || DEFAULT_SETTINGS);
      setCategories(data.categories || []);
      setSlides(data.slides || []);
      setProducts(data.products || []);
      setCities(data.cities || []);
      setBanks(data.banks || []);
      setUser(data.user || null);
      if (data.user) {
        setWishlist(data.wishlist || []);
        setNotifications(data.notifications || []);
        if (Array.isArray(data.cart)) {
          setCart(data.cart);
        }
      }
    } catch (e) {
      console.error('Bootstrap failed', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  // Real-time Server-Sent Events for Notifications when logged in
  useEffect(() => {
    if (!user) return;
    const evtSource = new EventSource('/api/notifications/stream', { withCredentials: true });
    evtSource.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed?.type === 'notification' && parsed.notification) {
          setNotifications((prev) => {
            if (prev.some((n) => n.id === parsed.notification.id)) return prev;
            return [parsed.notification, ...prev];
          });
        }
      } catch {
        // ignore ping
      }
    };
    return () => evtSource.close();
  }, [user?.id]);

  const setLang = (l: Lang) => setLangState(l);
  const toggleLang = () => setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  const toggleTheme = () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  const setCurrency = (c: Currency) => setCurrencyState(c);
  const toggleCurrency = () =>
    setCurrencyState((prev) => (prev === 'YER' ? 'SAR' : prev === 'SAR' ? 'USD' : 'YER'));

  const updateUser = useCallback((updatedUser: User) => {
    setUser(updatedUser);
  }, []);

  const openAuthModal = (onSuccess?: () => void) => {
    setAuthSuccessCallback(() => onSuccess || null);
    setIsAuthOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthOpen(false);
    setAuthSuccessCallback(null);
  };

  const setAuthData = (data: { user: User | null; wishlist: number[]; notifications: NotificationItem[]; cart?: CartItem[] }) => {
    setUser(data.user);
    setWishlist(data.wishlist || []);
    setNotifications(data.notifications || []);
    if (Array.isArray(data.cart)) {
      setCart(data.cart);
    }
    if (data.user) {
      localStorage.removeItem('ss_guest_wishlist');
    }
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    localStorage.removeItem('ss_user_tok');
    setUser(null);
    setNotifications([]);
    setWishlist([]);
    setCart([]);
    localStorage.removeItem('ss_cart');
  };

  const toggleWishlist = async (productId: number) => {
    if (!user) {
      setWishlist((prev) => {
        const next = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
        localStorage.setItem('ss_guest_wishlist', JSON.stringify(next));
        return next;
      });
      return;
    }
    const res = await fetch('/api/wishlist/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ productId }),
    });
    if (res.ok) {
      const data = await res.json();
      setWishlist(data.wishlist || []);
    }
  };

  const markNotificationRead = async (id?: number) => {
    if (!user) return;
    const res = await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
    }
  };

  const addToCart = (item: Omit<CartItem, 'key'>) => {
    const pkgKey = item.packageSizes ? JSON.stringify(item.packageSizes) : '';
    const key = `${item.productId}|${item.color?.hex || ''}|${item.size || ''}|${item.measurement || ''}|${pkgKey}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + item.quantity };
        return copy;
      }
      return [...prev, { ...item, key }];
    });
    setIsCartOpen(true);
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((c) => c.key !== key));
  };

  const clearCart = () => setCart([]);

  const sarRate = useMemo(() => Math.max(0.01, Number(settings.sar_rate) || 140), [settings.sar_rate]);
  const usdRate = useMemo(() => Math.max(0.01, Number(settings.usd_rate) || 530), [settings.usd_rate]);

  const convertToSar = useCallback(
    (yerAmount: number) => {
      const val = yerAmount / sarRate;
      return Math.abs(val - Math.round(val)) < 0.01 ? Math.round(val) : Number(val.toFixed(2));
    },
    [sarRate]
  );

  const convertToUsd = useCallback(
    (yerAmount: number) => {
      const val = yerAmount / usdRate;
      return Math.abs(val - Math.round(val)) < 0.01 ? Math.round(val) : Number(val.toFixed(2));
    },
    [usdRate]
  );

  const convertCurrency = useCallback(
    (yerAmount: number, target?: Currency) => {
      const c = target || currency;
      if (c === 'SAR') return convertToSar(yerAmount);
      if (c === 'USD') return convertToUsd(yerAmount);
      return Math.round(yerAmount);
    },
    [currency, convertToSar, convertToUsd]
  );

  const formatPrice = useCallback(
    (yerAmount: number, forceCurrency?: Currency) => {
      const target = forceCurrency || currency;
      if (target === 'SAR') {
        const sar = convertToSar(yerAmount);
        const formatted = sar.toLocaleString('en-US', {
          minimumFractionDigits: sar % 1 === 0 ? 0 : 2,
          maximumFractionDigits: 2,
        });
        return lang === 'ar' ? `${formatted} ر.س` : `${formatted} SAR`;
      }
      if (target === 'USD') {
        const usd = convertToUsd(yerAmount);
        const formatted = usd.toLocaleString('en-US', {
          minimumFractionDigits: usd % 1 === 0 ? 0 : 2,
          maximumFractionDigits: 2,
        });
        return `$${formatted}`;
      }
      const formatted = Math.round(yerAmount).toLocaleString('en-US');
      return lang === 'ar' ? `${formatted} ر.ي` : `${formatted} YER`;
    },
    [currency, convertToSar, convertToUsd, lang]
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.is_read).length, [notifications]);
  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartSubtotalYer = useMemo(() => cart.reduce((acc, c) => acc + c.unitPriceYer * c.quantity, 0), [cart]);

  const t = useCallback((ar: string, en: string) => (lang === 'ar' ? ar : en), [lang]);

  return (
    <StoreContext.Provider
      value={{
        loading,
        lang,
        setLang,
        toggleLang,
        theme,
        toggleTheme,
        currency,
        setCurrency,
        toggleCurrency,
        settings,
        categories,
        slides,
        products,
        cities,
        banks,
        user,
        updateUser,
        wishlist,
        notifications,
        unreadCount,
        cart,
        cartCount,
        cartSubtotalYer,
        isCartOpen,
        setIsCartOpen,
        isAuthOpen,
        openAuthModal,
        closeAuthModal,
        authSuccessCallback,
        refreshBootstrap,
        setAuthData,
        logout,
        toggleWishlist,
        markNotificationRead,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        formatPrice,
        convertToSar,
        convertToUsd,
        convertCurrency,
        sarRate,
        usdRate,
        t,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
