import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Copy, Check, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SuccessModal } from '../components/SuccessModal';
import { LocationPicker, LocationData } from '../components/LocationPicker';

export function CheckoutPage() {
  const {
    lang,
    user,
    openAuthModal,
    cart,
    cartSubtotalYer,
    clearCart,
    cities,
    banks,
    currency,
    formatPrice,
    settings,
    t,
  } = useStore();

  const navigate = useNavigate();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [cityId, setCityId] = useState<number>(cities[0]?.id || 0);
  const [gpsLocation, setGpsLocation] = useState<LocationData | null>(
    (user as any)?.gps_location || null
  );
  const [notes, setNotes] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountYer: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [successOpen, setSuccessOpen] = useState(false);
  const [successOrderNum, setSuccessOrderNum] = useState('');
  const [successWaUrl, setSuccessWaUrl] = useState('');

  useEffect(() => {
    if (user) {
      setCustomerName((p) => p || user.name || '');
      setCustomerPhone((p) => p || user.phone || '');
      if (!gpsLocation && (user as any)?.gps_location) {
        setGpsLocation((user as any).gps_location);
      }
    }
  }, [user, gpsLocation]);

  useEffect(() => {
    if (!cityId && cities.length > 0) {
      setCityId(cities[0].id);
    }
  }, [cities, cityId]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
        <h1 className="font-editorial text-3xl">{t('تسجيل الدخول مطلوب لإتمام الحجز', 'Sign In Required for Checkout')}</h1>
        <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
          {t(
            'لضمان حفظ فاتورتك وإرسال إشعارات حالة الطلب الفورية لحسابك، يرجى تسجيل الدخول أولاً.',
            'Please sign in to secure your invoice and receive real-time order notifications.'
          )}
        </p>
        <button
          type="button"
          onClick={() => openAuthModal()}
          className="px-8 py-3.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-widest font-medium"
        >
          {t('تسجيل الدخول / إنشاء حساب', 'Sign In / Register')}
        </button>
      </div>
    );
  }

  if (cart.length === 0 && !successOpen) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
        <h1 className="font-editorial text-3xl">{t('السلة فارغة', 'Your Bag is Empty')}</h1>
        <Link
          to="/"
          className="inline-block px-8 py-3 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-widest"
        >
          {t('العودة للتسوق', 'Return to Shop')}
        </Link>
      </div>
    );
  }

  const selectedCity = cities.find((c) => c.id === Number(cityId));
  const deliveryYer = selectedCity?.fee_yer || 0;
  const discountYer = appliedCoupon?.discountYer || 0;
  const totalYer = Math.max(0, cartSubtotalYer - discountYer + deliveryYer);
  const depositYer = Math.round(totalYer * 0.5);

  const handleApplyCoupon = async () => {
    setCouponMsg('');
    if (!couponInput.trim()) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponInput.trim(), subtotalYer: cartSubtotalYer }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAppliedCoupon(null);
      if (data.error === 'COUPON_EXHAUSTED') setCouponMsg(t('تم استنفاد الحد الأقصى لاستخدام الكوبون.', 'Coupon usage limit reached.'));
      else if (data.error === 'COUPON_EXPIRED') setCouponMsg(t('انتهت صلاحية الكوبون.', 'Coupon has expired.'));
      else setCouponMsg(t('كود الخصم غير صالح.', 'Invalid coupon code.'));
      return;
    }
    setAppliedCoupon({ code: data.coupon.code, discountYer: data.discountYer });
    setCouponMsg(t(`تم تطبيق الكوبون (${data.coupon.code}) بنجاح.`, `Coupon (${data.coupon.code}) applied.`));
  };

  const copyAccount = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!gpsLocation?.mapUrl) {
      setError(
        t(
          'يرجى الضغط على زر "تفعيل وتحديد موقعي الآن" لإرفاق رابط موقعك الجغرافي (GPS) مع الطلب.',
          'Please click "Enable & Detect My Location" to attach your GPS map link to the order.'
        )
      );
      return;
    }
    if (!termsAccepted) {
      setError(t('يجب الموافقة على شروط الحجز وسياسة الاستيراد أولاً.', 'You must accept the booking terms and policy.'));
      return;
    }

    const formattedAddress = [
      gpsLocation.label ? `${t('معلم قريب', 'Landmark')}: ${gpsLocation.label}` : '',
      `${t('رابط الموقع (GPS)', 'GPS Link')}: ${gpsLocation.mapUrl}`,
    ]
      .filter(Boolean)
      .join(' | ');

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          customer_name: customerName,
          customer_phone: customerPhone,
          city_id: cityId,
          address: formattedAddress,
          gps_location: gpsLocation,
          items: cart,
          currency,
          coupon_code: appliedCoupon?.code || null,
          terms_accepted: termsAccepted,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || data.error === 'AUTH_REQUIRED') {
          openAuthModal();
          return;
        }
        if (data.error === 'OUT_OF_STOCK') {
          setError(t(`عذراً، نفدت كمية المنتج: ${data.product || ''}`, `Sorry, out of stock: ${data.product_en || data.product || ''}`));
        } else if (data.error === 'INSUFFICIENT_STOCK') {
          setError(
            t(
              `الكمية المطلوبة غير متوفرة حالياً من (${data.product || ''}) — المتبقي: ${data.available} فقط.`,
              `Requested quantity unavailable for (${data.product_en || data.product || ''}) — Only ${data.available} left.`
            )
          );
        } else if (data.error === 'PRODUCT_NOT_FOUND') {
          setError(t('أحد المنتجات في السلة لم يعد متاحاً.', 'An item in your bag is no longer available.'));
        } else if (data.error === 'INVALID_CITY') {
          setError(t('يرجى اختيار مدينة / محافظة التوصيل.', 'Please select a valid delivery city.'));
        } else if (data.error === 'TERMS_REQUIRED') {
          setError(t('يجب الموافقة على شروط الحجز وسياسة الاستيراد أولاً.', 'You must accept the booking terms and policy.'));
        } else if (data.error === 'TOO_MANY_REQUESTS') {
          setError(t('تم إرسال طلبات كثيرة، يرجى الانتظار قليلاً.', 'Too many requests. Please wait a moment.'));
        } else {
          setError(t('تعذر تسجيل الطلب. تأكد من توفر المنتجات وصحة البيانات.', 'Could not place order. Check stock and fields.'));
        }
        return;
      }

      const order = data.order;
      const waNumber = (settings.whatsapp_number || '967778998833').replace(/\D/g, '');

      const itemLines = cart
        .map((item, idx) => {
          const title = lang === 'ar' ? item.name_ar : item.name_en;
          const details: string[] = [];
          if (item.color) details.push(lang === 'ar' ? item.color.name_ar : item.color.name_en);
          if (item.size) details.push(`${t('القياس', 'Size')}: ${item.size}`);
          if (item.measurement) details.push(`${t('المقاس', 'Measurement')}: ${item.measurement}`);
          if (item.packageSizes) {
            details.push(
              Object.entries(item.packageSizes)
                .map(([k, v]) => `${k}: ${v}`)
                .join(' / ')
            );
          }
          const linePrice = formatPrice(item.unitPriceYer * item.quantity, currency);
          return `${idx + 1}. ${title} (${details.join(' - ')}) x${item.quantity} = ${linePrice}`;
        })
        .join('\n');

      const totalDisplay =
        currency !== 'YER'
          ? `${formatPrice(order.total_yer, currency)} (${t('ما يعادل', 'equiv.')} ${formatPrice(order.total_yer, 'YER')})`
          : formatPrice(order.total_yer, 'YER');

      const depositDisplay =
        currency !== 'YER'
          ? `${formatPrice(order.deposit_yer, currency)} (${t('ما يعادل', 'equiv.')} ${formatPrice(order.deposit_yer, 'YER')})`
          : formatPrice(order.deposit_yer, 'YER');

      const message = [
        `Sovereign Saddle — ${t('تأكيد حجز طلب جديد', 'New Booking Confirmation')}`,
        `${t('كود / رقم الطلب', 'Order Code')}: ${order.order_number}`,
        `${t('العميل', 'Customer')}: ${customerName}`,
        `${t('الجوال', 'Phone')}: ${customerPhone}`,
        `${t('المدينة', 'City')}: ${lang === 'ar' ? selectedCity?.name_ar : selectedCity?.name_en}`,
        `${t('رابط الموقع الجغرافي (GPS)', 'GPS Location Link')}: ${gpsLocation.mapUrl}`,
        gpsLocation.label ? `${t('معلم قريب', 'Landmark')}: ${gpsLocation.label}` : '',
        `---`,
        `${t('المنتجات', 'Items')}:`,
        itemLines,
        `---`,
        `${t('العملة المختارة', 'Currency')}: ${currency}`,
        appliedCoupon ? `${t('الكوبون', 'Coupon')}: ${appliedCoupon.code} (-${formatPrice(discountYer, currency)})` : '',
        `${t('التوصيل', 'Delivery')}: ${formatPrice(deliveryYer, currency)}`,
        `${t('الإجمالي النهائي', 'Final Total')}: ${totalDisplay}`,
        `${t('العربون المطلوب (50%)', 'Required 50% Deposit')}: ${depositDisplay}`,
        notes ? `${t('ملاحظات', 'Notes')}: ${notes}` : '',
        `${t('الشروط', 'Terms')}: ${t('تمت الموافقة على شروط الحجز وسياسة الاستيراد والاستبدال', 'Booking Terms & Import Policy Accepted')}`,
      ]
        .filter(Boolean)
        .join('\n');

      clearCart();
      setSuccessOrderNum(order.order_number);
      setSuccessWaUrl(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`);
      setSuccessOpen(true);
    } catch {
      setError(t('حدث خطأ في الشبكة.', 'Network error.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14 max-md:max-w-full max-md:overflow-x-hidden">
      <div className="mb-8 border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
          {t('إتمام الحجز الآمن', 'Secured Booking Checkout')}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
          {t('مراجعة الطلب وتأكيد العربون', 'Order Review & Deposit')}
        </h1>
      </div>

      <form onSubmit={handleConfirmOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Delivery & Payment Info */}
        <div className="lg:col-span-7 space-y-8 min-w-0 max-md:max-w-full">
          {/* Customer & Shipping */}
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-5">
            <h2 className="text-[12px] uppercase tracking-[0.18em] font-semibold">
              {t('1. بيانات العميل والتوصيل', '1. Client & Delivery Details')}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                  {t('الاسم الكامل *', 'Full Name *')}
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                  {t('رقم الجوال / واتساب *', 'Phone / WhatsApp *')}
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="77xxxxxxx"
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                  {t('المدينة / المحافظة *', 'City / Governorate *')}
                </label>
                <select
                  value={cityId}
                  onChange={(e) => setCityId(Number(e.target.value))}
                  className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'ar' ? c.name_ar : c.name_en} ({formatPrice(c.fee_yer)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <LocationPicker
                  value={gpsLocation}
                  onChange={setGpsLocation}
                  lang={lang}
                  required={true}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
                {t('ملاحظات الطلب (اختياري)', 'Order Notes (Optional)')}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>
          </div>

          {/* Bank / Exchange Transfer Accounts */}
          <div className="border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5 md:p-6 space-y-4">
            <h2 className="text-[12px] uppercase tracking-[0.18em] font-semibold">
              {t('2. حسابات تحويل العربون (50%)', '2. Deposit Transfer Accounts (50%)')}
            </h2>
            <p className="text-[12px] text-[#5C554E] dark:text-[#A89E93]">
              {t(
                'انسخ أحد أرقام الحسابات التالية لتحويل قيمة العربون، ثم أرفق إيصال الحوالة عبر الواتساب بعد تأكيد الطلب.',
                'Copy one of the verified accounts below to transfer the 50% deposit, then share the receipt on WhatsApp.'
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {banks.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] p-4 flex flex-col justify-between gap-2 min-w-0 max-md:max-w-full"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                      {lang === 'ar' ? b.bank_name_ar : b.bank_name_en}
                    </p>
                    <p className="text-[12px] mt-0.5 break-words">{b.account_holder}</p>
                    <p className="text-[14px] font-mono font-semibold mt-1 tracking-wider break-all">{b.account_number}</p>
                    {(b.notes_ar || b.notes_en) && (
                      <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93] mt-1">
                        {lang === 'ar' ? b.notes_ar : b.notes_en}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => copyAccount(b.id, b.account_number)}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[11px] hover:border-[#7C4728]"
                  >
                    {copiedId === b.id ? (
                      <>
                        <Check size={13} strokeWidth={1.25} className="text-[#15803D]" />
                        <span>{t('تم النسخ', 'Copied')}</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} strokeWidth={1.25} />
                        <span>{t('نسخ الرقم', 'Copy Number')}</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Coupon, Summary & Confirm */}
        <div className="lg:col-span-5 space-y-6 min-w-0 max-md:max-w-full">
          <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] p-5 md:p-6 space-y-5 min-w-0 max-md:max-w-full">
            <h2 className="text-[12px] uppercase tracking-[0.18em] font-semibold">
              {t('ملخص الطلب والفاتورة', 'Order Summary')}
            </h2>

            {/* Coupon */}
            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('كوبون الخصم', 'Promo Code')}
              </label>
              <div className="flex gap-2 min-w-0 w-full">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="SOV10"
                  className="flex-1 min-w-0 w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3 py-2 outline-none focus:border-[#7C4728] uppercase"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="shrink-0 max-md:px-4 px-5 py-2 border border-[#111111] dark:border-[#F2ECE4] text-[11px] uppercase tracking-wider font-medium hover:bg-[#111111] hover:text-white dark:hover:bg-[#F2ECE4] dark:hover:text-[#12100E] transition-colors"
                >
                  {t('تطبيق', 'Apply')}
                </button>
              </div>
              {couponMsg && (
                <p className={`mt-1.5 text-[11px] ${appliedCoupon ? 'text-[#15803D]' : 'text-[#8B1E24]'}`}>
                  {couponMsg}
                </p>
              )}
            </div>

            {/* Price Breakdown */}
            <div className="border-t border-[#E6E1D8] dark:border-[#2E261F] pt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[#5C554E] dark:text-[#A89E93]">{t('المجموع الفرعي', 'Subtotal')}</span>
                <span>{formatPrice(cartSubtotalYer)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5C554E] dark:text-[#A89E93]">{t('تكلفة التوصيل', 'Delivery Fee')}</span>
                <span>{formatPrice(deliveryYer)}</span>
              </div>
              {discountYer > 0 && (
                <div className="flex justify-between text-[#8B1E24]">
                  <span>{t('الخصم', 'Discount')}</span>
                  <span>-{formatPrice(discountYer)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#E6E1D8] dark:border-[#2E261F] pt-3 text-[15px] font-semibold">
                <span>{t('الإجمالي النهائي', 'Final Total')}</span>
                <div className="text-end">
                  <div>{formatPrice(totalYer)}</div>
                  {currency !== 'YER' && (
                    <div className="text-[11px] font-normal text-[#5C554E] dark:text-[#A89E93]">
                      ({t('ما يعادل', 'equiv.')} {formatPrice(totalYer, 'YER')})
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center bg-[#F8F7F4] dark:bg-[#1E1915] border border-[#7C4728]/40 px-3.5 py-3 mt-3">
                <span className="text-[12px] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                  {t('العربون المطلوب تحويله (50%)', 'Required 50% Deposit')}
                </span>
                <div className="text-end font-semibold text-[#7C4728] dark:text-[#C59B6D]">
                  <div>{formatPrice(depositYer)}</div>
                  {currency !== 'YER' && (
                    <div className="text-[10px] font-normal">
                      ({formatPrice(depositYer, 'YER')})
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Mandatory Terms Checkbox */}
            <label className="flex items-start gap-3 cursor-pointer pt-2 border-t border-[#E6E1D8] dark:border-[#2E261F]">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#7C4728]"
              />
              <span className="text-[12px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">
                {t(
                  'أقر بقراءة والموافقة على شروط الحجز وسياسة الاستيراد والاستبدال',
                  'I confirm that I have read and agree to the booking terms, import policy, and exchange conditions'
                )}{' '}
                <Link to="/policy" target="_blank" className="text-[#7C4728] dark:text-[#C59B6D] underline">
                  ({t('عرض السياسة', 'View Policy')})
                </Link>
              </span>
            </label>

            <button
              type="submit"
              disabled={!termsAccepted || submitting}
              className="w-full rounded-xl flex items-center justify-center gap-2 py-4 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-[0.2em] font-semibold hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ShieldCheck size={16} strokeWidth={1.25} />
              <span>
                {submitting
                  ? t('جاري تسجيل الطلب...', 'Registering Order...')
                  : t('تأكيد الحجز عبر واتساب', 'Confirm Booking via WhatsApp')}
              </span>
            </button>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#8B1E24] bg-[#8B1E24]/5 px-4 py-3 text-[12px] leading-relaxed text-[#8B1E24]"
              >
                {error}
              </div>
            )}
          </div>
        </div>
      </form>

      <SuccessModal
        open={successOpen}
        orderNumber={successOrderNum}
        whatsappUrl={successWaUrl}
        onClose={() => {
          setSuccessOpen(false);
          navigate('/orders');
        }}
      />
    </div>
  );
}
