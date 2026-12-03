import React, { useState, useEffect } from 'react';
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

interface ProfilePageProps {
  user: UserProfileData | null;
  lang?: 'ar' | 'en';
  onUpdateUser: (updated: UserProfileData) => Promise<void> | void;
  onLogout: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  lang = 'ar',
  onUpdateUser,
  onLogout,
}) => {
  const isAr = lang === 'ar';
  const navigate = useNavigate();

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
      setForm({
        id: user.id,
        name: user.name || '',
        phone: user.phone || '',
        email: user.email || '',
        city: user.city || 'صنعاء',
        rider_level: user.rider_level || '',
        helmet_size: user.helmet_size || '',
        boot_size: user.boot_size || '',
        gps_location: user.gps_location || null,
      });
    }
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
        <User className="mx-auto h-12 w-12 text-stone-400" />
        <h1 className="text-xl font-bold text-stone-900 dark:text-white">
          {isAr ? 'يرجى تسجيل الدخول لعرض ملفك الشخصي' : 'Please sign in to view your profile'}
        </h1>
        <Link
          to="/"
          className="inline-block rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white"
        >
          {isAr ? 'العودة للرئيسية' : 'Back to Home'}
        </Link>
      </div>
    );
  }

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
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });

      if (res.ok) {
        const data = await res.json();
        await onUpdateUser(data.user || form);
      } else {
        await onUpdateUser(form);
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch {
      await onUpdateUser(form);
      setSavedSuccess(true);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoutClick = () => {
    onLogout();
    navigate('/');
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-900/10 dark:bg-amber-500/15 text-amber-800 dark:text-amber-400">
            <User className="h-7 w-7" />
          </div>
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {isAr ? 'حساب العميل والملف الشخصي' : 'Customer Account & Profile'}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white">
              {form.name || (isAr ? 'عميل Sovereign Saddle' : 'Sovereign Saddle Member')}
            </h1>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5" dir="ltr">
              {form.phone} {form.email ? `• ${form.email}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
          >
            <Package className="h-4 w-4 text-amber-700" />
            <span>{isAr ? 'طلباتي' : 'My Orders'}</span>
          </Link>
          <Link
            to="/wishlist"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 px-3.5 py-2 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition"
          >
            <Heart className="h-4 w-4 text-red-500" />
            <span>{isAr ? 'المفضلة' : 'Wishlist'}</span>
          </Link>
          <button
            type="button"
            onClick={handleLogoutClick}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{isAr ? 'تسجيل الخروج' : 'Logout'}</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-amber-700" />
              <span>{isAr ? 'البيانات الشخصية والتواصل' : 'Personal & Contact Details'}</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'الاسم الكامل' : 'Full Name'} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="absolute top-2.5 right-3 h-4 w-4 text-stone-400" />
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={isAr ? 'أدخل اسمك الكامل' : 'Enter full name'}
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 pr-9 pl-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'رقم الهاتف / واتساب' : 'Phone / WhatsApp'} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute top-2.5 right-3 h-4 w-4 text-stone-400" />
                <input
                  type="tel"
                  dir="ltr"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="77XXXXXXX"
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 pr-9 pl-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'البريد الإلكتروني' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="absolute top-2.5 right-3 h-4 w-4 text-stone-400" />
                <input
                  type="email"
                  dir="ltr"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 pr-9 pl-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'المدينة / المحافظة' : 'City / Governorate'}
              </label>
              <div className="relative">
                <MapPin className="absolute top-2.5 right-3 h-4 w-4 text-stone-400" />
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 pr-9 pl-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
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

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-sm space-y-5">
          <div className="border-b border-stone-100 dark:border-stone-800 pb-3">
            <h2 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <Ruler className="h-5 w-5 text-amber-700" />
              <span>
                {isAr
                  ? 'مقاسات الفروسية والموقع الجغرافي الافتراضي'
                  : 'Equestrian Sizes & Default GPS Location'}
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'مقاس الخوذة (سم)' : 'Helmet Size (cm)'}
              </label>
              <input
                type="text"
                value={form.helmet_size}
                onChange={(e) => setForm({ ...form, helmet_size: e.target.value })}
                placeholder={isAr ? 'مثال: 57 أو M' : 'e.g. 57 or M'}
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'مقاس الحذاء (EU)' : 'Boot Size (EU)'}
              </label>
              <input
                type="text"
                value={form.boot_size}
                onChange={(e) => setForm({ ...form, boot_size: e.target.value })}
                placeholder={isAr ? 'مثال: 42' : 'e.g. 42'}
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {isAr ? 'مستوى الفروسية' : 'Riding Discipline'}
              </label>
              <select
                value={form.rider_level}
                onChange={(e) => setForm({ ...form, rider_level: e.target.value })}
                className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-sm text-stone-900 dark:text-white focus:border-amber-600 focus:outline-none"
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
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {savedSuccess && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{isAr ? 'تم حفظ وتحديث بيانات ملفك الشخصي بنجاح!' : 'Profile updated successfully!'}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 dark:bg-amber-700 px-6 py-3 text-sm font-semibold text-white hover:bg-stone-800 dark:hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="h-4 w-4" />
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
