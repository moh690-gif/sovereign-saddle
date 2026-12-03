import React, { useState } from 'react';
import { X, Mail, Lock, User as UserIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { SignatureBars } from './BrandElements';

export function AuthModal() {
  const { isAuthOpen, closeAuthModal, authSuccessCallback, setAuthData, settings, cart, t } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [googleMode, setGoogleMode] = useState(false);
  const [googleEmail, setGoogleEmail] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const getGuestWishlist = () => {
    try {
      return JSON.parse(localStorage.getItem('ss_guest_wishlist') || '[]');
    } catch {
      return [];
    }
  };

  const finishAuth = (data: any) => {
    if (data?.token) {
      localStorage.setItem('ss_user_tok', data.token);
    }
    setAuthData({
      user: data.user,
      wishlist: data.wishlist || [],
      notifications: data.notifications || [],
      cart: data.cart,
    });
    const cb = authSuccessCallback;
    closeAuthModal();
    if (cb) cb();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { identifier, password, guestWishlist: getGuestWishlist(), guestCart: cart }
          : { name, identifier, password, guestWishlist: getGuestWishlist(), guestCart: cart };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'ACCOUNT_NOT_FOUND') {
          setError(t('هذا الحساب غير مسجل لدينا. يمكنك إنشاء حساب جديد من الأسفل.', 'Account not registered. Please create a new account below.'));
        } else if (data.error === 'WRONG_PASSWORD') {
          setError(t('كلمة المرور غير صحيحة، يرجى التأكد والمحاولة مرة أخرى.', 'Incorrect password. Please check and try again.'));
        } else if (data.error === 'GOOGLE_ACCOUNT_ONLY') {
          setError(t('هذا الحساب مسجل عبر Google فقط، يرجى الدخول عبر زر Google.', 'This account uses Google Sign-In. Please continue with Google.'));
        } else if (data.error === 'ACCOUNT_EXISTS') {
          setError(t('هذا البريد الإلكتروني أو رقم الجوال مسجل مسبقاً.', 'This email or phone is already registered.'));
        } else if (data.error === 'WEAK_PASSWORD') {
          setError(t('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.', 'Password must be at least 6 characters long.'));
        } else if (data.error === 'INVALID_IDENTIFIER') {
          setError(t('يرجى إدخال بريد إلكتروني صحيح أو رقم جوال صالح.', 'Please enter a valid email address or phone number.'));
        } else if (data.error === 'TOO_MANY_REQUESTS') {
          setError(t('تم تجاوز عدد المحاولات المسموح به، يرجى الانتظار قليلاً.', 'Too many login attempts. Please wait a moment.'));
        } else {
          setError(t('يرجى التحقق من جميع الحقول المدخلة.', 'Please check all entered fields.'));
        }
        return;
      }
      finishAuth(data);
    } catch {
      setError(t('حدث خطأ في الاتصال بالخادم.', 'Network error. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleClick = async () => {
    setError('');
    if (settings.google_client_id) {
      const resp = await fetch('/api/auth/google/url');
      const data = await resp.json();
      if (data.configured && data.url) {
        window.location.href = data.url;
        return;
      }
    }
    setGoogleMode(true);
  };

  const handleGoogleLocalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: googleEmail,
          name: googleName,
          guestWishlist: getGuestWishlist(),
          guestCart: cart,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(t('يرجى إدخال بريد Google صالح.', 'Please enter a valid Google email.'));
        return;
      }
      finishAuth(data);
    } catch {
      setError(t('فشل تسجيل الدخول عبر Google.', 'Google sign-in failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isAuthOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAuthModal}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            className="relative z-10 w-full max-md:max-w-[92vw] rounded-2xl md:max-w-md bg-white dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] max-md:p-5 md:p-8"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <SignatureBars height={16} className="text-[#111111] dark:text-[#F2ECE4]" />
                <h2 className="font-editorial text-xl tracking-wide uppercase">
                  {googleMode
                    ? t('الدخول عبر Google', 'Google Sign-In')
                    : mode === 'login'
                    ? t('تسجيل الدخول', 'Sign In')
                    : t('إنشاء حساب جديد', 'Create Account')}
                </h2>
              </div>
              <button type="button" onClick={closeAuthModal} className="p-1 text-[#5C554E] hover:text-[#111111] dark:hover:text-white">
                <X size={18} strokeWidth={1.25} />
              </button>
            </div>

            <p className="text-[12px] text-[#5C554E] dark:text-[#A89E93] mb-5 leading-relaxed">
              {t(
                'سجّل دخولك لحفظ منتجاتك، متابعة حالة طلباتك لحظياً، وإتمام الحجز بأمان.',
                'Sign in to sync your saved items, receive live order status notifications, and complete checkout.'
              )}
            </p>

            {error && (
              <div className="mb-4 border border-[#8B1E24] bg-[#8B1E24]/5 px-3 py-2 text-[12px] text-[#8B1E24]">
                {error}
              </div>
            )}

            {googleMode ? (
              <form onSubmit={handleGoogleLocalSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                    {t('حساب Google (البريد الإلكتروني)', 'Google Email')}
                  </label>
                  <input
                    type="email"
                    required
                    value={googleEmail}
                    onChange={(e) => setGoogleEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2.5 outline-none focus:border-[#7C4728]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                    {t('الاسم الكامل', 'Full Name')}
                  </label>
                  <input
                    type="text"
                    required
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    placeholder={t('الاسم الظاهر في الفاتورة', 'Display name')}
                    className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2.5 outline-none focus:border-[#7C4728]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors disabled:opacity-50"
                >
                  {submitting ? t('جاري التحقق...', 'Verifying...') : t('متابعة بحساب Google', 'Continue with Google')}
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleMode(false)}
                  className="w-full py-2 text-[12px] text-[#5C554E] dark:text-[#A89E93] underline"
                >
                  {t('العودة لتسجيل الدخول العادي', 'Back to standard sign in')}
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleGoogleClick}
                  className="w-full flex items-center justify-center gap-2.5 py-2.5 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-wider font-medium hover:bg-[#F8F7F4] dark:hover:bg-[#12100E] transition-colors mb-5"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span>{t('المتابعة عبر Google', 'Continue with Google')}</span>
                </button>

                <div className="flex items-center gap-3 mb-5">
                  <div className="h-[1px] flex-1 bg-[#E6E1D8] dark:bg-[#2E261F]" />
                  <span className="text-[10px] uppercase tracking-widest text-[#6D655D]">{t('أو', 'OR')}</span>
                  <div className="h-[1px] flex-1 bg-[#E6E1D8] dark:bg-[#2E261F]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                        {t('الاسم الكامل', 'Full Name')}
                      </label>
                      <div className="relative">
                        <UserIcon
                          size={15}
                          strokeWidth={1.25}
                          className="absolute top-3.5 start-3 text-[#6D655D]"
                        />
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t('مثال: محمد اليماني', 'Full name')}
                          className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent ps-9 pe-3 py-2.5 outline-none focus:border-[#7C4728]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                      {t('البريد الإلكتروني أو رقم الجوال', 'Email or Phone Number')}
                    </label>
                    <div className="relative">
                      <Mail size={15} strokeWidth={1.25} className="absolute top-3.5 start-3 text-[#6D655D]" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={t('77xxxxxxx أو email@domain.com', 'Phone or email')}
                        className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent ps-9 pe-3 py-2.5 outline-none focus:border-[#7C4728]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                      {t('كلمة المرور', 'Password')}
                    </label>
                    <div className="relative">
                      <Lock size={15} strokeWidth={1.25} className="absolute top-3.5 start-3 text-[#6D655D]" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent ps-9 pe-3 py-2.5 outline-none focus:border-[#7C4728]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors disabled:opacity-50"
                  >
                    {submitting
                      ? t('جاري التنفيذ...', 'Please wait...')
                      : mode === 'login'
                      ? t('دخول', 'Sign In')
                      : t('إنشاء الحساب', 'Create Account')}
                  </button>
                </form>

                <div className="mt-5 pt-4 border-t border-[#E6E1D8] dark:border-[#2E261F] text-center text-[12px]">
                  {mode === 'login' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMode('register');
                      }}
                      className="text-[#7C4728] dark:text-[#C59B6D] underline"
                    >
                      {t('ليس لديك حساب؟ أنشئ حساباً جديداً', "Don't have an account? Create one")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setError('');
                        setMode('login');
                      }}
                      className="text-[#7C4728] dark:text-[#C59B6D] underline"
                    >
                      {t('لديك حساب بالفعل؟ تسجيل الدخول', 'Already have an account? Sign In')}
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
