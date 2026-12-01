import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface SuccessModalProps {
  open: boolean;
  orderNumber: string;
  whatsappUrl: string;
  onClose: () => void;
}

export function SuccessModal({ open, orderNumber, whatsappUrl, onClose }: SuccessModalProps) {
  const { t } = useStore();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open || !whatsappUrl) return;
    setProgress(0);
    const start = Date.now();
    const duration = 2000;

    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.min(100, (elapsed / duration) * 100);
      setProgress(pct);
      if (elapsed >= duration) {
        clearInterval(timer);
        window.location.href = whatsappUrl;
      }
    }, 30);

    return () => clearInterval(timer);
  }, [open, whatsappUrl]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 w-full max-md:max-w-[92vw] rounded-2xl md:max-w-md bg-white dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] max-md:p-6 md:p-8 text-center"
          >
            {/* Animated Celebration Checkmark */}
            <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
                <motion.span
                  key={angle}
                  initial={{ scale: 0, opacity: 1 }}
                  animate={{
                    scale: [0, 1.2, 0.8],
                    opacity: [0, 1, 0],
                    x: Math.cos((angle * Math.PI) / 180) * 44,
                    y: Math.sin((angle * Math.PI) / 180) * 44,
                  }}
                  transition={{ duration: 0.9, delay: 0.25 + i * 0.03, ease: 'easeOut' }}
                  className="absolute h-1.5 w-1.5 bg-[#15803D]"
                />
              ))}

              <motion.svg viewBox="0 0 64 64" className="h-20 w-20" fill="none">
                <motion.circle
                  cx="32"
                  cy="32"
                  r="28"
                  stroke="#15803D"
                  strokeWidth="2"
                  strokeDasharray={180}
                  initial={{ strokeDashoffset: 180, opacity: 0.3 }}
                  animate={{ strokeDashoffset: 0, opacity: 1 }}
                  transition={{ duration: 0.45, ease: 'easeOut' }}
                />
                <motion.path
                  d="M20 33.5L28 41.5L45 23.5"
                  stroke="#15803D"
                  strokeWidth="2.5"
                  strokeLinecap="square"
                  strokeLinejoin="miter"
                  strokeDasharray={50}
                  initial={{ strokeDashoffset: 50 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: 0.4, delay: 0.3, ease: 'easeOut' }}
                />
              </motion.svg>
            </div>

            <p className="text-[11px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D] mb-2">
              {t('رقم الطلب المسجل', 'Registered Order Number')}
            </p>
            <div className="font-editorial text-3xl font-semibold tracking-widest text-[#111111] dark:text-[#F2ECE4] mb-4">
              {orderNumber}
            </div>

            <p className="text-[14px] leading-relaxed text-[#111111] dark:text-[#F2ECE4] mb-6">
              {t(
                'تم تسجيل طلبك بنجاح! جاري إتمام الطلب وتحويلك الآن إلى واتساب...',
                'Your order has been registered successfully! Redirecting you to WhatsApp...'
              )}
            </p>

            {/* 2-Second Progress Bar */}
            <div className="w-full h-[3px] bg-[#E6E1D8] dark:bg-[#2E261F] overflow-hidden mb-6">
              <div
                className="h-full bg-[#15803D] transition-all duration-75"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex flex-col gap-2.5">
              <a
                href={whatsappUrl}
                className="inline-flex items-center justify-center gap-2 w-full py-3 bg-[#15803D] text-white text-[12px] uppercase tracking-widest font-medium hover:opacity-95 transition-opacity"
              >
                <MessageCircle size={16} strokeWidth={1.25} />
                <span>{t('افتح واتساب الآن', 'Open WhatsApp Now')}</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="text-[11px] text-[#5C554E] dark:text-[#A89E93] underline pt-1"
              >
                {t('إغلاق النافذة', 'Close')}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
