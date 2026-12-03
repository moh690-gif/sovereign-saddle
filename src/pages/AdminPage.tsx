import React, { useEffect, useState } from 'react';
import {
  Lock,
  LogOut,
  Plus,
  Trash2,
  Upload,
  MessageCircle,
  Search,
  Edit3,
  Check,
  ExternalLink,
  User as UserIcon,
  ShieldAlert,
  Monitor,
  Star,
  ArrowUp,
  ArrowDown,
  ChevronDown,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SignatureBars } from '../components/BrandElements';
import { PRESET_COLORS, SHIMMER_PRESETS, formatColorLabel, getSwatchStyle } from '../utils/colorSwatch';
import { compressImageForUpload } from '../utils/imageUpload';
import { parseHomeTabsConfig } from '../utils/homeTabs';
import type {
  AdminSession,
  BankAccount,
  Category,
  CustomOrder,
  DeliveryCity,
  HeroSlide,
  HomeFilterTabConfig,
  HomeFilterTabKey,
  Order,
  PackagePiece,
  Product,
  ProductColor,
  Review,
  StoreSettings,
} from '../types';

type AdminTab =
  | 'overview'
  | 'brand'
  | 'categories'
  | 'products'
  | 'orders'
  | 'custom_orders'
  | 'coupons'
  | 'settings'
  | 'reviews'
  | 'customers';

export function AdminPage() {
  const { refreshBootstrap, formatPrice, t, lang } = useStore();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [deviceLabelInput, setDeviceLabelInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState('');
  const [cancelConfirmTarget, setCancelConfirmTarget] = useState<{
    orderId: number;
    orderNumber: string;
    isCustom: boolean;
  } | null>(null);
  const [resetSalesConfirmOpen, setResetSalesConfirmOpen] = useState(false);

  // Dashboard Data
  const [stats, setStats] = useState({
    totalOrders: 0,
    archivedOrders: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    totalSalesYer: 0,
    totalDepositReceivedYer: 0,
    activeAdmins: 1,
  });
  const [sessions, setSessions] = useState<AdminSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [cities, setCities] = useState<DeliveryCity[]>([]);
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [adminSettings, setAdminSettings] = useState<(StoreSettings & { admin_username?: string }) | null>(null);
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');

  // Order filters & Archive view
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderViewMode, setOrderViewMode] = useState<'active' | 'archive'>('active');
  const [customOrderViewMode, setCustomOrderViewMode] = useState<'active' | 'archive'>('active');

  // Inline stock edits map: productId -> { stock_status, stock_count }
  const [stockDrafts, setStockDrafts] = useState<Record<number, { stock_status: string; stock_count: number }>>({});

  // Product Form Modal/Drawer State
  const [editingProdId, setEditingProdId] = useState<number | null>(null);
  const [prodFormOpen, setProdFormOpen] = useState(false);
  const [prodForm, setProdForm] = useState({
    category_id: 0,
    name_ar: '',
    name_en: '',
    description_ar: '',
    description_en: '',
    price_yer: 50000,
    discount_price_yer: '',
    images: [] as string[],
    colors: [{ name_ar: 'أسود', name_en: 'Black', hex: '#181818', has_color: true, is_metallic: false }] as ProductColor[],
    sizes: [] as string[],
    measurements: [] as string[],
    is_package: false,
    package_pieces: [] as PackagePiece[],
    stock_status: 'in_stock',
    stock_count: 10,
    featured: false,
    home_tabs: [] as HomeFilterTabKey[],
  });
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [homeTabsDraft, setHomeTabsDraft] = useState<HomeFilterTabConfig[]>(parseHomeTabsConfig());
  const [sizeInput, setSizeInput] = useState('');
  const [measurementInput, setMeasurementInput] = useState('');
  const [newColor, setNewColor] = useState<ProductColor>({
    name_ar: '',
    name_en: '',
    hex: '#181818',
    has_color: true,
    is_metallic: false,
    shimmer_hex: '#D4AF37',
    image_url: '',
  });
  const [newPiece, setNewPiece] = useState({ label_ar: '', label_en: '', optionsText: '' });

  // Category Form & Draft Edits State
  const [catForm, setCatForm] = useState({
    name_ar: '',
    name_en: '',
    description_ar: '',
    description_en: '',
    image_url: '',
    sort_order: 7,
  });
  const [catDrafts, setCatDrafts] = useState<Record<number, Category>>({});

  // Coupon Form State
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount_type: 'percent',
    discount_value: '10',
    max_uses: '20',
    expires_at: '2027-12-31',
  });

  // City Form State
  const [cityForm, setCityForm] = useState({ name_ar: '', name_en: '', fee_yer: '2000' });

  // Bank Form State
  const [bankForm, setBankForm] = useState({
    bank_name_ar: '',
    bank_name_en: '',
    account_holder: '',
    account_number: '',
    notes_ar: '',
    notes_en: '',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleKicked = () => {
    setAuthenticated(false);
    setPasswordInput('');
    setLoginError(t('تم إنهاء جلستك من قبل مسؤول آخر', 'Your session was terminated by another administrator'));
  };

  const getAdminHeaders = (extra?: HeadersInit): HeadersInit => {
    const savedToken = sessionStorage.getItem('ss_admin_tok') || '';
    return {
      ...(savedToken ? { 'X-Admin-Token': savedToken } : {}),
      ...(extra || {}),
    };
  };

  const adminFetch = async (url: string, init?: RequestInit) => {
    const res = await fetch(url, {
      credentials: 'include',
      ...init,
      headers: getAdminHeaders(init?.headers),
    });
    if (res.status === 401) {
      sessionStorage.removeItem('ss_admin_tok');
      const copy = res.clone();
      const data = await copy.json().catch(() => ({}));
      if (data?.error === 'SESSION_KICKED') {
        handleKicked();
      } else {
        setAuthenticated(false);
      }
    }
    return res;
  };

  const loadDashboard = async () => {
    const res = await adminFetch(`/api/admin/dashboard?_t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    setStats(data.stats);
    setSessions(data.sessions || []);
    setCurrentSessionId(data.currentSessionId || '');
    setOrders(data.orders || []);
    setCustomOrders(data.customOrders || []);
    setProducts(data.products || []);
    setCategories(data.categories || []);
    setSlides(data.slides || []);
    setCoupons(data.coupons || []);
    setCities(data.cities || []);
    setBanks(data.banks || []);
    setReviews(data.reviews || []);
    setUsers(data.users || []);
    setAdminSettings(data.settings || null);
    setHomeTabsDraft(parseHomeTabsConfig(data.settings?.home_tabs_config));
    setNewAdminUsername(data.settings?.admin_username || 'admin');

    const cDrafts: Record<number, Category> = {};
    for (const c of data.categories || []) {
      cDrafts[c.id] = { ...c };
    }
    setCatDrafts(cDrafts);

    const drafts: Record<number, { stock_status: string; stock_count: number }> = {};
    for (const p of data.products || []) {
      drafts[p.id] = { stock_status: p.stock_status, stock_count: p.stock_count };
    }
    setStockDrafts(drafts);
  };

  useEffect(() => {
    fetch('/api/admin/session', { credentials: 'include', headers: getAdminHeaders() })
      .then((r) => {
        if (!r.ok) throw new Error('SESSION_CHECK_FAILED');
        return r.json();
      })
      .then((d) => {
        if (d.kicked) {
          handleKicked();
          return;
        }
        setAuthenticated(Boolean(d.authenticated));
        if (d.authenticated) {
          setCurrentSessionId(d.sessionId || '');
          loadDashboard();
        }
      })
      .catch(() => {
        setAuthenticated(false);
      });
  }, []);

  // 10-Minute Inactivity Auto-Lock + Ultra-Fast 3s Live Orders Sync (Survives Page Refresh!)
  useEffect(() => {
    if (!authenticated) return;
    const IDLE_LIMIT_MS = 10 * 60 * 1000; // 10 minutes
    let lastActivityAt = Date.now();
    let syncInFlight = false;

    const bumpActivity = () => {
      lastActivityAt = Date.now();
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((ev) => window.addEventListener(ev, bumpActivity, { passive: true }));

    const syncLiveOrdersAndPresence = async () => {
      if (Date.now() - lastActivityAt >= IDLE_LIMIT_MS) {
        await fetch('/api/admin/logout', { method: 'POST', credentials: 'include', headers: getAdminHeaders() }).catch(() => {});
        sessionStorage.removeItem('ss_admin_tok');
        setAuthenticated(false);
        setPasswordInput('');
        setLoginError(t('تم قفل لوحة التحكم تلقائياً لعدم وجود حركة لمدة 10 دقائق.', 'Admin locked due to 10 minutes of inactivity.'));
        return;
      }

      if (syncInFlight || document.visibilityState !== 'visible') return;
      syncInFlight = true;
      try {
        const res = await fetch(`/api/admin/live-orders?_t=${Date.now()}`, {
          credentials: 'include',
          cache: 'no-store',
          headers: getAdminHeaders(),
        });
        if (res.status === 401) {
          sessionStorage.removeItem('ss_admin_tok');
          const d = await res.json().catch(() => ({}));
          if (d?.error === 'SESSION_KICKED') handleKicked();
          else setAuthenticated(false);
          return;
        }
        if (res.ok) {
          const d = await res.json();
          if (d.stats) setStats(d.stats);
          if (Array.isArray(d.orders)) setOrders(d.orders);
          if (Array.isArray(d.customOrders)) setCustomOrders(d.customOrders);
          if (Array.isArray(d.sessions)) setSessions(d.sessions);
        }
      } catch {
        // ignore transient network blip
      } finally {
        syncInFlight = false;
      }
    };

    const liveSyncTimer = setInterval(syncLiveOrdersAndPresence, 3000);
    const onFocus = () => syncLiveOrdersAndPresence();
    window.addEventListener('focus', onFocus);

    return () => {
      clearInterval(liveSyncTimer);
      window.removeEventListener('focus', onFocus);
      activityEvents.forEach((ev) => window.removeEventListener(ev, bumpActivity));
    };
  }, [authenticated]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!usernameInput.trim()) {
      setLoginError(t('يرجى إدخال اسم المستخدم.', 'Please enter your username.'));
      return;
    }
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: usernameInput.trim(),
          password: passwordInput,
          device_label: deviceLabelInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.error === 'TOO_MANY_REQUESTS') {
          setLoginError(t('تم تجاوز عدد محاولات الدخول، يرجى الانتظار قليلاً.', 'Too many login attempts. Please wait.'));
        } else if (res.status >= 500) {
          setLoginError(t('تعذر الاتصال بقاعدة البيانات حالياً، يرجى المحاولة مجدداً.', 'Database connection error. Please try again.'));
        } else {
          setLoginError(t('اسم المستخدم أو كلمة المرور السرية غير صحيحة.', 'Invalid username or admin password.'));
        }
        return;
      }
      if (data.token) {
        sessionStorage.setItem('ss_admin_tok', data.token);
      }
      setAuthenticated(true);
      setCurrentSessionId(data.sessionId || '');
      loadDashboard();
    } catch {
      setLoginError(t('تعذر الاتصال بالخادم، يرجى التحقق من الشبكة.', 'Network error. Please try again.'));
    }
  };

  const kickSession = async (sessionId: string) => {
    const res = await adminFetch(`/api/admin/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions || []);
      setStats((prev) => ({ ...prev, activeAdmins: (data.sessions || []).length }));
      showToast(
        sessionId === 'others-all'
          ? t('تم طرد جميع المسؤولين الآخرين.', 'All other admin sessions terminated.')
          : t('تم إنهاء الجلسة وطرد المسؤول بنجاح.', 'Admin session terminated.')
      );
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'include', headers: getAdminHeaders() });
    sessionStorage.removeItem('ss_admin_tok');
    setAuthenticated(false);
    setPasswordInput('');
  };

  const uploadFiles = async (files: FileList | null): Promise<string[]> => {
    if (!files || files.length === 0) return [];
    const compressed = await Promise.all(Array.from(files).map((f) => compressImageForUpload(f)));
    const fd = new FormData();
    compressed.forEach((f) => fd.append('files', f));
    const res = await adminFetch('/api/admin/upload', { method: 'POST', body: fd });
    if (!res.ok) return [];
    const data = await res.json();
    return data.urls || [];
  };

  const saveSettings = async (
    patch: Partial<StoreSettings> & { new_admin_username?: string; new_admin_password?: string }
  ) => {
    const res = await adminFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setAdminSettings(data.settings);
      await refreshBootstrap();
      showToast(t('تم حفظ الإعدادات وتحديث المتجر.', 'Settings saved and synced.'));
    }
  };

  const saveSlide = async (slide: HeroSlide) => {
    const res = await adminFetch(`/api/admin/slides/${slide.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(slide),
    });
    if (res.ok) {
      const data = await res.json();
      setSlides(data.slides);
      await refreshBootstrap();
      showToast(t(`تم تحديث الشريحة #${slide.id}.`, `Slide #${slide.id} updated.`));
    }
  };

  const saveInlineStock = async (productId: number) => {
    const draft = stockDrafts[productId];
    if (!draft) return;
    const res = await adminFetch(`/api/admin/products/${productId}/stock`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    });
    if (res.ok) {
      const data = await res.json();
      setProducts((prev) => prev.map((p) => (p.id === productId ? data.product : p)));
      await refreshBootstrap();
      showToast(t('تم تحديث المخزون فوراً.', 'Stock updated immediately.'));
    }
  };

  const openNewProduct = () => {
    setEditingProdId(null);
    setCatDropdownOpen(false);
    setSizeInput('');
    setMeasurementInput('');
    setProdForm({
      category_id: categories[0]?.id || 0,
      name_ar: '',
      name_en: '',
      description_ar: '',
      description_en: '',
      price_yer: 50000,
      discount_price_yer: '',
      images: [],
      colors: [{ name_ar: 'أسود', name_en: 'Black', hex: '#181818', has_color: true, is_metallic: false }],
      sizes: [],
      measurements: [],
      is_package: false,
      package_pieces: [],
      stock_status: 'in_stock',
      stock_count: 10,
      featured: false,
      home_tabs: [],
    });
    setProdFormOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProdId(p.id);
    setCatDropdownOpen(false);
    setSizeInput('');
    setMeasurementInput('');
    setProdForm({
      category_id: p.category_id || categories[0]?.id || 0,
      name_ar: p.name_ar,
      name_en: p.name_en,
      description_ar: p.description_ar,
      description_en: p.description_en,
      price_yer: p.price_yer,
      discount_price_yer: p.discount_price_yer ? String(p.discount_price_yer) : '',
      images: p.images || [],
      colors: p.colors || [],
      sizes: p.sizes || [],
      measurements: p.measurements || [],
      is_package: p.is_package,
      package_pieces: p.package_pieces || [],
      stock_status: p.stock_status,
      stock_count: p.stock_count,
      featured: p.featured,
      home_tabs: Array.isArray(p.home_tabs) ? p.home_tabs : [],
    });
    setProdFormOpen(true);
  };

  const submitProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingSizes = sizeInput.trim()
      ? sizeInput.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const pendingMeas = measurementInput.trim()
      ? measurementInput.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const payload = {
      ...prodForm,
      discount_price_yer: prodForm.discount_price_yer ? Number(prodForm.discount_price_yer) : null,
      sizes: Array.from(new Set([...prodForm.sizes, ...pendingSizes])),
      measurements: Array.from(new Set([...prodForm.measurements, ...pendingMeas])),
    };
    const url = editingProdId ? `/api/admin/products/${editingProdId}` : '/api/admin/products';
    const method = editingProdId ? 'PUT' : 'POST';
    const res = await adminFetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setProdFormOpen(false);
      await loadDashboard();
      await refreshBootstrap();
      showToast(t('تم حفظ المنتج بنجاح.', 'Product saved.'));
    }
  };

  const deleteProduct = async (id: number) => {
    if (!confirm(t('هل أنت متأكد من حذف هذا المنتج؟', 'Delete this product?'))) return;
    const res = await adminFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadDashboard();
      await refreshBootstrap();
      showToast(t('تم حذف المنتج.', 'Product deleted.'));
    }
  };

  const executeOrderStatusUpdate = async (orderId: number, status: string, isCustom = false) => {
    // Immediate optimistic UI update so deletion or archive move happens instantaneously
    if (status === 'cancelled') {
      if (isCustom) {
        setCustomOrders((prev) => prev.filter((c) => c.id !== orderId));
      } else {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
      }
      setStats((prev) => ({ ...prev, totalOrders: Math.max(0, prev.totalOrders - 1) }));
    } else {
      if (isCustom) {
        setCustomOrders((prev) => prev.map((c) => (c.id === orderId ? { ...c, status: status as any } : c)));
      } else {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: status as any } : o)));
      }
      if (status === 'completed') {
        setStats((prev) => ({
          ...prev,
          totalOrders: Math.max(0, prev.totalOrders - 1),
          archivedOrders: (prev.archivedOrders || 0) + 1,
        }));
      }
    }

    const endpoint = isCustom
      ? `/api/admin/custom-orders/${orderId}/status`
      : `/api/admin/orders/${orderId}/status`;
    const res = await adminFetch(endpoint, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadDashboard();
      showToast(
        status === 'cancelled'
          ? t('تم إلغاء وحذف الطلب نهائياً وإشعار العميل.', 'Order cancelled and deleted permanently.')
          : t('تم تحديث حالة الطلب وإرسال إشعار فوري للعميل.', 'Order status updated & customer notified live.')
      );
    }
  };

  const updateOrderStatus = async (orderId: number, status: string, isCustom = false, orderNumber = '') => {
    if (status === 'cancelled') {
      setCancelConfirmTarget({ orderId, orderNumber, isCustom });
      return;
    }
    await executeOrderStatusUpdate(orderId, status, isCustom);
  };

  const handleResetSales = async () => {
    const res = await adminFetch('/api/admin/sales/reset', { method: 'POST' });
    if (res.ok) {
      setResetSalesConfirmOpen(false);
      await loadDashboard();
      showToast(t('تمت تصفية عداد المبيعات والعربون بنجاح.', 'Sales & deposits counter cleared.'));
    }
  };

  if (authenticated === null) {
    return <div className="p-16 text-center text-[13px]">{t('جاري التحقق...', 'Checking access...')}</div>;
  }

  if (!authenticated) {
    return (
      <div className="admin-curved min-h-[80vh] flex items-center justify-center px-4">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-8 space-y-6"
        >
          <div className="flex items-center gap-3">
            <SignatureBars height={18} className="text-[#111111] dark:text-[#F2ECE4]" />
            <div>
              <p className="text-[10px] uppercase tracking-[0.24em] text-[#7C4728] dark:text-[#C59B6D]">
                Sovereign Saddle
              </p>
              <h1 className="font-editorial text-2xl font-medium">
                {t('مركز التحكم الإداري', 'Admin Control Center')}
              </h1>
            </div>
          </div>

          {loginError && (
            <div className="border border-[#8B1E24] bg-[#8B1E24]/5 px-3 py-2 text-[12px] text-[#8B1E24]">
              {loginError}
            </div>
          )}

          <div>
            <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
              {t('اسم المستخدم (Username)', 'Admin Username')}
            </label>
            <div className="relative">
              <UserIcon size={15} strokeWidth={1.25} className="absolute top-3.5 start-3 text-[#6D655D]" />
              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="admin"
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] ps-9 pe-3 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
              {t('كلمة المرور السرية', 'Secret Admin Password')}
            </label>
            <div className="relative">
              <Lock size={15} strokeWidth={1.25} className="absolute top-3.5 start-3 text-[#6D655D]" />
              <input
                type="password"
                required
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] ps-9 pe-3 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
              {t('تسمية الجلسة / الجهاز (اختياري)', 'Session / Device Label (Optional)')}
            </label>
            <input
              type="text"
              value={deviceLabelInput}
              onChange={(e) => setDeviceLabelInput(e.target.value)}
              placeholder={t('مثال: جهاز المكتب الرئيسي', 'e.g. Main Office Device')}
              className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2.5 outline-none focus:border-[#7C4728]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest font-medium hover:bg-[#7C4728] transition-colors"
          >
            {t('دخول لوحة التحكم', 'Unlock Dashboard')}
          </button>
        </form>
      </div>
    );
  }

  const activeOrdersOnly = orders.filter((o) => o.status !== 'completed');
  const archivedOrdersOnly = orders.filter((o) => o.status === 'completed');

  const filteredOrders = (orderViewMode === 'archive' ? archivedOrdersOnly : activeOrdersOnly).filter((o) => {
    const matchStatus = orderViewMode === 'archive' || orderStatusFilter === 'all' || o.status === orderStatusFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchQuery =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      o.customer_phone.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const activeCustomOrdersOnly = customOrders.filter((c) => c.status !== 'completed');
  const archivedCustomOrdersOnly = customOrders.filter((c) => c.status === 'completed');
  const visibleCustomOrders = customOrderViewMode === 'archive' ? archivedCustomOrdersOnly : activeCustomOrdersOnly;

  const tabs: { id: AdminTab; ar: string; en: string }[] = [
    { id: 'overview', ar: 'الإحصائيات', en: 'Overview' },
    { id: 'brand', ar: 'الهوية والبنرات', en: 'Brand & Slider' },
    { id: 'categories', ar: 'الأقسام والدوائر', en: 'Categories & Circles' },
    { id: 'products', ar: 'المنتجات والمخزون', en: 'Products & Stock' },
    { id: 'orders', ar: 'الطلبات', en: 'Orders' },
    { id: 'custom_orders', ar: 'الطلبات الخاصة', en: 'Custom Orders' },
    { id: 'coupons', ar: 'الكوبونات', en: 'Coupons' },
    { id: 'reviews', ar: 'إدارة التقييمات والتعليقات', en: 'Reviews Management' },
    { id: 'customers', ar: 'العملاء', en: 'Customers' },
    { id: 'settings', ar: 'إعدادات المتجر والواجهة', en: 'Store & UI Settings' },
  ];

  return (
    <div className="admin-curved max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-12 min-h-[85vh]">
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 end-4 z-50 border border-[#7C4728] bg-[#111111] text-white px-5 py-3 text-[12px] flex items-center gap-2">
          <Check size={15} strokeWidth={1.5} className="text-[#C59B6D]" />
          <span>{toast}</span>
        </div>
      )}

      {/* Confirm Cancel Order Modal */}
      {cancelConfirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] p-6 space-y-5 shadow-xl">
            <div className="space-y-1.5">
              <h3 className="font-editorial text-xl font-semibold text-[#8B1E24]">
                {t('تأكيد إلغاء وحذف الطلب', 'Confirm Order Cancellation')}
              </h3>
              <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] leading-relaxed">
                {t(
                  `هل أنت متأكد من إلغاء وحذف الطلب ${cancelConfirmTarget.orderNumber}؟ سيتم إشعار العميل بإلغاء الطلب.`,
                  `Are you sure you want to cancel order ${cancelConfirmTarget.orderNumber}? The customer will be notified.`
                )}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelConfirmTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] font-medium hover:border-[#111111]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = cancelConfirmTarget;
                  setCancelConfirmTarget(null);
                  await executeOrderStatusUpdate(target.orderId, 'cancelled', target.isCustom);
                }}
                className="px-5 py-2 rounded-xl bg-[#8B1E24] text-white text-[12px] font-medium hover:opacity-90"
              >
                {t('موافق', 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear/Reset Sales Modal */}
      {resetSalesConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] p-6 space-y-5 shadow-xl">
            <div className="space-y-1.5">
              <h3 className="font-editorial text-xl font-semibold text-[#8B1E24]">
                {t('تصفية المبيعات والعربون', 'Clear Sales & Deposits')}
              </h3>
              <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] leading-relaxed">
                {t(
                  'هل أنت متأكد من تصفية مبالغ المبيعات والعربون في الإحصائيات وجعلها صفر؟',
                  'Are you sure you want to reset total sales and deposits to zero?'
                )}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setResetSalesConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] font-medium hover:border-[#111111]"
              >
                {t('إلغاء', 'Cancel')}
              </button>
              <button
                type="button"
                onClick={handleResetSales}
                className="px-5 py-2 rounded-xl bg-[#8B1E24] text-white text-[12px] font-medium hover:opacity-90"
              >
                {t('موافق', 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-6">
        <div className="flex items-center gap-3">
          <SignatureBars height={18} className="text-[#111111] dark:text-[#F2ECE4]" />
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#7C4728] dark:text-[#C59B6D]">
              Sovereign Saddle — Admin
            </p>
            <h1 className="font-editorial text-2xl md:text-3xl font-medium">
              {t('مركز التحكم الشامل', 'Full Control Center')}
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] text-[#8B1E24] self-start sm:self-auto"
        >
          <LogOut size={14} strokeWidth={1.25} />
          <span>{t('تسجيل الخروج', 'Lock Admin')}</span>
        </button>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-8 border-b border-[#E6E1D8] dark:border-[#2E261F]">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`shrink-0 px-4 py-2 text-[12px] rounded-xl border transition-colors ${
              tab === tb.id
                ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
            }`}
          >
            {lang === 'ar' ? tb.ar : tb.en}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW + ACTIVE ADMIN SESSIONS MONITORING */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5">
              <p className="text-[11px] uppercase tracking-wider text-[#5C554E] dark:text-[#A89E93]">
                {t('الطلبات النشطة', 'Active Orders')}
              </p>
              <p className="font-editorial text-3xl font-semibold mt-2">{stats.totalOrders}</p>
            </div>
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5">
              <p className="text-[11px] uppercase tracking-wider text-[#8B1E24]">
                {t('بانتظار دفع العربون', 'Pending Deposit')}
              </p>
              <p className="font-editorial text-3xl font-semibold mt-2 text-[#8B1E24]">{stats.pendingOrders}</p>
            </div>
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5">
              <p className="text-[11px] uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
                {t('قيد التنفيذ والتوصيل', 'In Progress')}
              </p>
              <p className="font-editorial text-3xl font-semibold mt-2 text-[#7C4728] dark:text-[#C59B6D]">{stats.confirmedOrders}</p>
            </div>
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5">
              <p className="text-[11px] uppercase tracking-wider text-[#15803D]">
                {t('الأرشيف (المكتملة)', 'Archived Done')}
              </p>
              <p className="font-editorial text-3xl font-semibold mt-2 text-[#15803D]">{stats.archivedOrders || 0}</p>
            </div>
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
                    {t('المبيعات / العربون', 'Sales / Deposits')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setResetSalesConfirmOpen(true)}
                    className="px-2 py-0.5 rounded-lg border border-[#8B1E24]/50 text-[#8B1E24] text-[10px] font-medium hover:bg-[#8B1E24] hover:text-white transition-colors"
                    title={t('تصفية المبالغ والبدء من الصفر', 'Clear sales & deposits counter')}
                  >
                    {t('تصفية', 'Clear')}
                  </button>
                </div>
                <p className="text-[14px] font-semibold mt-2">{formatPrice(stats.totalSalesYer, 'YER')}</p>
                <p className="text-[11px] text-[#7C4728] dark:text-[#C59B6D] mt-1">
                  {t('عربون:', 'Deposits:')} {formatPrice(stats.totalDepositReceivedYer, 'YER')}
                </p>
              </div>
            </div>
            <div className="border border-[#7C4728] dark:border-[#C59B6D] bg-[#F8F7F4] dark:bg-[#1E1915] p-5 col-span-2 lg:col-span-1">
              <p className="text-[11px] uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
                {t('المتصلون في الإدارة', 'Active Admins')}
              </p>
              <p className="font-editorial text-3xl font-semibold mt-2">{sessions.length}</p>
            </div>
          </div>

          {/* Active Admin Sessions Monitoring & Remote Kick */}
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-4">
              <div className="flex items-center gap-2.5">
                <Monitor size={17} strokeWidth={1.25} className="text-[#7C4728] dark:text-[#C59B6D]" />
                <div>
                  <h2 className="font-editorial text-xl font-medium">
                    {t('مراقبة جلسات الإدارة النشطة', 'Active Admin Sessions')} ({sessions.length})
                  </h2>
                  <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                    {t('إدارة الأجهزة المتصلة حالياً مع إمكانية طرد الجلسات الأخرى فوراً.', 'Monitor live admin devices and terminate other sessions remotely.')}
                  </p>
                </div>
              </div>

              {sessions.some((s) => s.session_id !== currentSessionId) && (
                <button
                  type="button"
                  onClick={() => kickSession('others-all')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#8B1E24] text-[#8B1E24] text-[11px] uppercase tracking-wider font-medium hover:bg-[#8B1E24] hover:text-white transition-colors self-start sm:self-auto"
                >
                  <ShieldAlert size={14} strokeWidth={1.25} />
                  <span>{t('طرد جميع المسؤولين الآخرين', 'Kick All Other Admins')}</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
              {sessions.map((s) => {
                const isSelf = s.session_id === currentSessionId;
                return (
                  <div key={s.session_id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-semibold">{s.admin_name}</span>
                        {isSelf && (
                          <span className="px-2 py-0.5 bg-[#7C4728] text-white text-[10px] font-medium">
                            {t('هذا أنت (جلستك الحالية)', 'This is you (Current Session)')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                        {s.device_info} · IP: {s.ip_address} · {t('الدخول:', 'Login:')} {s.login_time} · {t('آخر نشاط:', 'Active:')} {s.last_active}
                      </p>
                    </div>

                    {isSelf ? (
                      <span className="text-[11px] text-[#5C554E] dark:text-[#A89E93] border border-[#E6E1D8] dark:border-[#2E261F] px-3 py-1.5 select-none">
                        {t('جلستك الحالية', 'Your Session')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => kickSession(s.session_id)}
                        className="px-3.5 py-1.5 bg-[#8B1E24] text-white text-[11px] uppercase tracking-wider hover:opacity-90 self-start sm:self-auto"
                      >
                        {t('طرد / إنهاء الجلسة', 'Kick / End Session')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. BRAND, SLIDER & BANNERS */}
      {tab === 'brand' && adminSettings && (
        <div className="space-y-8">
          {/* Logo & Announcement */}
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 space-y-5">
            <h2 className="font-editorial text-xl font-medium">
              {t('الشعار والشريط الإعلاني العلوي', 'Logo & Top Announcement Bar')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="block text-[11px] uppercase tracking-wider">{t('شعار المتجر', 'Store Logo')}</label>
                <div className="flex items-center gap-4">
                  <img src={adminSettings.logo_url} alt="Logo" className="h-14 w-14 object-contain border border-[#E6E1D8] bg-white p-1" />
                  <label className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6E1D8] dark:border-[#2E261F] cursor-pointer text-[12px]">
                    <Upload size={14} strokeWidth={1.25} />
                    <span>{t('رفع شعار جديد', 'Upload Logo')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const urls = await uploadFiles(e.target.files);
                        if (urls[0]) setAdminSettings({ ...adminSettings, logo_url: urls[0] });
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] uppercase tracking-wider">
                  {t('إظهار الخطوط العمودية المميزة', 'Show Signature Vertical Bars')}
                </label>
                <select
                  value={adminSettings.show_signature_bars}
                  onChange={(e) => setAdminSettings({ ...adminSettings, show_signature_bars: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2"
                >
                  <option value="true">{t('مفعل', 'Enabled')}</option>
                  <option value="false">{t('مخفي', 'Hidden')}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('حالة الشريط الإعلاني', 'Announcement Bar')}</label>
                <select
                  value={adminSettings.announcement_enabled}
                  onChange={(e) => setAdminSettings({ ...adminSettings, announcement_enabled: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2"
                >
                  <option value="true">{t('ظاهر في الموقع', 'Visible')}</option>
                  <option value="false">{t('مخفي', 'Hidden')}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('نص الإعلان (عربي)', 'Announcement (AR)')}</label>
                <input
                  type="text"
                  value={adminSettings.announcement_ar}
                  onChange={(e) => setAdminSettings({ ...adminSettings, announcement_ar: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('نص الإعلان (إنجليزي)', 'Announcement (EN)')}</label>
                <input
                  type="text"
                  value={adminSettings.announcement_en}
                  onChange={(e) => setAdminSettings({ ...adminSettings, announcement_en: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => saveSettings(adminSettings)}
              className="px-6 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
            >
              {t('حفظ إعدادات الهوية', 'Save Brand Settings')}
            </button>
          </div>

          {/* 3 Hero Slides Editor */}
          <div className="space-y-6">
            <h2 className="font-editorial text-2xl font-medium">
              {t('إدارة الشرائح الثلاث للبنر الرئيسي', '3 Hero Slider Banners')}
            </h2>
            {slides.map((slide, idx) => (
              <div key={slide.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
                    {t(`الشريحة رقم #${slide.id}`, `Slide #${slide.id}`)}
                  </span>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E6E1D8] dark:border-[#2E261F] cursor-pointer text-[11px]">
                    <Upload size={13} strokeWidth={1.25} />
                    <span>{t('تغيير الصورة', 'Upload Image')}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const urls = await uploadFiles(e.target.files);
                        if (urls[0]) {
                          setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, image_url: urls[0] } : s)));
                        }
                      }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <img src={slide.image_url} alt="" className="h-40 w-full object-cover border border-[#E6E1D8]" />
                  <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={slide.title_ar}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, title_ar: e.target.value } : s)))
                      }
                      placeholder="العنوان بالعربي"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <input
                      value={slide.title_en}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, title_en: e.target.value } : s)))
                      }
                      placeholder="Title EN"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <input
                      value={slide.subtitle_ar}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, subtitle_ar: e.target.value } : s)))
                      }
                      placeholder="النص الفرعي عربي"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <input
                      value={slide.subtitle_en}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, subtitle_en: e.target.value } : s)))
                      }
                      placeholder="Subtitle EN"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <input
                      value={slide.cta_label_ar}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, cta_label_ar: e.target.value } : s)))
                      }
                      placeholder="نص الزر عربي"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <input
                      value={slide.cta_label_en}
                      onChange={(e) =>
                        setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, cta_label_en: e.target.value } : s)))
                      }
                      placeholder="CTA EN"
                      className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider mb-1 text-[#7C4728] dark:text-[#C59B6D]">
                          {t('وجهة الزر (الصفحة أو القسم)', 'Button Destination Page')}
                        </label>
                        <select
                          value={
                            [
                              '/shop',
                              '/category/special-packages',
                              '/category/horse-gear',
                              '/category/helmets-protection',
                              '/category/equestrian-apparel',
                              '/category/boots-belts',
                              '/category/horse-care',
                              '/custom-order',
                              '/track',
                              '/policy',
                            ].includes(slide.cta_link)
                              ? slide.cta_link
                              : 'custom'
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val !== 'custom') {
                              setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, cta_link: val } : s)));
                            }
                          }}
                          className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                        >
                          <option value="/shop">{t('المتجر الكامل (جميع المنتجات)', 'Full Shop (/shop)')}</option>
                          <option value="/category/special-packages">{t('قسم الباكجات والعروض الخاصة', 'Special Packages')}</option>
                          <option value="/category/horse-gear">{t('قسم معدات الخيل والسروج', 'Horse Gear')}</option>
                          <option value="/category/helmets-protection">{t('قسم الخوذ ومعدات الحماية', 'Helmets & Protection')}</option>
                          <option value="/category/equestrian-apparel">{t('قسم ملابس الفروسية', 'Equestrian Apparel')}</option>
                          <option value="/category/boots-belts">{t('قسم أحذية وأحزمة الفروسية', 'Boots & Belts')}</option>
                          <option value="/category/horse-care">{t('قسم العناية بالخيل', 'Horse Care')}</option>
                          <option value="/custom-order">{t('صفحة الطلب الخاص العالمي', 'Global Custom Order')}</option>
                          <option value="/track">{t('صفحة تتبع الطلب', 'Track Order Page')}</option>
                          <option value="/policy">{t('صفحة السياسات والشروط', 'Policy & Terms')}</option>
                          <option value="custom">{t('رابط مخصص يدوي...', 'Custom URL...')}</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                          {t('الرابط المباشر للزر', 'Direct Button Link')}
                        </label>
                        <input
                          value={slide.cta_link}
                          onChange={(e) =>
                            setSlides((prev) => prev.map((s, i) => (i === idx ? { ...s, cta_link: e.target.value } : s)))
                          }
                          placeholder="/shop"
                          className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveSlide(slide)}
                  className="px-5 py-2 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px] uppercase tracking-wider"
                >
                  {t('حفظ الشريحة', 'Save Slide')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2B. CATEGORIES & CIRCLES MANAGER */}
      {tab === 'categories' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-5 bg-white dark:bg-[#12100E]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-4">
              <div>
                <h2 className="font-editorial text-2xl font-medium">
                  {t('إدارة الأقسام والدوائر', 'Categories & Circles Manager')}
                </h2>
                <p className="text-[12px] text-[#5C554E] dark:text-[#A89E93] mt-0.5">
                  {t(
                    'تحكم في الاسم، الوصف، رقم الترتيب، وصورة الدائرة (WebP Base64) لكل قسم لتظهر بنفس الشكل والمنطق على الجوال واللابتوب.',
                    'Manage name, description, sort order, and WebP Base64 circle image for each collection.'
                  )}
                </p>
              </div>
              <span className="text-[12px] text-[#7C4728] dark:text-[#C59B6D] font-medium">
                {categories.length} {t('أقسام', 'categories')}
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {categories.map((c) => {
                const draft = catDrafts[c.id] || c;
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4]/60 dark:bg-[#1E1915] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={draft.image_url || '/logo.webp'}
                          alt={draft.name_ar}
                          className="h-14 w-14 rounded-full object-cover border border-[#E6E1D8] dark:border-[#2E261F] bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold truncate">{draft.name_ar}</p>
                          <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93] truncate">{draft.name_en}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] cursor-pointer text-[11px] hover:border-[#7C4728]">
                          <Upload size={13} strokeWidth={1.25} />
                          <span>{t('رفع صورة', 'Image')}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const urls = await uploadFiles(e.target.files);
                              if (urls[0]) {
                                setCatDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: { ...draft, image_url: urls[0] },
                                }));
                              }
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(t('هل أنت متأكد من حذف هذا القسم؟', 'Delete this category?'))) return;
                            await adminFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                            await loadDashboard();
                            await refreshBootstrap();
                            showToast(t('تم حذف القسم.', 'Category deleted.'));
                          }}
                          className="p-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] text-[#8B1E24] hover:bg-[#8B1E24] hover:text-white transition-colors"
                          title={t('حذف', 'Delete')}
                        >
                          <Trash2 size={14} strokeWidth={1.25} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <input
                        value={draft.name_ar}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({ ...prev, [c.id]: { ...draft, name_ar: e.target.value } }))
                        }
                        placeholder={t('اسم القسم عربي', 'Name AR')}
                        className="sm:col-span-5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                      />
                      <input
                        value={draft.name_en}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({ ...prev, [c.id]: { ...draft, name_en: e.target.value } }))
                        }
                        placeholder={t('اسم القسم إنجليزي', 'Name EN')}
                        className="sm:col-span-5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                      />
                      <input
                        type="number"
                        value={draft.sort_order}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({
                            ...prev,
                            [c.id]: { ...draft, sort_order: Number(e.target.value) },
                          }))
                        }
                        placeholder={t('الترتيب', 'Order')}
                        className="sm:col-span-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px] text-center"
                      />
                      <input
                        value={draft.description_ar}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({ ...prev, [c.id]: { ...draft, description_ar: e.target.value } }))
                        }
                        placeholder={t('الوصف عربي', 'Description AR')}
                        className="sm:col-span-6 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                      />
                      <input
                        value={draft.description_en}
                        onChange={(e) =>
                          setCatDrafts((prev) => ({ ...prev, [c.id]: { ...draft, description_en: e.target.value } }))
                        }
                        placeholder={t('الوصف إنجليزي', 'Description EN')}
                        className="sm:col-span-6 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminFetch(`/api/admin/categories/${c.id}`, {
                          method: 'PUT',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(draft),
                        });
                        if (res.ok) {
                          await loadDashboard();
                          await refreshBootstrap();
                          showToast(t('تم حفظ تعديلات القسم والدائرة.', 'Category updated.'));
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px] uppercase tracking-wider hover:bg-[#7C4728] transition-colors"
                    >
                      {t('حفظ تعديلات القسم', 'Save Category')}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Add New Category */}
            <div className="rounded-2xl border border-dashed border-[#C59B6D] p-4 space-y-3 bg-[#F8F7F4]/40 dark:bg-[#1E1915]/40">
              <p className="text-[12px] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                {t('إضافة قسم / دائرة جديدة', 'Add New Category Circle')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-2 flex items-center gap-2">
                  <img
                    src={catForm.image_url || '/logo.webp'}
                    alt=""
                    className="h-11 w-11 rounded-full object-cover border border-[#E6E1D8] bg-white shrink-0"
                  />
                  <label className="px-2.5 py-1.5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] cursor-pointer text-[11px] bg-white dark:bg-[#12100E]">
                    <Upload size={13} className="inline me-1" />
                    {t('صورة', 'Img')}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const urls = await uploadFiles(e.target.files);
                        if (urls[0]) setCatForm((prev) => ({ ...prev, image_url: urls[0] }));
                      }}
                    />
                  </label>
                </div>
                <input
                  value={catForm.name_ar}
                  onChange={(e) => setCatForm({ ...catForm, name_ar: e.target.value })}
                  placeholder={t('اسم القسم عربي', 'Name AR')}
                  className="sm:col-span-3 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                />
                <input
                  value={catForm.name_en}
                  onChange={(e) => setCatForm({ ...catForm, name_en: e.target.value })}
                  placeholder={t('اسم القسم إنجليزي', 'Name EN')}
                  className="sm:col-span-3 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                />
                <input
                  type="number"
                  value={catForm.sort_order}
                  onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })}
                  placeholder={t('الترتيب', 'Order')}
                  className="sm:col-span-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px] text-center"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!catForm.name_ar || !catForm.name_en) return;
                    await adminFetch('/api/admin/categories', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(catForm),
                    });
                    setCatForm({
                      name_ar: '',
                      name_en: '',
                      description_ar: '',
                      description_en: '',
                      image_url: '',
                      sort_order: categories.length + 2,
                    });
                    await loadDashboard();
                    await refreshBootstrap();
                    showToast(t('تمت إضافة القسم.', 'Category added.'));
                  }}
                  className="sm:col-span-2 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] px-4 py-2 text-[12px] uppercase tracking-wider"
                >
                  {t('إضافة قسم', 'Add')}
                </button>
                <input
                  value={catForm.description_ar}
                  onChange={(e) => setCatForm({ ...catForm, description_ar: e.target.value })}
                  placeholder={t('الوصف عربي (اختياري)', 'Description AR (Optional)')}
                  className="sm:col-span-6 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                />
                <input
                  value={catForm.description_en}
                  onChange={(e) => setCatForm({ ...catForm, description_en: e.target.value })}
                  placeholder={t('الوصف إنجليزي (اختياري)', 'Description EN (Optional)')}
                  className="sm:col-span-6 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-[12px]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. PRODUCTS & INSTANT STOCK */}
      {tab === 'products' && (
        <div className="space-y-8">
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4]/60 dark:bg-[#1E1915] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] text-[#5C554E] dark:text-[#A89E93]">
              {t('لتعديل صور وأسماء وترتيب الأقسام الـ 6، انتقل إلى تبويب الأقسام والدوائر.', 'Manage circle images, labels & sort order under Categories & Circles tab.')}
            </span>
            <button
              type="button"
              onClick={() => setTab('categories')}
              className="px-4 py-1.5 rounded-xl border border-[#7C4728] text-[#7C4728] dark:text-[#C59B6D] text-[11px] font-medium hover:bg-[#7C4728] hover:text-white transition-colors"
            >
              {t('فتح الأقسام والدوائر', 'Open Categories & Circles')}
            </button>
          </div>

          {/* Products List + Instant Manual Stock Control */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-medium">{t('المنتجات والمخزون الفوري', 'Products & Instant Stock')}</h2>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
              >
                <Plus size={15} strokeWidth={1.25} />
                <span>{t('إضافة منتج', 'Add Product')}</span>
              </button>
            </div>

            <div className="space-y-3">
              {products.map((p) => {
                const draft = stockDrafts[p.id] || { stock_status: p.stock_status, stock_count: p.stock_count };
                return (
                  <div
                    key={p.id}
                    className="border border-[#E6E1D8] dark:border-[#2E261F] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <img src={p.images[0] || '/logo.webp'} alt="" loading="lazy" className="h-16 w-12 object-cover border border-[#E6E1D8]" />
                      <div>
                        <p className="text-[14px] font-medium">{lang === 'ar' ? p.name_ar : p.name_en}</p>
                        <p className="text-[12px] text-[#7C4728] dark:text-[#C59B6D]">
                          {formatPrice(p.discount_price_yer || p.price_yer, 'YER')}
                          {p.is_package && <span className="ms-2 text-[10px] border px-1.5 py-0.5">Package</span>}
                        </p>
                      </div>
                    </div>

                    {/* Instant Stock Control Dropdown + Count + Save */}
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={draft.stock_status}
                        onChange={(e) =>
                          setStockDrafts((prev) => ({
                            ...prev,
                            [p.id]: { ...draft, stock_status: e.target.value },
                          }))
                        }
                        className="border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-2.5 py-1.5 text-[12px]"
                      >
                        <option value="in_stock">{t('متوفر', 'In Stock')}</option>
                        <option value="limited">{t('كمية محدودة', 'Limited Stock')}</option>
                        <option value="out_of_stock">{t('نفدت الكمية', 'Out of Stock')}</option>
                      </select>

                      {draft.stock_status === 'limited' && (
                        <input
                          type="number"
                          min={1}
                          value={draft.stock_count}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [p.id]: { ...draft, stock_count: Number(e.target.value) },
                            }))
                          }
                          className="w-16 border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-2 py-1.5 text-center"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => saveInlineStock(p.id)}
                        className="px-3.5 py-1.5 bg-[#7C4728] text-white text-[11px] uppercase tracking-wider"
                      >
                        {t('حفظ', 'Save')}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-2 border border-[#E6E1D8] dark:border-[#2E261F]"
                        title={t('تعديل', 'Edit')}
                      >
                        <Edit3 size={14} strokeWidth={1.25} />
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteProduct(p.id)}
                        className="p-2 border border-[#E6E1D8] dark:border-[#2E261F] text-[#8B1E24]"
                        title={t('حذف', 'Delete')}
                      >
                        <Trash2 size={14} strokeWidth={1.25} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Product Add/Edit Modal */}
          {prodFormOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
              <form
                onSubmit={submitProduct}
                className="bg-white dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] rounded-2xl w-full max-md:max-w-[92vw] md:max-w-2xl max-md:p-4 md:p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between border-b border-[#E6E1D8] pb-3">
                  <h3 className="font-editorial text-xl">
                    {editingProdId ? t('تعديل المنتج', 'Edit Product') : t('إضافة منتج جديد', 'New Product')}
                  </h3>
                  <button type="button" onClick={() => setProdFormOpen(false)} className="text-[12px] underline">
                    {t('إغلاق', 'Close')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={prodForm.name_ar}
                    onChange={(e) => setProdForm({ ...prodForm, name_ar: e.target.value })}
                    placeholder={t('اسم المنتج عربي', 'Name AR')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                  />
                  <input
                    required
                    value={prodForm.name_en}
                    onChange={(e) => setProdForm({ ...prodForm, name_en: e.target.value })}
                    placeholder={t('اسم المنتج إنجليزي', 'Name EN')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                  />
                  {/* Category Dropdown with Circular Thumbnail */}
                  <div className="relative">
                    {(() => {
                      const activeCat = categories.find((c) => c.id === prodForm.category_id) || categories[0];
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => setCatDropdownOpen((o) => !o)}
                            className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 flex items-center justify-between gap-2 text-[13px]"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <img
                                src={activeCat?.image_url || '/logo.webp'}
                                alt=""
                                className="h-6 w-6 rounded-full object-cover border border-[#E6E1D8] shrink-0"
                              />
                              <span className="truncate">
                                {activeCat ? `${activeCat.name_ar} / ${activeCat.name_en}` : t('اختر القسم', 'Select Category')}
                              </span>
                            </span>
                            <ChevronDown size={15} className="shrink-0 text-[#6D655D]" />
                          </button>
                          {catDropdownOpen && (
                            <div className="absolute z-30 mt-1 w-full max-h-56 overflow-y-auto rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] shadow-lg divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
                              {categories.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    setProdForm({ ...prodForm, category_id: c.id });
                                    setCatDropdownOpen(false);
                                  }}
                                  className={`w-full px-3 py-2 flex items-center gap-2.5 text-start text-[12px] hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915] ${
                                    prodForm.category_id === c.id ? 'bg-[#F8F7F4] dark:bg-[#1E1915] font-semibold' : ''
                                  }`}
                                >
                                  <img
                                    src={c.image_url || '/logo.webp'}
                                    alt={c.name_ar}
                                    className="h-7 w-7 rounded-full object-cover border border-[#E6E1D8] shrink-0"
                                  />
                                  <span className="truncate">
                                    {c.name_ar} / {c.name_en}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                  <input
                    type="number"
                    required
                    value={prodForm.price_yer}
                    onChange={(e) => setProdForm({ ...prodForm, price_yer: Number(e.target.value) })}
                    placeholder={t('السعر باليمني', 'Base Price YER')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                  />
                  <input
                    type="number"
                    value={prodForm.discount_price_yer}
                    onChange={(e) => setProdForm({ ...prodForm, discount_price_yer: e.target.value })}
                    placeholder={t('سعر الخصم (اختياري)', 'Discount Price YER (Optional)')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                  />
                  <div className="flex items-center gap-2 text-[11px] text-[#5C554E] dark:text-[#A89E93] px-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prodForm.featured}
                        onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                        className="accent-[#7C4728]"
                      />
                      <span>{t('عرض في المنتجات المختارة (الرئيسية)', 'Show in Featured (Home)')}</span>
                    </label>
                  </div>

                  {/* Filter Tabs Placement Checkboxes */}
                  <div className="sm:col-span-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4]/70 dark:bg-[#12100E] p-3 space-y-2">
                    <p className="text-[11px] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                      {t('الظهور في تبويبات الصفحة الرئيسية (تحكم مباشر):', 'Display in Homepage Filter Tabs:')}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {homeTabsDraft.map((ht) => {
                        const checked = prodForm.home_tabs.includes(ht.key);
                        return (
                          <label key={ht.key} className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setProdForm((prev) => ({
                                  ...prev,
                                  home_tabs: e.target.checked
                                    ? Array.from(new Set([...prev.home_tabs, ht.key]))
                                    : prev.home_tabs.filter((k) => k !== ht.key),
                                }));
                              }}
                              className="accent-[#7C4728]"
                            />
                            <span>{lang === 'ar' ? ht.label_ar : ht.label_en}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={prodForm.description_ar}
                    onChange={(e) => setProdForm({ ...prodForm, description_ar: e.target.value })}
                    placeholder={t('الوصف عربي', 'Description AR')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 sm:col-span-2"
                  />
                  <textarea
                    rows={2}
                    value={prodForm.description_en}
                    onChange={(e) => setProdForm({ ...prodForm, description_en: e.target.value })}
                    placeholder={t('الوصف إنجليزي', 'Description EN')}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 sm:col-span-2"
                  />
                </div>

                {/* Separate Section 1: Letter Sizes (XS, S, M, L, XL...) */}
                <div className="space-y-2.5 border-t border-[#E6E1D8] dark:border-[#2E261F] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold">
                      {t('1. القياسات (مثل S, M, L, XL — منفصلة واختيارية)', '1. Letter Sizes (e.g. S, M, L, XL — Separate & Optional)')}
                    </span>
                    {prodForm.sizes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setProdForm((prev) => ({ ...prev, sizes: [] }))}
                        className="text-[10px] text-[#8B1E24] underline"
                      >
                        {t('مسح القياسات', 'Clear Sizes')}
                      </button>
                    )}
                  </div>

                  {prodForm.sizes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {prodForm.sizes.map((sz, idx) => (
                        <span
                          key={`${sz}-${idx}`}
                          className="inline-flex items-center gap-1.5 border border-[#7C4728] bg-[#F8F7F4] dark:bg-[#12100E] px-2.5 py-1 text-[11px]"
                        >
                          <span>{sz}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                sizes: prev.sizes.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-[#8B1E24] font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={sizeInput}
                      onChange={(e) => setSizeInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const vals = sizeInput.split(',').map((s) => s.trim()).filter(Boolean);
                          if (vals.length > 0) {
                            setProdForm((prev) => ({ ...prev, sizes: Array.from(new Set([...prev.sizes, ...vals])) }));
                            setSizeInput('');
                          }
                        }
                      }}
                      placeholder={t('أضف قياساً (مثال: S، M، L، XL، XXL، أو Pony/Cob/Full)', 'Add size (e.g. S, M, L, XL or Pony/Cob/Full)')}
                      className="w-full sm:flex-1 min-w-0 border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const vals = sizeInput.split(',').map((s) => s.trim()).filter(Boolean);
                        if (vals.length === 0) return;
                        setProdForm((prev) => ({ ...prev, sizes: Array.from(new Set([...prev.sizes, ...vals])) }));
                        setSizeInput('');
                      }}
                      className="px-4 py-2 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px]"
                    >
                      {t('إضافة قياس', 'Add Size')}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#5C554E] dark:text-[#A89E93]">
                    <span>{t('إدراج سريع:', 'Quick Add:')}</span>
                    {[
                      { label: 'XS - XXL', vals: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
                      { label: t('قياسات الخيل', 'Horse Sizes'), vals: ['Pony', 'Cob', 'Full', 'Extra Full'] },
                    ].map((grp) => (
                      <button
                        key={grp.label}
                        type="button"
                        onClick={() =>
                          setProdForm((prev) => ({
                            ...prev,
                            sizes: Array.from(new Set([...prev.sizes, ...grp.vals])),
                          }))
                        }
                        className="px-2 py-0.5 border border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]"
                      >
                        + {grp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Separate Section 2: Numeric Measurements & Dimensions (38, 17.5", 56 cm...) */}
                <div className="space-y-2.5 border-t border-[#E6E1D8] dark:border-[#2E261F] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold">
                      {t('2. المقاسات والأبعاد الرقمية (مثل 38، 40، 17.5"، 56 سم — منفصلة واختيارية)', '2. Measurements & Dimensions (e.g. 38, 40, 17.5", 56 cm — Separate & Optional)')}
                    </span>
                    {prodForm.measurements.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setProdForm((prev) => ({ ...prev, measurements: [] }))}
                        className="text-[10px] text-[#8B1E24] underline"
                      >
                        {t('مسح المقاسات', 'Clear Measurements')}
                      </button>
                    )}
                  </div>

                  {prodForm.measurements.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {prodForm.measurements.map((m, idx) => (
                        <span
                          key={`${m}-${idx}`}
                          className="inline-flex items-center gap-1.5 border border-[#7C4728] bg-[#F8F7F4] dark:bg-[#12100E] px-2.5 py-1 text-[11px]"
                        >
                          <span>{m}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                measurements: prev.measurements.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-[#8B1E24] font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={measurementInput}
                      onChange={(e) => setMeasurementInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const vals = measurementInput.split(',').map((s) => s.trim()).filter(Boolean);
                          if (vals.length > 0) {
                            setProdForm((prev) => ({
                              ...prev,
                              measurements: Array.from(new Set([...prev.measurements, ...vals])),
                            }));
                            setMeasurementInput('');
                          }
                        }
                      }}
                      placeholder={t('أضف مقاساً أو بُعداً (مثال: 38، 40، 17.5"، 56 سم، 140×160)', 'Add measurement (e.g. 38, 40, 17.5", 56 cm)')}
                      className="w-full sm:flex-1 min-w-0 border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const vals = measurementInput.split(',').map((s) => s.trim()).filter(Boolean);
                        if (vals.length === 0) return;
                        setProdForm((prev) => ({
                          ...prev,
                          measurements: Array.from(new Set([...prev.measurements, ...vals])),
                        }));
                        setMeasurementInput('');
                      }}
                      className="px-4 py-2 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px]"
                    >
                      {t('إضافة مقاس', 'Add Measurement')}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#5C554E] dark:text-[#A89E93]">
                    <span>{t('إدراج سريع:', 'Quick Add:')}</span>
                    {[
                      { label: t('أحذية 36-44', 'Boots 36-44'), vals: ['36', '37', '38', '39', '40', '41', '42', '43', '44'] },
                      { label: t('سروج 16"-18"', 'Saddles 16"-18"'), vals: ['16"', '16.5"', '17"', '17.5"', '18"'] },
                      { label: t('خوذ 52-60', 'Helmets 52-60'), vals: ['52', '54', '56', '58', '60'] },
                    ].map((grp) => (
                      <button
                        key={grp.label}
                        type="button"
                        onClick={() =>
                          setProdForm((prev) => ({
                            ...prev,
                            measurements: Array.from(new Set([...prev.measurements, ...grp.vals])),
                          }))
                        }
                        className="px-2 py-0.5 border border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]"
                      >
                        + {grp.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi Image Upload */}
                <div className="space-y-2 border-t border-[#E6E1D8] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-medium">{t('صور المنتج', 'Product Images')}</span>
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E6E1D8] cursor-pointer text-[11px]">
                      <Upload size={13} strokeWidth={1.25} />
                      <span>{t('رفع صور', 'Upload Images')}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const urls = await uploadFiles(e.target.files);
                          setProdForm((prev) => ({ ...prev, images: [...prev.images, ...urls] }));
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {prodForm.images.map((url, idx) => (
                      <div key={idx} className="relative h-16 w-14 border border-[#E6E1D8]">
                        <img src={url} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setProdForm((prev) => ({
                              ...prev,
                              images: prev.images.filter((_, i) => i !== idx),
                            }))
                          }
                          className="absolute -top-1 -end-1 bg-[#8B1E24] text-white h-4 w-4 text-[10px]"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Advanced Color Variant System (Hex + Presets + Matte/Metallic Gloss + Per-Color Image) */}
                <div className="space-y-3 border-t border-[#E6E1D8] dark:border-[#2E261F] pt-3">
                  <span className="text-[12px] font-semibold">
                    {t('الألوان المتاحة وربط الصور واللمعة', 'Color Variants, Metallic Finish & Linked Images')}
                  </span>

                  {/* Added Colors List */}
                  <div className="space-y-2">
                    {prodForm.colors.map((c, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 border border-[#E6E1D8] dark:border-[#2E261F] px-3 py-2 text-[11px]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-5 w-5 rounded-full border border-[#E6E1D8] shrink-0"
                            style={getSwatchStyle(c)}
                          />
                          <div>
                            <span className="font-medium">
                              {formatColorLabel(c, lang)}
                            </span>
                            <span className="ms-2 px-1.5 py-0.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[10px]">
                              {c.has_color === false
                                ? t('لمعة بدون لون', 'Shimmer Only')
                                : c.is_metallic
                                ? t('لون + لمعة', 'Color + Shimmer')
                                : t('لون بدون لمعة', 'Color Only')}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {c.image_url && (
                            <img src={c.image_url} alt="" className="h-8 w-6 object-cover border border-[#E6E1D8]" />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                colors: prev.colors.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-[#8B1E24] px-1"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Color Presets (Color Only, Color + Shimmer, Shimmer Without Color) */}
                  <div className="space-y-1.5">
                    <span className="block text-[10px] uppercase tracking-wider text-[#5C554E] dark:text-[#A89E93]">
                      {t('خيارات جاهزة سريعة (لون، لون + لمعة، لمعة فقط)', 'Quick Presets (Color, Color + Shimmer, Shimmer Only)')}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_COLORS.map((preset) => (
                        <button
                          key={preset.name_en}
                          type="button"
                          title={lang === 'ar' ? preset.name_ar : preset.name_en}
                          onClick={() =>
                            setNewColor((prev) => ({
                              ...prev,
                              name_ar: preset.name_ar,
                              name_en: preset.name_en,
                              hex: preset.hex,
                              has_color: preset.has_color,
                              is_metallic: preset.is_metallic,
                              shimmer_hex: preset.shimmer_hex || prev.shimmer_hex || '#D4AF37',
                            }))
                          }
                          className="inline-flex items-center gap-1 border border-[#E6E1D8] dark:border-[#2E261F] px-2 py-1 text-[10px] hover:border-[#7C4728]"
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-[#E6E1D8]"
                            style={getSwatchStyle(preset)}
                          />
                          <span>{lang === 'ar' ? preset.name_ar : preset.name_en}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Color + Optional Shimmer Builder Controls */}
                  <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#12100E] p-3 space-y-3">
                    {/* Independent Toggles: Has Base Color & Optional Shimmer */}
                    <div className="flex flex-wrap items-center gap-4 text-[11px]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newColor.has_color !== false}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setNewColor((prev) => ({
                              ...prev,
                              has_color: checked,
                              is_metallic: !checked ? true : prev.is_metallic,
                            }));
                          }}
                          className="accent-[#7C4728]"
                        />
                        <span>{t('إضافة لون أساسي (يمكن إلغاؤه للمعة فقط)', 'Include Base Color (uncheck for Shimmer Only)')}</span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(newColor.is_metallic)}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setNewColor((prev) => ({
                              ...prev,
                              is_metallic: checked,
                              has_color: !checked ? true : prev.has_color,
                            }));
                          }}
                          className="accent-[#7C4728]"
                        />
                        <span>{t('إضافة لمعة (اختياري)', 'Add Shimmer / Gloss (Optional)')}</span>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {newColor.has_color !== false && (
                        <input
                          type="color"
                          value={newColor.hex}
                          onChange={(e) => setNewColor({ ...newColor, hex: e.target.value })}
                          title={t('اختر اللون الأساسي', 'Base Color')}
                          className="h-9 w-11 border border-[#E6E1D8]"
                        />
                      )}
                      <span
                        className="h-8 w-8 rounded-full border border-[#E6E1D8] shrink-0"
                        style={getSwatchStyle(newColor)}
                        title={t('معاينة النتيجة النهائية', 'Final Swatch Preview')}
                      />
                      <input
                        value={newColor.name_ar}
                        onChange={(e) => setNewColor({ ...newColor, name_ar: e.target.value })}
                        placeholder={
                          newColor.has_color === false
                            ? t('اسم اللمعة عربي (مثال: لمعة ذهبية بدون لون)', 'Shimmer Name AR')
                            : t('اسم اللون عربي (مثال: أسود بلمعة ذهبية)', 'Color AR')
                        }
                        className="border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] px-2.5 py-1.5 flex-1 min-w-[140px]"
                      />
                      <input
                        value={newColor.name_en}
                        onChange={(e) => setNewColor({ ...newColor, name_en: e.target.value })}
                        placeholder={t('الاسم إنجليزي (اختياري)', 'Name EN')}
                        className="border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] px-2.5 py-1.5 flex-1 min-w-[140px]"
                      />
                    </div>

                    {/* Optional Shimmer Tone Picker */}
                    {newColor.is_metallic && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E6E1D8] dark:border-[#2E261F]">
                        <span className="text-[11px] text-[#7C4728] dark:text-[#C59B6D] font-medium">
                          {t('لون اللمعة:', 'Shimmer Tone:')}
                        </span>
                        <input
                          type="color"
                          value={newColor.shimmer_hex || '#D4AF37'}
                          onChange={(e) => setNewColor({ ...newColor, shimmer_hex: e.target.value })}
                          className="h-7 w-9 border border-[#E6E1D8]"
                        />
                        {SHIMMER_PRESETS.map((sp) => (
                          <button
                            key={sp.name_en}
                            type="button"
                            onClick={() => setNewColor((prev) => ({ ...prev, shimmer_hex: sp.hex }))}
                            className={`inline-flex items-center gap-1 px-2 py-1 border text-[10px] ${
                              newColor.shimmer_hex === sp.hex
                                ? 'border-[#7C4728] bg-white dark:bg-[#1E1915]'
                                : 'border-[#E6E1D8] dark:border-[#2E261F]'
                            }`}
                          >
                            <span
                              className="h-3 w-3 rounded-full border border-[#E6E1D8]"
                              style={{ backgroundColor: sp.hex }}
                            />
                            <span>{lang === 'ar' ? sp.name_ar : sp.name_en}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Linked Color Image: Upload or Pick from Product Gallery */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] cursor-pointer text-[11px]">
                        <Upload size={12} strokeWidth={1.25} />
                        <span>{t('رفع صورة خاصة بهذا الخيار', 'Upload Variant Image')}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const urls = await uploadFiles(e.target.files);
                            if (urls[0]) setNewColor((prev) => ({ ...prev, image_url: urls[0] }));
                          }}
                        />
                      </label>
                      {prodForm.images.length > 0 && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-[#5C554E]">{t('أو اختر:', 'Or pick:')}</span>
                          {prodForm.images.map((imgUrl, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => setNewColor((prev) => ({ ...prev, image_url: imgUrl }))}
                              className={`h-8 w-6 border overflow-hidden ${
                                newColor.image_url === imgUrl ? 'border-[#7C4728] ring-1 ring-[#7C4728]' : 'border-[#E6E1D8]'
                              }`}
                            >
                              <img src={imgUrl} alt="" className="h-full w-full object-cover" />
                            </button>
                          ))}
                        </div>
                      )}
                      {newColor.image_url && (
                        <img src={newColor.image_url} alt="" className="h-8 w-6 object-cover border border-[#7C4728]" />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const hasCol = newColor.has_color !== false;
                          const isMet = Boolean(newColor.is_metallic);
                          if (!hasCol && !isMet) return;
                          const fallbackAr = !hasCol ? 'لمعة شفافة' : 'لون مخصص';
                          const fallbackEn = !hasCol ? 'Clear Shimmer' : 'Custom Color';
                          const itemToAdd: ProductColor = {
                            ...newColor,
                            name_ar: newColor.name_ar.trim() || fallbackAr,
                            name_en: newColor.name_en.trim() || newColor.name_ar.trim() || fallbackEn,
                          };
                          setProdForm((prev) => ({ ...prev, colors: [...prev.colors, itemToAdd] }));
                          setNewColor({
                            name_ar: '',
                            name_en: '',
                            hex: '#181818',
                            has_color: true,
                            is_metallic: false,
                            shimmer_hex: '#D4AF37',
                            image_url: '',
                          });
                        }}
                        className="ms-auto px-4 py-1.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px]"
                      >
                        {t('إضافة الخيار', 'Add Variant')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Multi-size Package Toggle */}
                <div className="space-y-2 border-t border-[#E6E1D8] pt-3">
                  <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodForm.is_package}
                      onChange={(e) => setProdForm({ ...prodForm, is_package: e.target.checked })}
                    />
                    <span>{t('تفعيل خيار "باكج متعدد المقاسات"', 'Enable Multi-Size Package')}</span>
                  </label>
                  {prodForm.is_package && (
                    <div className="space-y-2 pt-2">
                      {prodForm.package_pieces.map((pc, idx) => (
                        <div key={idx} className="flex items-center justify-between border px-3 py-1.5 text-[11px]">
                          <span>
                            {pc.label_ar} ({pc.options.join(', ')})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((prev) => ({
                                ...prev,
                                package_pieces: prev.package_pieces.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-[#8B1E24]"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          value={newPiece.label_ar}
                          onChange={(e) => setNewPiece({ ...newPiece, label_ar: e.target.value })}
                          placeholder={t('القطعة عربي (مقاس الخوذة)', 'Piece AR')}
                          className="border px-2 py-1.5 bg-transparent"
                        />
                        <input
                          value={newPiece.label_en}
                          onChange={(e) => setNewPiece({ ...newPiece, label_en: e.target.value })}
                          placeholder={t('القطعة إنجليزي', 'Piece EN')}
                          className="border px-2 py-1.5 bg-transparent"
                        />
                        <input
                          value={newPiece.optionsText}
                          onChange={(e) => setNewPiece({ ...newPiece, optionsText: e.target.value })}
                          placeholder={t('اكتب أي مقاسات مفصولة بفاصلة (مثال: 38, 39, 40)', 'Any sizes comma-separated (e.g. 38, 39, 40)')}
                          className="border px-2 py-1.5 bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newPiece.label_ar) return;
                            setProdForm((prev) => ({
                              ...prev,
                              package_pieces: [
                                ...prev.package_pieces,
                                {
                                  key: `p-${Date.now()}`,
                                  label_ar: newPiece.label_ar,
                                  label_en: newPiece.label_en || newPiece.label_ar,
                                  options: newPiece.optionsText.split(',').map((s) => s.trim()).filter(Boolean),
                                },
                              ],
                            }));
                            setNewPiece({ label_ar: '', label_en: '', optionsText: '' });
                          }}
                          className="border border-[#111111] text-[11px] py-1.5"
                        >
                          {t('إضافة قطعة', 'Add Piece')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest"
                >
                  {t('حفظ المنتج', 'Save Product')}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 4. REGULAR ORDERS (ACTIVE + ARCHIVE) */}
      {tab === 'orders' && (
        <div className="space-y-5">
          {/* Active vs Completed Archive Sub-tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
            <button
              type="button"
              onClick={() => setOrderViewMode('active')}
              className={`px-4 py-2 rounded-xl text-[12px] font-medium border transition-colors ${
                orderViewMode === 'active'
                  ? 'border-[#7C4728] bg-[#7C4728] text-white'
                  : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
              }`}
            >
              {t('الطلبات النشطة', 'Active Orders')} ({activeOrdersOnly.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderViewMode('archive')}
              className={`px-4 py-2 rounded-xl text-[12px] font-medium border transition-colors ${
                orderViewMode === 'archive'
                  ? 'border-[#15803D] bg-[#15803D] text-white'
                  : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#15803D]'
              }`}
            >
              {t('أرشيف الطلبات المكتملة', 'Completed Archive')} ({archivedOrdersOnly.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search size={15} strokeWidth={1.25} className="absolute top-3 start-3 text-[#6D655D]" />
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={t('بحث برقم الطلب، الاسم، أو الجوال...', 'Search order #, customer, phone...')}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent ps-9 pe-3 py-2"
              />
            </div>
            {orderViewMode === 'active' && (
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2"
              >
                <option value="all">{t('جميع الحالات النشطة', 'All Active Statuses')}</option>
                <option value="pending_payment">{t('بانتظار دفع العربون', 'Awaiting Deposit Payment')}</option>
                <option value="confirmed_deposit">{t('تم تأكيد الحجز', 'Booking Confirmed')}</option>
                <option value="shipped">{t('تم الشحن', 'Shipped')}</option>
                <option value="out_for_delivery">{t('جاري التوصيل', 'Out for Delivery')}</option>
                <option value="cancelled">{t('ملغي', 'Cancelled')}</option>
              </select>
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-10 text-center text-[13px] text-[#5C554E] dark:text-[#A89E93]">
              {orderViewMode === 'archive'
                ? t('لا توجد طلبات مكتملة في الأرشيف بعد.', 'No completed orders in archive yet.')
                : t('لا توجد طلبات نشطة مطابقة.', 'No matching active orders.')}
            </div>
          ) : null}

          <div className="space-y-4">
            {filteredOrders.map((o) => {
              const phoneClean = o.customer_phone.replace(/\D/g, '');
              const waLink = `https://wa.me/${phoneClean.startsWith('967') ? phoneClean : `967${phoneClean}`}`;
              return (
                <div key={o.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-editorial text-xl font-semibold">{o.order_number}</span>
                      <span className="text-[13px] font-medium">{o.customer_name}</span>
                      <span className="text-[12px] text-[#5C554E]">{o.customer_phone}</span>
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#15803D] text-white text-[11px]"
                      >
                        <MessageCircle size={12} strokeWidth={1.5} />
                        <span>{t('واتساب العميل', 'WhatsApp')}</span>
                      </a>
                    </div>

                    <select
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value, false, o.order_number)}
                      className="border border-[#7C4728] bg-white dark:bg-[#12100E] px-3 py-1.5 text-[12px]"
                    >
                      <option value="pending_payment">{t('بانتظار دفع العربون', 'Awaiting Deposit Payment')}</option>
                      <option value="confirmed_deposit">{t('تم تأكيد الحجز', 'Booking Confirmed')}</option>
                      <option value="shipped">{t('تم الشحن', 'Shipped')}</option>
                      <option value="out_for_delivery">{t('جاري التوصيل', 'Out for Delivery')}</option>
                      <option value="completed">{t('مكتمل (نقل للأرشيف)', 'Completed (Archive)')}</option>
                      <option value="cancelled">{t('ملغي', 'Cancelled')}</option>
                    </select>
                  </div>

                  <div className="text-[12px] space-y-1 text-[#5C554E] dark:text-[#A89E93]">
                    <p>
                      {o.city_name_ar} — {o.address}
                    </p>
                    {o.items.map((it, i) => (
                      <p key={i} className="text-[#111111] dark:text-[#F2ECE4]">
                        • {it.name_ar} × {it.quantity} {it.size ? `(${it.size})` : ''}{' '}
                        {it.color ? `[${it.color.name_ar}]` : ''}
                      </p>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-4 pt-2 text-[12px] font-medium">
                    <span>
                      {t('الإجمالي:', 'Total:')} {formatPrice(o.total_yer, o.currency)}
                    </span>
                    <span className="text-[#7C4728] dark:text-[#C59B6D]">
                      {t('العربون 50%:', '50% Deposit:')} {formatPrice(o.deposit_yer, o.currency)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. GLOBAL CUSTOM ORDERS */}
      {tab === 'custom_orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-editorial text-2xl font-medium">
              {t('الطلبات الخاصة من المواقع العالمية', 'Global Custom Orders')}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCustomOrderViewMode('active')}
                className={`px-3.5 py-1.5 rounded-xl text-[12px] border ${
                  customOrderViewMode === 'active'
                    ? 'border-[#7C4728] bg-[#7C4728] text-white'
                    : 'border-[#E6E1D8] dark:border-[#2E261F]'
                }`}
              >
                {t('النشطة', 'Active')} ({activeCustomOrdersOnly.length})
              </button>
              <button
                type="button"
                onClick={() => setCustomOrderViewMode('archive')}
                className={`px-3.5 py-1.5 rounded-xl text-[12px] border ${
                  customOrderViewMode === 'archive'
                    ? 'border-[#15803D] bg-[#15803D] text-white'
                    : 'border-[#E6E1D8] dark:border-[#2E261F]'
                }`}
              >
                {t('الأرشيف (المكتملة)', 'Archive')} ({archivedCustomOrdersOnly.length})
              </button>
            </div>
          </div>

          {visibleCustomOrders.length === 0 ? (
            <p className="text-[13px] text-[#5C554E]">{t('لا توجد طلبات في هذا القسم حالياً.', 'No custom orders in this view.')}</p>
          ) : (
            visibleCustomOrders.map((c) => {
              const phoneClean = c.customer_phone.replace(/\D/g, '');
              const waLink = `https://wa.me/${phoneClean.startsWith('967') ? phoneClean : `967${phoneClean}`}`;
              return (
                <div key={c.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-editorial text-xl font-semibold">{c.order_number}</span>
                      <span className="text-[14px] font-medium">{c.product_name}</span>
                      <span className="text-[12px] text-[#5C554E]">
                        {c.customer_name} ({c.customer_phone})
                      </span>
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#15803D] text-white text-[11px]"
                      >
                        <MessageCircle size={12} strokeWidth={1.5} />
                        <span>{t('واتساب', 'WhatsApp')}</span>
                      </a>
                    </div>

                    <select
                      value={c.status}
                      onChange={(e) => updateOrderStatus(c.id, e.target.value, true, c.order_number)}
                      className="border border-[#7C4728] bg-white dark:bg-[#12100E] px-3 py-1.5 text-[12px]"
                    >
                      <option value="pending_payment">{t('بانتظار دفع العربون', 'Awaiting Deposit Payment')}</option>
                      <option value="confirmed_deposit">{t('تم تأكيد الحجز', 'Booking Confirmed')}</option>
                      <option value="shipped">{t('تم الشحن', 'Shipped')}</option>
                      <option value="out_for_delivery">{t('جاري التوصيل', 'Out for Delivery')}</option>
                      <option value="completed">{t('مكتمل (نقل للأرشيف)', 'Completed (Archive)')}</option>
                      <option value="cancelled">{t('ملغي', 'Cancelled')}</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[12px]">
                    <a
                      href={c.product_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#7C4728] dark:text-[#C59B6D] underline break-all"
                    >
                      <span>{c.product_url}</span>
                      <ExternalLink size={12} />
                    </a>
                    {c.color_size && <span>{t('المواصفات:', 'Spec:')} {c.color_size}</span>}
                    {c.image_url && (
                      <a href={c.image_url} target="_blank" rel="noreferrer" className="underline">
                        {t('عرض الصورة المرفقة', 'View Attached Image')}
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 6. SMART COUPONS */}
      {tab === 'coupons' && (
        <div className="space-y-8">
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-4">
            <h2 className="font-editorial text-xl font-medium">{t('إنشاء كوبون خصم ذكي', 'Create Smart Coupon')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                placeholder="CODE (SOV20)"
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 uppercase"
              />
              <select
                value={couponForm.discount_type}
                onChange={(e) => setCouponForm({ ...couponForm, discount_type: e.target.value })}
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2"
              >
                <option value="percent">{t('نسبة مئوية %', 'Percent %')}</option>
                <option value="fixed">{t('مبلغ ثابت (ر.ي)', 'Fixed YER')}</option>
              </select>
              <input
                type="number"
                value={couponForm.discount_value}
                onChange={(e) => setCouponForm({ ...couponForm, discount_value: e.target.value })}
                placeholder={t('القيمة', 'Value')}
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
              />
              <input
                type="number"
                value={couponForm.max_uses}
                onChange={(e) => setCouponForm({ ...couponForm, max_uses: e.target.value })}
                placeholder={t('الحد الأقصى للأشخاص', 'Max Uses')}
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
              />
              <input
                type="date"
                value={couponForm.expires_at}
                onChange={(e) => setCouponForm({ ...couponForm, expires_at: e.target.value })}
                className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/admin/coupons', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  credentials: 'include',
                  body: JSON.stringify(couponForm),
                });
                setCouponForm({ code: '', discount_type: 'percent', discount_value: '10', max_uses: '20', expires_at: '2027-12-31' });
                await loadDashboard();
                showToast(t('تم إنشاء الكوبون.', 'Coupon created.'));
              }}
              className="px-6 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
            >
              {t('إنشاء الكوبون', 'Create Coupon')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coupons.map((cp) => (
              <div key={cp.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-4 flex items-center justify-between">
                <div>
                  <p className="font-mono font-semibold text-[15px]">{cp.code}</p>
                  <p className="text-[12px] text-[#7C4728] dark:text-[#C59B6D]">
                    {cp.discount_type === 'percent' ? `${cp.discount_value}%` : formatPrice(cp.discount_value, 'YER')}
                  </p>
                  <p className="text-[11px] text-[#5C554E] mt-1">
                    {t('الاستخدام:', 'Used:')} {cp.used_count} / {cp.max_uses} • {cp.is_active ? t('نشط', 'Active') : t('مغلق', 'Closed')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/admin/coupons/${cp.id}`, { method: 'DELETE', credentials: 'include' });
                    await loadDashboard();
                  }}
                  className="text-[#8B1E24] p-1"
                >
                  <Trash2 size={15} strokeWidth={1.25} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. STORE & UI SETTINGS */}
      {tab === 'settings' && adminSettings && (
        <div className="space-y-8">
          {/* Home Filter Tabs & Homepage Copy Control */}
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-6 space-y-5 bg-white dark:bg-[#12100E]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
              <div>
                <h2 className="font-editorial text-xl font-medium">
                  {t('تبويبات الفلترة الأربعة ونصوص الصفحة الرئيسية', 'Filter Tabs & Homepage Texts')}
                </h2>
                <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93] mt-0.5">
                  {t(
                    'عدّل تسميات التبويبات وترتيبها، بالإضافة إلى عناوين ونصوص الصفحة الرئيسية المحفوظة في Neon.',
                    'Customize the 4 filter tab labels/order and all primary storefront headings stored in Neon.'
                  )}
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-[12px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={adminSettings.home_auto_filter_enabled !== 'false'}
                  onChange={(e) =>
                    setAdminSettings({
                      ...adminSettings,
                      home_auto_filter_enabled: e.target.checked ? 'true' : 'false',
                    })
                  }
                  className="accent-[#7C4728]"
                />
                <span>{t('تفعيل الفلترة التلقائية الذكية كخيار إضافي', 'Smart Auto-Filter Fallback')}</span>
              </label>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] uppercase tracking-wider font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                {t('تسمية وترتيب التبويبات الأربعة', '4 Filter Tabs Order & Labels')}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {homeTabsDraft.map((ht, idx) => (
                  <div
                    key={ht.key}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4]/60 dark:bg-[#1E1915] p-3 flex items-center gap-2"
                  >
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          if (idx === 0) return;
                          const next = [...homeTabsDraft];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          setHomeTabsDraft(next);
                          setAdminSettings({ ...adminSettings, home_tabs_config: JSON.stringify(next) });
                        }}
                        className="p-1 rounded-lg border border-[#E6E1D8] dark:border-[#2E261F] disabled:opacity-30"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === homeTabsDraft.length - 1}
                        onClick={() => {
                          if (idx === homeTabsDraft.length - 1) return;
                          const next = [...homeTabsDraft];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          setHomeTabsDraft(next);
                          setAdminSettings({ ...adminSettings, home_tabs_config: JSON.stringify(next) });
                        }}
                        className="p-1 rounded-lg border border-[#E6E1D8] dark:border-[#2E261F] disabled:opacity-30"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-2">
                      <input
                        value={ht.label_ar}
                        onChange={(e) => {
                          const next = homeTabsDraft.map((item, i) =>
                            i === idx ? { ...item, label_ar: e.target.value } : item
                          );
                          setHomeTabsDraft(next);
                          setAdminSettings({ ...adminSettings, home_tabs_config: JSON.stringify(next) });
                        }}
                        placeholder={t('التسمية عربي', 'Label AR')}
                        className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-2.5 py-1.5 text-[12px]"
                      />
                      <input
                        value={ht.label_en}
                        onChange={(e) => {
                          const next = homeTabsDraft.map((item, i) =>
                            i === idx ? { ...item, label_en: e.target.value } : item
                          );
                          setHomeTabsDraft(next);
                          setAdminSettings({ ...adminSettings, home_tabs_config: JSON.stringify(next) });
                        }}
                        placeholder={t('التسمية إنجليزي', 'Label EN')}
                        className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-2.5 py-1.5 text-[12px]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E6E1D8] dark:border-[#2E261F]">
              <div>
                <label className="block text-[11px] mb-1">{t('وسم الدار التعريفي (عربي)', 'Brand Eyebrow (AR)')}</label>
                <input
                  value={adminSettings.home_brand_eyebrow_ar || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_eyebrow_ar: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('وسم الدار التعريفي (إنجليزي)', 'Brand Eyebrow (EN)')}</label>
                <input
                  value={adminSettings.home_brand_eyebrow_en || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_eyebrow_en: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('العنوان الرئيسي للدار (عربي)', 'Home Main Heading (AR)')}</label>
                <input
                  value={adminSettings.home_brand_title_ar || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_title_ar: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('العنوان الرئيسي للدار (إنجليزي)', 'Home Main Heading (EN)')}</label>
                <input
                  value={adminSettings.home_brand_title_en || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_title_en: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('نبذة الدار (عربي)', 'Brand Intro (AR)')}</label>
                <textarea
                  rows={2}
                  value={adminSettings.home_brand_desc_ar || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_desc_ar: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('نبذة الدار (إنجليزي)', 'Brand Intro (EN)')}</label>
                <textarea
                  rows={2}
                  value={adminSettings.home_brand_desc_en || ''}
                  onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_desc_en: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('زر تصفح المتجر (عربي / إنجليزي)', 'Explore Shop Button (AR / EN)')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={adminSettings.home_brand_cta_ar || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_cta_ar: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                  <input
                    value={adminSettings.home_brand_cta_en || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_brand_cta_en: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('عنوان قسم الأقسام (عربي / إنجليزي)', 'Categories Title (AR / EN)')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={adminSettings.home_categories_title_ar || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_categories_title_ar: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                  <input
                    value={adminSettings.home_categories_title_en || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_categories_title_en: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('وسم المختارات (عربي / إنجليزي)', 'Featured Eyebrow (AR / EN)')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={adminSettings.home_featured_eyebrow_ar || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_featured_eyebrow_ar: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                  <input
                    value={adminSettings.home_featured_eyebrow_en || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_featured_eyebrow_en: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] mb-1">{t('عنوان المختارات (عربي / إنجليزي)', 'Featured Heading (AR / EN)')}</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={adminSettings.home_featured_title_ar || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_featured_title_ar: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                  <input
                    value={adminSettings.home_featured_title_en || ''}
                    onChange={(e) => setAdminSettings({ ...adminSettings, home_featured_title_en: e.target.value })}
                    className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-[12px]"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                saveSettings({
                  ...adminSettings,
                  home_tabs_config: JSON.stringify(homeTabsDraft),
                })
              }
              className="px-6 py-2.5 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
            >
              {t('حفظ التبويبات ونصوص الواجهة', 'Save Tabs & Storefront Copy')}
            </button>
          </div>

          {/* Exchange Rates (SAR & USD), WhatsApp, Instagram & Admin Credentials */}
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-6 space-y-4">
            <h2 className="font-editorial text-xl font-medium">
              {t('أسعار الصرف، التواصل والأمان', 'Exchange Rates, Contact & Security')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('سعر 1 ريال سعودي مقابل اليمني', '1 SAR to YER Rate')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={adminSettings.sar_rate}
                  onChange={(e) => setAdminSettings({ ...adminSettings, sar_rate: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('سعر 1 دولار أمريكي مقابل اليمني', '1 USD to YER Rate')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={adminSettings.usd_rate || '530'}
                  onChange={(e) => setAdminSettings({ ...adminSettings, usd_rate: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('رقم الواتساب الرسمي', 'WhatsApp Number')}
                </label>
                <input
                  value={adminSettings.whatsapp_number}
                  onChange={(e) => setAdminSettings({ ...adminSettings, whatsapp_number: e.target.value })}
                  placeholder="967778998833"
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('حساب أو رابط الإنستقرام', 'Instagram Username / URL')}
                </label>
                <input
                  value={adminSettings.instagram_url}
                  onChange={(e) => setAdminSettings({ ...adminSettings, instagram_url: e.target.value })}
                  placeholder="https://instagram.com/sov_sdl أو @sov_sdl"
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('تعديل اسم مستخدم لوحة التحكم', 'Admin Username')}
                </label>
                <input
                  type="text"
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">
                  {t('تغيير كلمة مرور لوحة التحكم', 'New Admin Password (Optional)')}
                </label>
                <input
                  type="password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('شروط الحجز (عربي)', 'Booking Terms (AR)')}</label>
                <textarea
                  rows={5}
                  value={adminSettings.booking_terms_ar}
                  onChange={(e) => setAdminSettings({ ...adminSettings, booking_terms_ar: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('شروط الحجز (إنجليزي)', 'Booking Terms (EN)')}</label>
                <textarea
                  rows={5}
                  value={adminSettings.booking_terms_en}
                  onChange={(e) => setAdminSettings({ ...adminSettings, booking_terms_en: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('سياسة الاستيراد والطلب الخاص (عربي)', 'Import Policy (AR)')}</label>
                <textarea
                  rows={5}
                  value={adminSettings.import_policy_ar}
                  onChange={(e) => setAdminSettings({ ...adminSettings, import_policy_ar: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1">{t('سياسة الاستيراد والطلب الخاص (إنجليزي)', 'Import Policy (EN)')}</label>
                <textarea
                  rows={5}
                  value={adminSettings.import_policy_en}
                  onChange={(e) => setAdminSettings({ ...adminSettings, import_policy_en: e.target.value })}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                saveSettings({
                  ...adminSettings,
                  new_admin_username: newAdminUsername.trim() || undefined,
                  new_admin_password: newAdminPassword || undefined,
                });
                setNewAdminPassword('');
              }}
              className="px-6 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
            >
              {t('حفظ جميع الإعدادات والسياسات', 'Save All Settings')}
            </button>
          </div>

          {/* Delivery Cities */}
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 space-y-4">
            <h2 className="font-editorial text-xl font-medium">{t('أسعار التوصيل حسب المدينة', 'Delivery Cities & Fees')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {cities.map((ct) => (
                <div key={ct.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-medium">{ct.name_ar} / {ct.name_en}</p>
                    <p className="text-[12px] text-[#7C4728] dark:text-[#C59B6D]">{formatPrice(ct.fee_yer, 'YER')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/cities/${ct.id}`, { method: 'DELETE', credentials: 'include' });
                      await loadDashboard();
                      await refreshBootstrap();
                    }}
                    className="text-[#8B1E24]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
              <input
                value={cityForm.name_ar}
                onChange={(e) => setCityForm({ ...cityForm, name_ar: e.target.value })}
                placeholder={t('المدينة عربي', 'City AR')}
                className="border px-3 py-2 bg-transparent"
              />
              <input
                value={cityForm.name_en}
                onChange={(e) => setCityForm({ ...cityForm, name_en: e.target.value })}
                placeholder={t('المدينة إنجليزي', 'City EN')}
                className="border px-3 py-2 bg-transparent"
              />
              <input
                type="number"
                value={cityForm.fee_yer}
                onChange={(e) => setCityForm({ ...cityForm, fee_yer: e.target.value })}
                placeholder={t('التكلفة باليمني', 'Fee YER')}
                className="border px-3 py-2 bg-transparent"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!cityForm.name_ar) return;
                  await fetch('/api/admin/cities', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(cityForm),
                  });
                  setCityForm({ name_ar: '', name_en: '', fee_yer: '2000' });
                  await loadDashboard();
                  await refreshBootstrap();
                }}
                className="bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] px-4 py-2 text-[12px]"
              >
                {t('إضافة مدينة', 'Add City')}
              </button>
            </div>
          </div>

          {/* Bank Accounts */}
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 space-y-4">
            <h2 className="font-editorial text-xl font-medium">{t('أرقام الحسابات البنكية والصرافين', 'Bank & Exchange Accounts')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {banks.map((b) => (
                <div key={b.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-3 flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-semibold text-[#7C4728]">{b.bank_name_ar}</p>
                    <p className="text-[12px]">{b.account_holder}</p>
                    <p className="text-[13px] font-mono">{b.account_number}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch(`/api/admin/banks/${b.id}`, { method: 'DELETE', credentials: 'include' });
                      await loadDashboard();
                      await refreshBootstrap();
                    }}
                    className="text-[#8B1E24]"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-2">
              <input
                value={bankForm.bank_name_ar}
                onChange={(e) => setBankForm({ ...bankForm, bank_name_ar: e.target.value })}
                placeholder={t('اسم البنك/الصراف عربي', 'Bank AR')}
                className="border px-3 py-2 bg-transparent"
              />
              <input
                value={bankForm.bank_name_en}
                onChange={(e) => setBankForm({ ...bankForm, bank_name_en: e.target.value })}
                placeholder={t('اسم البنك إنجليزي', 'Bank EN')}
                className="border px-3 py-2 bg-transparent"
              />
              <input
                value={bankForm.account_holder}
                onChange={(e) => setBankForm({ ...bankForm, account_holder: e.target.value })}
                placeholder={t('اسم صاحب الحساب', 'Account Holder')}
                className="border px-3 py-2 bg-transparent"
              />
              <input
                value={bankForm.account_number}
                onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
                placeholder={t('رقم الحساب', 'Account Number')}
                className="border px-3 py-2 bg-transparent"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!bankForm.bank_name_ar || !bankForm.account_number) return;
                  await fetch('/api/admin/banks', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify(bankForm),
                  });
                  setBankForm({ bank_name_ar: '', bank_name_en: '', account_holder: '', account_number: '', notes_ar: '', notes_en: '' });
                  await loadDashboard();
                  await refreshBootstrap();
                }}
                className="bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] px-4 py-2 text-[12px]"
              >
                {t('إضافة حساب', 'Add Account')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. REVIEWS MODERATION */}
      {tab === 'reviews' && (
        <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E6E1D8] dark:border-[#2E261F] pb-4">
            <div>
              <h2 className="font-editorial text-2xl font-medium">
                {t('إدارة التقييمات والتعليقات', 'Reviews Moderation')}
              </h2>
              <p className="text-[12px] text-[#5C554E] dark:text-[#A89E93] mt-1">
                {t('مراجعة وحذف تعليقات العملاء المنشورة على المنتجات.', 'Moderate and delete customer product reviews.')}
              </p>
            </div>
            <span className="text-[12px] text-[#7C4728] dark:text-[#C59B6D]">
              {reviews.length} {t('تعليق', 'reviews')}
            </span>
          </div>

          {reviews.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#5C554E] dark:text-[#A89E93]">
              {t('لا توجد تقييمات منشورة حالياً.', 'No reviews published yet.')}
            </p>
          ) : (
            <div className="divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
              {reviews.map((r) => (
                <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[13px] font-semibold">{r.author_name}</span>
                      <span className="text-[12px] text-[#7C4728] dark:text-[#C59B6D]">
                        {lang === 'ar' ? r.product_name_ar : r.product_name_en}
                      </span>
                      <div className="flex items-center gap-0.5 text-[#7C4728] dark:text-[#C59B6D]">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={12}
                            strokeWidth={1.25}
                            className={s <= r.rating ? 'fill-current' : ''}
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-[#8B8379]">{r.created_at?.slice(0, 10)}</span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">{r.comment}</p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      const res = await adminFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                      if (res.ok) {
                        const data = await res.json();
                        setReviews(data.reviews || []);
                        await refreshBootstrap();
                        showToast(t('تم حذف التعليق نهائياً.', 'Review deleted permanently.'));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#8B1E24] text-[#8B1E24] text-[11px] uppercase tracking-wider hover:bg-[#8B1E24] hover:text-white transition-colors shrink-0 self-start sm:self-center"
                  >
                    <Trash2 size={13} strokeWidth={1.25} />
                    <span>{t('حذف التعليق', 'Delete Review')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 9. CUSTOMERS */}
      {tab === 'customers' && (
        <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-4">
          <h2 className="font-editorial text-2xl font-medium">
            {t('العملاء المسجلون', 'Registered Clients')} ({users.length})
          </h2>
          <div className="divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
            {users.map((u) => (
              <div key={u.id} className="py-3.5 flex items-center justify-between text-[13px]">
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-[12px] text-[#5C554E] dark:text-[#A89E93]">{u.email || u.phone}</p>
                </div>
                <span className="text-[11px] text-[#8B8379]">{u.created_at?.slice(0, 10)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
