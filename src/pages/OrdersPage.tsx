import React, { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import type { CustomOrder, Order } from '../types';

export function OrdersPage() {
  const { lang, user, openAuthModal, formatPrice, t } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    fetch('/api/my-orders', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setOrders(data.orders || []);
          setCustomOrders(data.customOrders || []);
        }
      })
      .finally(() => setLoading(false));
  }, [user]);

  const statusBadge = (status: string) => {
    switch (status) {
      case 'confirmed_deposit':
        return { label: t('تم تأكيد الحجز', 'Booking Confirmed'), cls: 'border-[#7C4728] text-[#7C4728] dark:text-[#C59B6D]' };
      case 'shipped':
        return { label: t('تم الشحن', 'Shipped'), cls: 'border-[#111111] dark:border-[#F2ECE4] text-[#111111] dark:text-[#F2ECE4]' };
      case 'out_for_delivery':
        return { label: t('جاري التوصيل — في الطريق إليك', 'Out for Delivery'), cls: 'border-[#7C4728] bg-[#7C4728]/10 text-[#7C4728] dark:text-[#C59B6D]' };
      case 'completed':
        return { label: t('مكتمل', 'Completed'), cls: 'border-[#15803D] text-[#15803D]' };
      case 'cancelled':
        return { label: t('ملغي', 'Cancelled'), cls: 'border-[#8B1E24] text-[#8B1E24]' };
      default:
        return { label: t('بانتظار دفع العربون', 'Awaiting Deposit Payment'), cls: 'border-[#E6E1D8] dark:border-[#2E261F] text-[#5C554E] dark:text-[#A89E93]' };
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
        <h1 className="font-editorial text-3xl">{t('طلباتي', 'My Orders')}</h1>
        <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
          {t('سجّل الدخول لعرض سجل طلباتك ومتابعتها.', 'Sign in to view and track your orders.')}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal()}
          className="px-8 py-3 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest"
        >
          {t('تسجيل الدخول', 'Sign In')}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-14 min-h-[65vh]">
      <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
          {user.name}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
          {t('طلباتي وسجل الحجوزات', 'My Orders & Bookings')}
        </h1>
      </div>

      {loading ? (
        <p className="text-[13px] text-[#5C554E]">{t('جاري التحميل...', 'Loading...')}</p>
      ) : orders.length === 0 && customOrders.length === 0 ? (
        <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">{t('لا توجد طلبات مسجلة حتى الآن.', 'No orders placed yet.')}</p>
      ) : (
        <div className="space-y-8">
          {orders.map((o) => {
            const st = statusBadge(o.status);
            return (
              <div key={o.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-3">
                  <div>
                    <span className="font-editorial text-xl font-semibold">{o.order_number}</span>
                    <span className="ms-3 text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                      {o.created_at?.slice(0, 10)}
                    </span>
                  </div>
                  <span className={`px-3 py-1 border text-[11px] font-medium ${st.cls}`}>{st.label}</span>
                </div>

                <div className="space-y-2 text-[13px]">
                  {o.items.map((it, i) => (
                    <div key={i} className="flex justify-between">
                      <span>
                        {lang === 'ar' ? it.name_ar : it.name_en} × {it.quantity}
                        {it.size ? ` (${t('القياس:', 'Size:')} ${it.size})` : ''}
                        {it.measurement ? ` (${t('المقاس:', 'Meas:')} ${it.measurement})` : ''}
                      </span>
                      <span>{formatPrice(it.unitPriceYer * it.quantity, o.currency)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-between gap-3 pt-3 border-t border-[#E6E1D8] dark:border-[#2E261F] text-[12px]">
                  <span>
                    {t('الإجمالي:', 'Total:')} <strong>{formatPrice(o.total_yer, o.currency)}</strong>
                  </span>
                  <span className="text-[#7C4728] dark:text-[#C59B6D]">
                    {t('العربون (50%):', '50% Deposit:')} <strong>{formatPrice(o.deposit_yer, o.currency)}</strong>
                  </span>
                </div>
              </div>
            );
          })}

          {customOrders.length > 0 && (
            <div className="space-y-4 pt-4">
              <h2 className="text-[12px] uppercase tracking-[0.2em] text-[#7C4728] dark:text-[#C59B6D] font-semibold">
                {t('الطلبات الخاصة من المواقع العالمية', 'Global Custom Orders')}
              </h2>
              {customOrders.map((c) => {
                const st = statusBadge(c.status);
                return (
                  <div key={c.id} className="border border-[#E6E1D8] dark:border-[#2E261F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <span className="font-editorial text-lg font-semibold">{c.order_number}</span>
                        <span className="text-[13px] font-medium">{c.product_name}</span>
                      </div>
                      <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93] break-all">{c.product_url}</p>
                    </div>
                    <span className={`px-3 py-1 border text-[11px] font-medium shrink-0 ${st.cls}`}>{st.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
