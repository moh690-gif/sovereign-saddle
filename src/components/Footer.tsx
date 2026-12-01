import React from 'react';
import { Link } from 'react-router-dom';
import { Instagram, MessageCircle, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo, EquestrianPattern, SignatureBars } from './BrandElements';

export function Footer() {
  const { lang, settings, categories, t } = useStore();
  const waNum = (settings.whatsapp_number || '967778998833').replace(/\D/g, '');
  const rawIg = (settings.instagram_url || 'https://instagram.com/sov_sdl').trim();
  const igUrl = rawIg.startsWith('http') ? rawIg : `https://instagram.com/${rawIg.replace(/^@/, '')}`;
  const igHandle = '@' + (igUrl.replace(/\/+$/, '').split('/').pop() || 'sov_sdl').replace(/^@/, '');

  return (
    <footer className="relative overflow-hidden bg-[#F8F7F4] dark:bg-[#1E1915] border-t border-[#E6E1D8] dark:border-[#2E261F] pb-20 md:pb-0 text-[#111111] dark:text-[#F2ECE4]">
      <EquestrianPattern id="footer-pattern" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-6 py-12 md:py-16 max-md:max-w-full">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand Column */}
          <div className="md:col-span-5 space-y-5 min-w-0 max-md:max-w-full">
            <BrandLogo />
            <p className="text-[13px] leading-relaxed text-[#5C554E] dark:text-[#A89E93] max-w-md">
              {t(
                'Sovereign Saddle — مركز ومستلزمات الفروسية الفاخرة في صنعاء. نجمع بين حرفية الجلود الأصيلة، معدات الحماية المعتمدة، والطلب المباشر من أرقى الدور العالمية.',
                'Sovereign Saddle — Equestrian Center & Bespoke Supplies in Sana’a. Curating certified protection, fine leather saddlery, and tailored equestrian attire.'
              )}
            </p>
            <div className="flex items-center gap-2 text-[12px] text-[#7C4728] dark:text-[#C59B6D]">
              <MapPin size={15} strokeWidth={1.25} />
              <span>{t('صنعاء — الجمهورية اليمنية', "Sana'a — Republic of Yemen")}</span>
            </div>
          </div>

          {/* Collections */}
          <div className="md:col-span-3 space-y-4 min-w-0 max-md:max-w-full">
            <h4 className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
              {t('الأقسام', 'Collections')}
            </h4>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <Link to="/shop" className="hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors">
                  {t('جميع المنتجات', 'Full Shop')}
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/category/${c.slug}`}
                    className="hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors"
                  >
                    {lang === 'ar' ? c.name_ar : c.name_en}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Client Care & Direct Contact */}
          <div className="md:col-span-4 space-y-4 min-w-0 max-md:max-w-full">
            <h4 className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#7C4728] dark:text-[#C59B6D]">
              {t('خدمة الفرسان والسياسات', 'Client Concierge')}
            </h4>
            <ul className="space-y-2.5 text-[13px]">
              <li>
                <Link to="/track" className="hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors">
                  {t('تتبع حالة الطلب', 'Track Order')}
                </Link>
              </li>
              <li>
                <Link to="/policy" className="hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors">
                  {t('سياسة الاستيراد والشروط والأحكام', 'Import Policy & Terms')}
                </Link>
              </li>
              <li>
                <Link to="/saved" className="hover:text-[#7C4728] dark:hover:text-[#C59B6D] transition-colors">
                  {t('قائمة المحفوظات', 'Saved Items')}
                </Link>
              </li>
            </ul>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={`https://wa.me/${waNum}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#111111] dark:border-[#F2ECE4] text-[12px] hover:bg-[#111111] hover:text-white dark:hover:bg-[#F2ECE4] dark:hover:text-[#12100E] transition-colors"
              >
                <MessageCircle size={15} strokeWidth={1.25} />
                <span>{t('واتساب المباشر', 'WhatsApp')}</span>
              </a>
              <a
                href={igUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] hover:border-[#7C4728] dark:hover:border-[#C59B6D] transition-colors"
              >
                <Instagram size={15} strokeWidth={1.25} />
                <span>{igHandle}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E6E1D8] dark:border-[#2E261F] flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] text-[#6D655D] dark:text-[#A89E93] tracking-wider">
            © {new Date().getFullYear()} Sovereign Saddle — {t('جميع الحقوق محفوظة', 'All Rights Reserved')}
          </p>
          <SignatureBars height={14} className="text-[#111111] dark:text-[#F2ECE4]" />
        </div>
      </div>
    </footer>
  );
}
