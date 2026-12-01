import React, { useState } from 'react';
import { Search, Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function TrackOrderPage() {
  const { lang, formatPrice, t } = useStore();
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber.trim())}&phone=${encodeURIComponent(phone.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(t('لم يتم العثور على طلب مطابق لهذا الرقم ورقم الجوال.', 'No order found matching this order number and phone.'));
        return;
      }
      setResult(data);
    } catch {
      setError(t('حدث خطأ في الاتصال.', 'Connection error.'));
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    {
      key: 'pending_payment',
      ar: 'بانتظار دفع العربون',
      en: 'Awaiting Deposit Payment',
      desc_ar: 'تم استلام الطلب وبانتظار تأكيد تحويل العربون (50%).',
      desc_en: 'Order registered, awaiting 50% deposit verification.',
    },
    {
      key: 'confirmed_deposit',
      ar: 'تم تأكيد الحجز',
      en: 'Booking Confirmed',
      desc_ar: 'تم استلام العربون واعتماد الحجز وتجهيز الطلب.',
      desc_en: 'Deposit verified and booking officially confirmed.',
    },
    {
      key: 'shipped',
      ar: 'تم الشحن',
      en: 'Shipped',
      desc_ar: 'الطلب مشحون وفي طريقه إلى المقر الرئيسي.',
      desc_en: 'Order shipped and on its way to headquarters.',
    },
    {
      key: 'completed',
      ar: 'مكتمل',
      en: 'Completed',
      desc_ar: 'تم التسليم النهائي للعميل بنجاح.',
      desc_en: 'Delivered and completed.',
    },
  ];

  const activeIdx = result ? steps.findIndex((s) => s.key === result.order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-12 md:py-16 min-h-[65vh]">
      <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
          {t('متابعة الحجز', 'Order Concierge')}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
          {t('تتبع حالة الطلب', 'Track Your Order')}
        </h1>
      </div>

      <form onSubmit={handleSearch} className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder={t('رقم الطلب (مثال: #1001)', 'Order No (e.g. #1001)')}
          className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
        />
        <input
          type="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={t('رقم الجوال المسجل', 'Registered Phone')}
          className="border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] px-5 py-2.5 text-[12px] uppercase tracking-widest font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors"
        >
          <Search size={15} strokeWidth={1.25} />
          <span>{loading ? t('جاري البحث...', 'Searching...') : t('تتبع', 'Track')}</span>
        </button>
      </form>

      {error && (
        <div className="border border-[#8B1E24] bg-[#8B1E24]/5 px-4 py-3 text-[12px] text-[#8B1E24]">
          {error}
        </div>
      )}

      {result && (
        <div className="border border-[#E6E1D8] dark:border-[#2E261F] p-6 md:p-8 space-y-8 bg-[#F8F7F4] dark:bg-[#1E1915]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-4">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-[#7C4728] dark:text-[#C59B6D]">
                {result.type === 'custom' ? t('طلب استيراد خاص', 'Global Custom Order') : t('طلب متجر', 'Store Order')}
              </span>
              <h2 className="font-editorial text-2xl font-semibold mt-0.5">{result.order.order_number}</h2>
            </div>
            <span className="text-[13px] font-medium text-[#111111] dark:text-[#F2ECE4]">
              {result.order.customer_name}
            </span>
          </div>

          {result.order.status === 'cancelled' ? (
            <div className="border border-[#8B1E24] bg-[#8B1E24]/5 px-4 py-3 text-[13px] text-[#8B1E24]">
              {t('حالة الطلب: ملغي', 'Order Status: Cancelled')}
            </div>
          ) : (
            <div className="relative">
              {/* 4-Stage Editorial Timeline */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {steps.map((s, idx) => {
                  const isDone = idx <= activeIdx;
                  const isCurrent = idx === activeIdx;
                  return (
                    <div
                      key={s.key}
                      className={`relative border p-4 transition-colors ${
                        isCurrent
                          ? 'border-[#7C4728] dark:border-[#C59B6D] bg-white dark:bg-[#12100E]'
                          : isDone
                          ? 'border-[#111111] dark:border-[#F2ECE4] bg-white dark:bg-[#12100E]'
                          : 'border-[#E6E1D8] dark:border-[#2E261F] opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] tracking-[0.2em] text-[#7C4728] dark:text-[#C59B6D] font-semibold">
                          0{idx + 1}
                        </span>
                        <span
                          className={`h-5 w-5 flex items-center justify-center border ${
                            isDone
                              ? 'border-[#7C4728] bg-[#7C4728] text-white dark:border-[#C59B6D] dark:bg-[#C59B6D] dark:text-[#12100E]'
                              : 'border-[#E6E1D8] dark:border-[#2E261F]'
                          }`}
                        >
                          {isDone && <Check size={12} strokeWidth={1.75} />}
                        </span>
                      </div>
                      <p className="text-[13px] font-semibold">{lang === 'ar' ? s.ar : s.en}</p>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">
                        {lang === 'ar' ? s.desc_ar : s.desc_en}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {result.type === 'regular' && (
            <div className="flex flex-wrap justify-between gap-3 text-[13px] pt-4 border-t border-[#E6E1D8] dark:border-[#2E261F]">
              <span>
                {t('الإجمالي:', 'Total:')} <strong>{formatPrice(result.order.total_yer, result.order.currency)}</strong>
              </span>
              <span className="text-[#7C4728] dark:text-[#C59B6D]">
                {t('العربون (50%):', '50% Deposit:')} <strong>{formatPrice(result.order.deposit_yer, result.order.currency)}</strong>
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
