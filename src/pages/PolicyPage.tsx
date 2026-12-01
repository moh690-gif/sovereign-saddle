import React from 'react';
import { useStore } from '../context/StoreContext';
import { SignatureDivider } from '../components/BrandElements';

export function PolicyPage() {
  const { lang, settings, t } = useStore();
  const bookingTerms = lang === 'ar' ? settings.booking_terms_ar : settings.booking_terms_en;
  const importPolicy = lang === 'ar' ? settings.import_policy_ar : settings.import_policy_en;

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-12 md:py-16 min-h-[65vh]">
      <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-10">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
          Sovereign Saddle — {t('صنعاء، اليمن', "Sana'a, Yemen")}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
          {t('سياسة الاستيراد والشروط والأحكام', 'Import Policy & Booking Terms')}
        </h1>
      </div>

      <div className="space-y-10">
        <section className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 md:p-8 bg-[#F8F7F4] dark:bg-[#1E1915]">
          <h2 className="font-editorial text-2xl font-medium mb-4 text-[#7C4728] dark:text-[#C59B6D]">
            {t('أولاً: شروط الحجز والطلب العادي', 'I. Standard Booking & Exchange Terms')}
          </h2>
          <div className="text-[13px] md:text-[14px] leading-loose whitespace-pre-line text-[#111111] dark:text-[#F2ECE4]">
            {bookingTerms}
          </div>
        </section>

        <SignatureDivider />

        <section className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 md:p-8 bg-white dark:bg-[#12100E]">
          <h2 className="font-editorial text-2xl font-medium mb-4 text-[#7C4728] dark:text-[#C59B6D]">
            {t('ثانياً: سياسة الاستيراد والطلب الخاص من المواقع العالمية', 'II. Global Import & Custom Order Policy')}
          </h2>
          <div className="text-[13px] md:text-[14px] leading-loose whitespace-pre-line text-[#111111] dark:text-[#F2ECE4]">
            {importPolicy}
          </div>
        </section>
      </div>
    </div>
  );
}
