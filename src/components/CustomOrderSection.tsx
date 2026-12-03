import React, { useState, useEffect } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { EquestrianPattern, SignatureBars } from './BrandElements';
import { SuccessModal } from './SuccessModal';
import { compressImageForUpload } from '../utils/imageUpload';
import { LocationPicker, LocationData } from './LocationPicker';

export function CustomOrderSection({ standalone = false }: { standalone?: boolean }) {
  const { lang, user, openAuthModal, settings, t } = useStore();

  const [customName, setCustomName] = useState(user?.name || '');
  const [customPhone, setCustomPhone] = useState(user?.phone || '');
  const [prodName, setProdName] = useState('');
  const [prodUrl, setProdUrl] = useState('');
  const [colorSize, setColorSize] = useState('');
  const [gpsLocation, setGpsLocation] = useState<LocationData | null>(
    (user as any)?.gps_location || null
  );
  const [customNotes, setCustomNotes] = useState('');
  const [customFile, setCustomFile] = useState<File | null>(null);
  const [customError, setCustomError] = useState('');
  const [submittingCustom, setSubmittingCustom] = useState(false);

  const [successOpen, setSuccessOpen] = useState(false);
  const [successOrderNum, setSuccessOrderNum] = useState('');
  const [successWaUrl, setSuccessWaUrl] = useState('');

  useEffect(() => {
    if (user) {
      setCustomName((prev) => prev || user.name || '');
      setCustomPhone((prev) => prev || user.phone || '');
      if (!gpsLocation && (user as any)?.gps_location) {
        setGpsLocation((user as any).gps_location);
      }
    }
  }, [user, gpsLocation]);

  const submitCustomOrderCore = async () => {
    setCustomError('');
    if (!customName.trim() || !customPhone.trim() || !prodName.trim() || !prodUrl.trim()) {
      setCustomError(t('يرجى تعبئة الحقول المطلوبة.', 'Please fill in all required fields.'));
      return;
    }
    if (!gpsLocation?.mapUrl) {
      setCustomError(
        t(
          'يرجى تحديد موقعك الجغرافي (GPS) عبر زر تحديد الموقع لإرفاق رابط الخريطة.',
          'Please detect your GPS location so the map link is included.'
        )
      );
      return;
    }
    setSubmittingCustom(true);
    try {
      const fd = new FormData();
      fd.append('customer_name', customName.trim());
      fd.append('customer_phone', customPhone.trim());
      fd.append('product_name', prodName.trim());
      fd.append('product_url', prodUrl.trim());
      fd.append('color_size', colorSize.trim());
      fd.append('gps_location', JSON.stringify(gpsLocation));
      fd.append('notes', customNotes.trim());
      if (customFile) {
        const compressed = await compressImageForUpload(customFile);
        fd.append('image', compressed);
      }

      const res = await fetch('/api/custom-orders', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          openAuthModal(() => submitCustomOrderCore());
          return;
        }
        if (data.error === 'INVALID_URL') {
          setCustomError(t('يرجى إدخال رابط منتج صحيح يبدأ بـ https:// أو http://', 'Please enter a valid product link starting with https:// or http://'));
        } else if (data.error === 'FILE_TOO_LARGE') {
          setCustomError(t('حجم الصورة المرفقة كبير جداً (الحد الأقصى 10MB).', 'Attached image is too large (max 10MB).'));
        } else if (data.error === 'TOO_MANY_REQUESTS') {
          setCustomError(t('تم إرسال طلبات كثيرة، يرجى الانتظار قليلاً.', 'Too many requests. Please wait a moment.'));
        } else {
          setCustomError(t('تعذر إرسال الطلب الخاص، تأكد من صحة الرابط والبيانات.', 'Failed to submit request. Check URL and fields.'));
        }
        return;
      }

      const orderNum = data.customOrder.order_number;
      const waNumber = (settings.whatsapp_number || '967778998833').replace(/\D/g, '');
      const msg = [
        `Sovereign Saddle — ${t('طلب استيراد خاص من المواقع العالمية', 'Global Custom Order')}`,
        `${t('كود / رقم الطلب', 'Order Code')}: ${orderNum}`,
        `${t('الاسم', 'Customer')}: ${customName.trim()}`,
        `${t('الجوال', 'Phone')}: ${customPhone.trim()}`,
        `${t('المنتج', 'Product')}: ${prodName.trim()}`,
        `${t('الرابط', 'Link')}: ${prodUrl.trim()}`,
        colorSize.trim() ? `${t('اللون / المقاس', 'Color / Size')}: ${colorSize.trim()}` : '',
        `${t('رابط الموقع الجغرافي (GPS)', 'GPS Location Link')}: ${gpsLocation.mapUrl}`,
        gpsLocation.label ? `${t('معلم قريب', 'Landmark')}: ${gpsLocation.label}` : '',
        customNotes.trim() ? `${t('ملاحظات', 'Notes')}: ${customNotes.trim()}` : '',
        `${t('موافقة العميل', 'Policy')}: ${t('موافق على سياسة الاستيراد والطلب الخاص', 'Import Policy Accepted')}`,
      ]
        .filter(Boolean)
        .join('\n');

      setSuccessOrderNum(orderNum);
      setSuccessWaUrl(`https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`);
      setSuccessOpen(true);
      setProdName('');
      setProdUrl('');
      setColorSize('');
      setCustomNotes('');
      setCustomFile(null);
    } catch {
      setCustomError(t('حدث خطأ في الاتصال.', 'Connection error.'));
    } finally {
      setSubmittingCustom(false);
    }
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal(() => submitCustomOrderCore());
      return;
    }
    submitCustomOrderCore();
  };

  return (
    <section
      id="custom-order"
      className={`relative overflow-hidden bg-[#F8F7F4] dark:bg-[#1E1915] py-14 md:py-20 ${
        standalone ? 'min-h-[75vh]' : 'border-t border-[#E6E1D8] dark:border-[#2E261F]'
      }`}
    >
      <EquestrianPattern id="custom-order-pattern" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 md:px-6">
        <div className="rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white/95 dark:bg-[#12100E]/95 p-6 md:p-12">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-[#E6E1D8] dark:border-[#2E261F]">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-3">
                <SignatureBars height={14} className="text-[#111111] dark:text-[#F2ECE4]" />
                <span className="text-[10px] uppercase tracking-[0.26em] text-[#7C4728] dark:text-[#C59B6D]">
                  {t('الاستيراد المباشر — خدمة الكونسييرج', 'Global Sourcing Concierge')}
                </span>
              </div>
              {standalone ? (
                <h1 className="font-editorial text-3xl md:text-4xl font-medium">
                  {t('الطلب الخاص من المواقع العالمية', 'Global Custom Order')}
                </h1>
              ) : (
                <h2 className="font-editorial text-2xl md:text-4xl font-medium">
                  {t('الطلب الخاص من المواقع العالمية', 'Global Custom Order')}
                </h2>
              )}
              <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] leading-relaxed">
                {t(
                  'هل تبحثين أو تبحث عن قطعة محددة من أمازون، شي إن، أو دور الفروسية الأوروبية؟ أرسل الرابط وسنتكفل بالتسعير والشحن إلى بابك.',
                  'Looking for an exclusive piece from Amazon, Shein, or European saddleries? Submit the product link and our concierge will source and ship it.'
                )}
              </p>
            </div>
          </div>

          <form onSubmit={handleCustomSubmit} className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('اسم المنتج المطلوب *', 'Product Name *')}
              </label>
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder={t('مثال: خوذة Samshield Shadowmatt', 'e.g. Samshield Helmet')}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('رابط المنتج (Amazon / Shein / عالمي) *', 'Product URL (Amazon / Shein / Global) *')}
              </label>
              <input
                type="url"
                required
                value={prodUrl}
                onChange={(e) => setProdUrl(e.target.value)}
                placeholder="https://..."
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('اللون والمقاس المطلوب', 'Color & Size')}
              </label>
              <input
                type="text"
                value={colorSize}
                onChange={(e) => setColorSize(e.target.value)}
                placeholder={t('مثال: أسود - مقاس M', 'e.g. Black - Size M')}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('صورة اختيارية للمنتج', 'Optional Product Image')}
              </label>
              <label className="flex items-center justify-between border border-[#E6E1D8] dark:border-[#2E261F] px-3.5 py-2.5 cursor-pointer hover:border-[#7C4728]">
                <span className="text-[13px] text-[#5C554E] dark:text-[#A89E93] truncate">
                  {customFile ? customFile.name : t('اختر صورة من جهازك', 'Attach reference image')}
                </span>
                <Upload size={16} strokeWidth={1.25} />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => setCustomFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('الاسم الكامل *', 'Full Name *')}
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={t('اسم العميل', 'Your full name')}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('رقم الجوال / الواتساب *', 'Phone / WhatsApp *')}
              </label>
              <input
                type="tel"
                required
                value={customPhone}
                onChange={(e) => setCustomPhone(e.target.value)}
                placeholder="77xxxxxxx"
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div className="md:col-span-2">
              <LocationPicker
                value={gpsLocation}
                onChange={setGpsLocation}
                lang={lang}
                required={true}
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] uppercase tracking-wider mb-1.5 text-[#5C554E] dark:text-[#A89E93]">
                {t('ملاحظات إضافية', 'Additional Notes')}
              </label>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder={t('أي تفاصيل إضافية حول الطلب...', 'Any extra details...')}
                className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
              />
            </div>

            <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <p className="text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                {t(
                  'يتطلب إرسال الطلب الخاص تسجيل الدخول بحسابك لضمان متابعة الإشعارات.',
                  'Account sign-in is required to submit and track your custom order.'
                )}
              </p>
              <button
                type="submit"
                disabled={submittingCustom}
                className="px-8 py-3.5 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-[0.2em] font-semibold hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors disabled:opacity-50"
              >
                {submittingCustom
                  ? t('جاري الإرسال...', 'Submitting...')
                  : t('إرسال الطلب الخاص', 'Send Custom Request')}
              </button>
            </div>
            {customError && (
              <div
                role="alert"
                className="md:col-span-2 rounded-xl border border-[#8B1E24] bg-[#8B1E24]/5 px-4 py-2.5 text-[12px] text-[#8B1E24]"
              >
                {customError}
              </div>
            )}
          </form>
        </div>
      </div>

      <SuccessModal
        open={successOpen}
        orderNumber={successOrderNum}
        whatsappUrl={successWaUrl}
        onClose={() => setSuccessOpen(false)}
      />
    </section>
  );
}
