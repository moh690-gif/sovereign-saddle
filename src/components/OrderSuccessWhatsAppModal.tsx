import React, { useEffect, useRef } from 'react';
import { CheckCircle2, MessageCircle, MapPin, Copy, Check, X } from 'lucide-react';
import { OrderWhatsAppPayload, openWhatsAppWithOrder } from '../utils/whatsappOrderMessage';

interface OrderSuccessWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderPayload: OrderWhatsAppPayload | null;
  autoRedirectToWhatsApp?: boolean;
}

export const OrderSuccessWhatsAppModal: React.FC<OrderSuccessWhatsAppModalProps> = ({
  isOpen,
  onClose,
  orderPayload,
  autoRedirectToWhatsApp = true,
}) => {
  const [copied, setCopied] = React.useState(false);
  const launchedRef = useRef<string | null>(null);

  useEffect(() => {
    if (isOpen && orderPayload && autoRedirectToWhatsApp) {
      if (launchedRef.current !== orderPayload.orderCode) {
        launchedRef.current = orderPayload.orderCode;
        const timer = setTimeout(() => {
          openWhatsAppWithOrder(orderPayload);
        }, 700);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, orderPayload, autoRedirectToWhatsApp]);

  if (!isOpen || !orderPayload) return null;

  const mapLink =
    orderPayload.gpsLocation?.mapUrl ||
    (orderPayload.gpsLocation?.lat && orderPayload.gpsLocation?.lng
      ? `https://www.google.com/maps?q=${orderPayload.gpsLocation.lat},${orderPayload.gpsLocation.lng}`
      : '');

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(orderPayload.orderCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 left-4 rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-stone-900 dark:text-white">
            تم تسجيل طلبك بنجاح!
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            تم إصدار كود الطلب الخاص بك وتجهيز رسالة الواتساب متضمنة رابط موقعك الجغرافي.
          </p>
        </div>

        {/* Order Code Box */}
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-4 text-center space-y-2">
          <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
            كود الطلب الخاص بك (للتتبع والمراسلة):
          </span>
          <div className="flex items-center justify-center gap-2">
            <span className="font-mono text-2xl font-extrabold tracking-wider text-amber-900 dark:text-amber-400" dir="ltr">
              {orderPayload.orderCode}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              title="نسخ الكود"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-stone-900 px-2.5 py-1 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-amber-100 transition cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>
        </div>

        {/* Attached GPS Location Preview */}
        {mapLink && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-stone-200">
              <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>تم إرفاق رابط موقعك الجغرافي (GPS)</span>
            </span>
            <a
              href={mapLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-800 dark:text-amber-400 font-semibold hover:underline shrink-0"
            >
              معاينة
            </a>
          </div>
        )}

        {/* Primary WhatsApp Send Button */}
        <button
          type="button"
          onClick={() => openWhatsAppWithOrder(orderPayload)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow-md transition cursor-pointer"
        >
          <MessageCircle className="h-5 w-5" />
          <span>إرسال الطلب + كود الطلب + الموقع عبر واتساب</span>
        </button>
      </div>
    </div>
  );
};

export default OrderSuccessWhatsAppModal;
