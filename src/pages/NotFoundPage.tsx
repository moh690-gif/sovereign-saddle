import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function NotFoundPage() {
  const { t } = useStore();

  useEffect(() => {
    document.title = t('الصفحة غير موجودة | Sovereign Saddle', 'Page Not Found | Sovereign Saddle');
    let robotsEl = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    if (!robotsEl) {
      robotsEl = document.createElement('meta');
      robotsEl.setAttribute('name', 'robots');
      document.head.appendChild(robotsEl);
    }
    robotsEl.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (robotsEl) robotsEl.setAttribute('content', 'index, follow');
    };
  }, [t]);

  return (
    <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-5">
      <p className="text-[11px] uppercase tracking-[0.24em] text-[#7C4728] dark:text-[#C59B6D]">404</p>
      <h1 className="font-editorial text-3xl md:text-4xl font-medium">
        {t('الصفحة المطلوبة غير موجودة', 'Requested Page Not Found')}
      </h1>
      <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] max-w-md mx-auto leading-relaxed">
        {t(
          'قد يكون الرابط غير صحيح أو تم نقل الصفحة. يمكنك العودة إلى الصفحة الرئيسية أو تصفح المتجر الكامل.',
          'The requested page may have moved or the URL is invalid. Return to the homepage or browse the full collection.'
        )}
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="px-6 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-wider"
        >
          {t('الصفحة الرئيسية', 'Homepage')}
        </Link>
        <Link
          to="/shop"
          className="px-6 py-2.5 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-wider"
        >
          {t('المتجر الكامل', 'Full Shop')}
        </Link>
      </div>
    </div>
  );
}
