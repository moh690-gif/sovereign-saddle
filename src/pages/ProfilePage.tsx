import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Save,
  Package,
  Heart,
  LogOut,
  CheckCircle2,
  ShieldCheck,
  Ruler,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import LocationPicker, { LocationData } from '../components/LocationPicker';

export interface UserProfileData {
  id?: number;
  name: string;
  phone: string;
  email: string;
  city?: string;
  rider_level?: string;
  helmet_size?: string;
  boot_size?: string;
  gps_location?: LocationData | null;
}

export const ProfilePage: React.FC = () => {
  const { user, loading, lang, updateUser, logout, openAuthModal } = useStore();
  const isAr = lang === 'ar';
  const navigate = useNavigate();
  const promptedAuthRef = useRef(false);

  const [form, setForm] = useState<UserProfileData>({
    name: '',
    phone: '',
    email: '',
    city: 'صنعاء',
    rider_level: '',
    helmet_size: '',
    boot_size: '',
    gps_location: null,
  });

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      promptedAuthRef.current = false;
      const current = user as unknown as UserProfileData;
      setForm({
        id: current.id,
        name: current.name || '',
        phone: current.phone || '',
        email: current.email || '',
        city: current.city || 'صنعاء',
        rider_level: current.rider_level || '',
        helmet_size: current.helmet_size || '',
        boot_size: current.boot_size || '',
        gps_location: current.gps_location || null,
      });
    }
  }, [user]);

  useEffect(() => {
    if (!loading && !user && !promptedAuthRef.current) {
      promptedAuthRef.current = true;
      openAuthModal(() => {
        navigate('/profile');
      });
    }
  }, [loading, user, openAuthModal, navigate]);

  if (loading) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto max-w-lg px-4 py-24 text-center space-y-3">
        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#7C4728] border-t-transparent" />
        <p className="text-xs text-[#5C554E] dark:text-[#A89E93]">
          {isAr ? 'جاري التحقق من بيانات الحساب...' : 'Loading account details...'}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto max-w-lg px-4 py-20 text-center space-y-5">
        <User className="mx-auto h-12 w-12 text-[#7C4728] dark:text-[#C59B6D]" strokeWidth={1.25} />
        <h1 className="font-editorial text-2xl sm:text-3xl text-[#111111] dark:text-[#F2ECE4]">
          {isAr ? 'يرجى تسجيل الدخول لعرض ملفك الشخصي' : 'Please sign in to view your profile'}
        </h1>
        <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
          {isAr
            ? 'سجل دخولك للوصول إلى بياناتك، مقاسات الفروسية، وموقع التوصيل.'
            : 'Sign in to manage your personal details, equestrian sizes, and delivery location.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openAuthModal(() => navigate('/profile'))}
            className="rounded-xl bg-[#111111] dark:bg-[#F2ECE4] px-6 py-3 text-[12px] font-semibold uppercase tracking-wider text-white dark:text-[#12100E] cursor-pointer"
          >
            {isAr ? 'تسجيل الدخول' : 'Sign In'}
          </button>
          <Link
            to="/"
            className="rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] px-5 py-3 text-[12px] font-medium text-[#111111] dark:text-[#F2ECE4]"
          >
            {isAr ? 'العودة للرئيسية' : 'Back to Home'}
          </Link>
        </div>
      </div>
    );
  }

  const applyLocalAndContextUpdate = (nextData: UserProfileData) => {
    const merged = { ...(user as object), ...nextData } as any;
    updateUser(merged);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedSuccess(false);

    if (!form.name.trim()) {
      setErrorMsg(isAr ? 'يرجى إدخال الاسم الكامل.' : 'Please enter your full name.');
      return;
    }
    if (!form.phone.trim()) {
      setErrorMsg(isAr ? 'يرجى إدخال رقم الهاتف.' : 'Please enter your phone number.');
      return;
    }

    try {
      setSaving(true);
      const tok = localStorage.getItem('ss_user_tok') || '';
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          isAr
            ? 'تعذر حفظ التعديلات في السيرفر، تأكد من اتصالك أو أعد تسجيل الدخول.'
            : 'Could not save profile changes. Please check connection or sign in again.'
        );
        return;
      }

      applyLocalAndContextUpdate(data.user || form);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch {
      setErrorMsg(isAr ? 'حدث خطأ في الاتصال بالسيرفر.' : 'Server connection error.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutClick = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] p-6">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#7C4728]/10 dark:bg-[#C59B6D]/15 text-[#7C4728] dark:text-[#C59B6D]">
            <User className="h-7 w-7" strokeWidth={1.25} />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
              {isAr ? 'حساب العميل والملف الشخصي' : 'Customer Account & Profile'}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] dark:text-[#F2ECE4] truncate">
              {form.name || (isAr ? 'عميل Sovereign Saddle' : 'Sovereign Saddle Member')}
            </h1>
            <p className="text-xs text-[#5C554E] dark:text-[#A89E93] mt-0.5 truncate" dir="ltr">
              {form.phone} {form.email ? `• ${form.email}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] px-3.5 py-2 text-xs font-semibold text-[#111111] dark:text-[#F2ECE4] hover:border-[#7C4728] transition"
          >
            <Package className="h-4 w-4 text-[#7C4728] dark:text-[#C59B6D]" strokeWidth={1.25} />
            <span>{isAr ? 'طلباتي' : 'My Orders'}</span>
          </Link>
          <Link
            to="/saved"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] px-3.5 py-2 text-xs font-semibold text-[#111111] dark:text-[#F2ECE4] hover:border-[#7C4728] transition"
          >
            <Heart className="h-4 w-4 text-[#8B1E24]" strokeWidth={1.25} />
            <span>{isAr ? 'المحفوظات' : 'Saved'}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogoutClick}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#8B1E24]/30 bg-[#8B1E24]/5 px-3.5 py-2 text-xs font-semibold text-[#8B1E24] hover:bg-[#8B1E24]/10 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.25} />
            <span>{isAr ? 'تسجيل الخروج' : 'Logout'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
            <h2 className="text-base font-bold text-[#111111] dark:text-[#F2ECE4] flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#7C4728] dark:text-[#C59B6D]" strokeWidth={1.25} />
              <span>{isAr ? 'البيانات الشخصية والتواصل' : 'Personal & Contact Details'}</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'الاسم الكامل' : 'Full Name'} <span className="text-[#8B1E24]">*</span>
              </label>
              <div className="relative">
                <User className="absolute top-2.5 right-3 h-4 w-4 text-[#6D655D]" strokeWidth={1.25} />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={isAr ? 'أدخل اسمك الكامل' : 'Enter full name'}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent pr-9 pl-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'} <span className="text-[#8B1E24]">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute top-2.5 right-3 h-4 w-4 text-[#6D655D]" strokeWidth={1.25} />
                <input
                  type="tel"
                  dir="ltr"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="77XXXXXXX"
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent pr-9 pl-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="absolute top-2.5 right-3 h-4 w-4 text-[#6D655D]" strokeWidth={1.25} />
                <input
                  type="email"
                  dir="ltr"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent pr-9 pl-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'المدينة / المحافظة' : 'City / Governorate'}
              </label>
              <div className="relative">
                <MapPin className="absolute top-2.5 right-3 h-4 w-4 text-[#6D655D]" strokeWidth={1.25} />
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] pr-9 pl-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
                >
                  <option value="صنعاء">صنعاء</option>
                  <option value="عدن">عدن</option>
                  <option value="تعز">تعز</option>
                  <option value="إب">إب</option>
                  <option value="الحديدة">الحديدة</option>
                  <option value="حضرموت">حضرموت</option>
                  <option value="ذمار">ذمار</option>
                  <option value="مأرب">مأرب</option>
                  <option value="أخرى">محافظة أخرى</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#1E1915] p-6 space-y-5">
          <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
            <h2 className="text-base font-bold text-[#111111] dark:text-[#F2ECE4] flex items-center gap-2">
              <Ruler className="h-5 w-5 text-[#7C4728] dark:text-[#C59B6D]" strokeWidth={1.25} />
              <span>
                {isAr
                  ? 'مقاسات الفروسية والموقع الجغرافي الافتراضي'
                  : 'Equestrian Sizes & Default GPS Location'}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'مقاس الخوذة (سم)' : 'Helmet Size (cm)'}
              </label>
              <input
                type="text"
                value={form.helmet_size}
                onChange={(e) => setForm({ ...form, helmet_size: e.target.value })}
                placeholder={isAr ? 'مثال: 57 أو M' : 'e.g. 57 or M'}
                className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'مقاس الحذاء (EU)' : 'Boot Size (EU)'}
              </label>
              <input
                type="text"
                value={form.boot_size}
                onChange={(e) => setForm({ ...form, boot_size: e.target.value })}
                placeholder={isAr ? 'مثال: 42' : 'e.g. 42'}
                className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#5C554E] dark:text-[#A89E93] mb-1.5">
                {isAr ? 'مستوى الفروسية' : 'Riding Discipline'}
              </label>
              <select
                value={form.rider_level}
                onChange={(e) => setForm({ ...form, rider_level: e.target.value })}
                className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 text-sm text-[#111111] dark:text-[#F2ECE4] focus:border-[#7C4728] focus:outline-none"
              >
                <option value="">{isAr ? 'اختر التخصص (اختياري)' : 'Select (Optional)'}</option>
                <option value="قفز حواجز">قفز حواجز (Show Jumping)</option>
                <option value="قدرة وتحمل">قدرة وتحمل (Endurance)</option>
                <option value="ترويض">ترويض (Dressage)</option>
                <option value="فروسية عامة">فروسية عامة وهواة</option>
              </select>
            </div>
          </div>

          <LocationPicker
            value={form.gps_location || null}
            onChange={(loc) => setForm({ ...form, gps_location: loc })}
            lang={lang}
            required={false}
          />
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-[#8B1E24] bg-[#8B1E24]/5 p-3 text-xs font-medium text-[#8B1E24]">
            {errorMsg}
          </div>
        )}

        {savedSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>{isAr ? 'تم حفظ وتحديث بيانات ملفك الشخصي بنجاح!' : 'Profile updated successfully!'}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] px-6 py-3 text-sm font-semibold text-white dark:text-[#12100E] hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="h-4 w-4" strokeWidth={1.25} />
            <span>
              {saving
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                ? 'حفظ التعديلات'
                : 'Save Changes'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProfilePage;
