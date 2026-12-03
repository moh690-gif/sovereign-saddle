import React, { useState } from 'react';
import { Search, Check, Truck } from 'lucide-react';
import { motion } from 'framer-motion';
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
      key: 'out_for_delivery',
      ar: 'جاري التوصيل',
      en: 'Out for Delivery',
      desc_ar: 'طلبك في الطريق إليك الآن مع مندوب التوصيل.',
      desc_en: 'Your order is in the way to you right now with our courier.',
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
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-12 md:py-16 min-h-[65vh]">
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
        <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-6 md:p-8 space-y-8 bg-[#F8F7F4] dark:bg-[#1E1915]">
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

          {/* Live Moving Vehicle Animation when Out for Delivery */}
          {result.order.status === 'out_for_delivery' && (
            <div className="rounded-2xl border border-[#7C4728] dark:border-[#C59B6D] bg-white dark:bg-[#12100E] p-4 md:p-5 space-y-3 overflow-hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[#7C4728] dark:text-[#C59B6D] font-semibold text-[13px]">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7C4728] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#7C4728] dark:bg-[#C59B6D]" />
                  </span>
                  <span>{t('طلبك في الطريق إليك الآن!', 'Your order is on the way to you!')}</span>
                </div>
                <span className="text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                  {t('جاري التوصيل', 'Out for Delivery')}
                </span>
              </div>

              {/* Animated Road & Moving Delivery Truck */}
              <div className="relative h-12 flex items-center" dir="ltr">
                <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[2px] border-t-2 border-dashed border-[#C59B6D]/60" />
                <div className="absolute start-2 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-[#111111] dark:bg-[#F2ECE4]" />
                <div className="absolute end-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full bg-[#15803D] ring-4 ring-[#15803D]/20" />

                <motion.div
                  initial={{ left: '6%' }}
                  animate={{ left: ['8%', '82%', '8%'] }}
                  transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex items-center justify-center h-9 w-9 rounded-full bg-[#7C4728] text-white shadow-md"
                >
                  <Truck size={17} strokeWidth={1.75} />
                </motion.div>
              </div>
            </div>
          )}

          {result.order.status === 'cancelled' ? (
            <div className="border border-[#8B1E24] bg-[#8B1E24]/5 px-4 py-3 text-[13px] text-[#8B1E24]">
              {t('حالة الطلب: ملغي', 'Order Status: Cancelled')}
            </div>
          ) : (
            <div className="relative">
              {/* 5-Stage Editorial Timeline */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                {steps.map((s, idx) => {
                  const isDone = idx <= activeIdx;
                  const isCurrent = idx === activeIdx;
                  return (
                    <div
                      key={s.key}
                      className={`relative rounded-xl border p-4 transition-colors ${
                        isCurrent
                          ? 'border-[#7C4728] dark:border-[#C59B6D] bg-white dark:bg-[#12100E] shadow-sm'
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
                          className={`h-5 w-5 rounded-md flex items-center justify-center border ${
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
