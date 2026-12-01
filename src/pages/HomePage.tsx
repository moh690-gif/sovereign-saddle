import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { SignatureBars, SignatureDivider } from '../components/BrandElements';
import { ProductCard } from '../components/ProductCard';
import { CustomOrderSection } from '../components/CustomOrderSection';
import { parseHomeTabsConfig, getProductsForHomeTab } from '../utils/homeTabs';
import type { HomeFilterTabKey } from '../types';

export function HomePage() {
  const { lang, slides, categories, products, settings, t } = useStore();
  const [activeSlide, setActiveSlide] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const homeTabs = useMemo(() => parseHomeTabsConfig(settings.home_tabs_config), [settings.home_tabs_config]);
  const [activeHomeTab, setActiveHomeTab] = useState<HomeFilterTabKey>(homeTabs[0]?.key || 'for_you');

  useEffect(() => {
    if (!homeTabs.some((tb) => tb.key === activeHomeTab) && homeTabs[0]) {
      setActiveHomeTab(homeTabs[0].key);
    }
  }, [homeTabs, activeHomeTab]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const currentSlide = slides[activeSlide];

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(diff) > 45) {
      if (diff > 0) {
        setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
      } else {
        setActiveSlide((prev) => (prev + 1) % slides.length);
      }
    }
    touchStartX.current = null;
  };

  const tabProducts = useMemo(
    () => getProductsForHomeTab(products, activeHomeTab, settings).slice(0, 8),
    [products, activeHomeTab, settings]
  );

  const resolveSlideRoute = (ctaLink?: string) => {
    if (!ctaLink || ctaLink === '#catalog') return '/shop';
    if (ctaLink === '#cat-horse-gear') return '/shop?category=horse-gear';
    if (ctaLink === '#cat-special-packages') return '/shop?category=special-packages';
    if (ctaLink.startsWith('#cat-')) return `/shop?category=${ctaLink.replace('#cat-', '')}`;
    if (ctaLink.startsWith('/category/')) return `/shop?category=${ctaLink.replace('/category/', '')}`;
    return ctaLink;
  };

  const brandEyebrow = lang === 'ar'
    ? settings.home_brand_eyebrow_ar || 'صنعاء — دار الفروسية'
    : settings.home_brand_eyebrow_en || "Sana'a — Equestrian Atelier";
  const brandTitle = lang === 'ar'
    ? settings.home_brand_title_ar || 'حرفية السروج الأصيلة وتجهيزات الفارس بمعايير الدور العالمية'
    : settings.home_brand_title_en || 'Heritage Saddlery & Rider Protection Crafted to Global Standards';
  const brandDesc = lang === 'ar'
    ? settings.home_brand_desc_ar || 'نختار بعناية خوذ الحماية المعتمدة، ملابس العروض المفصلة، ومعدات الخيل من أرقى الجلود الطبيعية مع خدمة الاستيراد المباشر.'
    : settings.home_brand_desc_en || 'Curating certified helmets, tailored competition apparel, and vegetable-tanned tack alongside bespoke global sourcing.';
  const brandCta = lang === 'ar'
    ? settings.home_brand_cta_ar || 'تصفح المتجر الكامل'
    : settings.home_brand_cta_en || 'Explore Full Shop';

  const categoriesEyebrow = lang === 'ar'
    ? settings.home_categories_eyebrow_ar || 'تصفح حسب القسم'
    : settings.home_categories_eyebrow_en || 'Browse Collections';
  const categoriesTitle = lang === 'ar'
    ? settings.home_categories_title_ar || 'الأقسام الرئيسية'
    : settings.home_categories_title_en || 'Shop by Category';

  const featuredEyebrow = lang === 'ar'
    ? settings.home_featured_eyebrow_ar || 'مختارات الدار'
    : settings.home_featured_eyebrow_en || 'Signature Selection';
  const featuredTitle = lang === 'ar'
    ? settings.home_featured_title_ar || 'أبرز المنتجات المختارة'
    : settings.home_featured_title_en || 'Featured Pieces';
  const featuredCta = lang === 'ar'
    ? settings.home_featured_cta_ar || 'عرض الكل'
    : settings.home_featured_cta_en || 'View All';

  return (
    <div className="min-h-screen">
      {/* 1. 3-Slide Luxury Editorial Hero Slider (Rounded Soft Card on Mobile & Laptop) */}
      {slides.length > 0 && currentSlide && (
        <section
          className="relative w-auto max-md:h-[50vh] max-md:min-h-[340px] max-md:max-h-[420px] max-md:mx-3 max-md:mt-2 rounded-2xl md:h-[82vh] md:min-h-[460px] md:max-h-[820px] md:mx-6 md:mt-3 overflow-hidden bg-[#12100E] border border-[#E6E1D8] dark:border-[#2E261F]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={currentSlide.id}
              initial={{ opacity: 0.4, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0.3 }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
              className="absolute inset-0"
            >
              <img
                src={currentSlide.image_url}
                alt={lang === 'ar' ? currentSlide.title_ar : currentSlide.title_en}
                loading={activeSlide === 0 ? 'eager' : 'lazy'}
                fetchPriority={activeSlide === 0 ? 'high' : 'auto'}
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15" />
            </motion.div>
          </AnimatePresence>

          <div className="relative z-10 h-full max-w-7xl mx-auto px-4 md:px-6 flex flex-col justify-end pb-7 md:pb-16">
            <motion.div
              key={`txt-${currentSlide.id}-${lang}`}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="max-w-2xl text-white"
            >
              <div className="flex items-center gap-2.5 md:gap-3 mb-2 md:mb-3">
                <SignatureBars height={14} color="#FFFFFF" />
                <span className="text-[9px] md:text-[11px] uppercase tracking-[0.24em] md:tracking-[0.28em] text-[#E6E1D8]">
                  {lang === 'ar' ? currentSlide.eyebrow_ar : currentSlide.eyebrow_en}
                </span>
              </div>
              <h1 className="font-editorial text-2xl sm:text-4xl md:text-6xl font-medium leading-[1.1] whitespace-pre-line mb-2.5 md:mb-4">
                {lang === 'ar' ? currentSlide.title_ar : currentSlide.title_en}
              </h1>
              <p className="text-[12px] md:text-[15px] text-white/85 max-w-lg leading-relaxed mb-4 md:mb-7 max-md:line-clamp-2">
                {lang === 'ar' ? currentSlide.subtitle_ar : currentSlide.subtitle_en}
              </p>
              <Link
                to={resolveSlideRoute(currentSlide.cta_link)}
                className="inline-flex items-center gap-2 bg-white text-[#111111] rounded-xl max-md:px-5 max-md:py-2.5 md:px-7 md:py-3.5 text-[10px] md:text-[11px] uppercase tracking-[0.2em] md:tracking-[0.22em] font-semibold hover:bg-[#7C4728] hover:text-white transition-colors"
              >
                <span>{lang === 'ar' ? currentSlide.cta_label_ar : currentSlide.cta_label_en}</span>
                <ArrowUpRight size={14} strokeWidth={1.25} />
              </Link>
            </motion.div>
          </div>

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length)}
                aria-label="Previous slide"
                className="hidden md:flex absolute top-1/2 start-5 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center border border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#111111] transition-colors"
              >
                <ChevronLeft size={18} strokeWidth={1.25} className="rtl:rotate-180" />
              </button>
              <button
                type="button"
                onClick={() => setActiveSlide((prev) => (prev + 1) % slides.length)}
                aria-label="Next slide"
                className="hidden md:flex absolute top-1/2 end-5 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center border border-white/35 bg-black/25 text-white hover:bg-white hover:text-[#111111] transition-colors"
              >
                <ChevronRight size={18} strokeWidth={1.25} className="rtl:rotate-180" />
              </button>

              <div className="absolute bottom-4 md:bottom-5 end-4 md:end-8 z-20 flex items-center gap-2">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-[2px] transition-all duration-300 ${
                      idx === activeSlide ? 'w-8 md:w-10 bg-white' : 'w-3.5 md:w-4 bg-white/40'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {/* 2. Concise Editorial Brand Note + Unified 6 Categories (Circles on Mobile, Architectural Cards on Desktop) */}
      <section className="max-w-7xl mx-auto px-4 md:px-6 pt-8 md:pt-16 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-end border-b border-[#E6E1D8] dark:border-[#2E261F] pb-7 md:pb-10">
          <div className="lg:col-span-6 space-y-2.5 md:space-y-3">
            <div className="flex items-center gap-3">
              <SignatureBars height={14} className="text-[#7C4728] dark:text-[#C59B6D]" />
              <span className="text-[10px] uppercase tracking-[0.26em] text-[#7C4728] dark:text-[#C59B6D]">
                {brandEyebrow}
              </span>
            </div>
            <h2 className="font-editorial text-2xl md:text-4xl font-medium leading-tight">
              {brandTitle}
            </h2>
          </div>

          <div className="lg:col-span-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 md:gap-5">
            <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] leading-relaxed max-w-md">
              {brandDesc}
            </p>
            <Link
              to="/shop"
              className="shrink-0 inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px] uppercase tracking-[0.2em] font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors"
            >
              <span>{brandCta}</span>
              <ArrowUpRight size={14} strokeWidth={1.25} />
            </Link>
          </div>
        </div>

        {/* Category Section Title */}
        <div className="pt-6 md:pt-8 flex items-end justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#7C4728] dark:text-[#C59B6D]">
              {categoriesEyebrow}
            </p>
            <h3 className="font-editorial text-xl md:text-2xl font-medium mt-0.5">
              {categoriesTitle}
            </h3>
          </div>
        </div>

        {/* Mobile Categories: Balanced 3x2 Grid of 6 Image Circles */}
        <div className="md:hidden grid grid-cols-3 gap-x-3 gap-y-4 px-1 pt-5">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group flex flex-col items-center gap-2 text-center"
            >
              <div className="h-[74px] w-[74px] rounded-full overflow-hidden border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-0.5 transition-transform duration-300 group-active:scale-95">
                <img
                  src={cat.image_url || '/logo.webp'}
                  alt={lang === 'ar' ? cat.name_ar : cat.name_en}
                  loading="lazy"
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <span className="text-[11px] font-medium leading-tight text-[#111111] dark:text-[#F2ECE4] line-clamp-2">
                {lang === 'ar' ? cat.name_ar : cat.name_en}
              </span>
            </Link>
          ))}
        </div>

        {/* Desktop Categories: Architectural Luxury Cards (01 to 06) with Soft Curves */}
        <div className="hidden md:grid md:grid-cols-3 gap-4 pt-6">
          {categories.map((cat, idx) => (
            <Link
              key={cat.id}
              to={`/shop?category=${cat.slug}`}
              className="group rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5 flex flex-col justify-between gap-4 hover:border-[#7C4728] dark:hover:border-[#C59B6D] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#7C4728] dark:text-[#C59B6D]">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <ArrowUpRight
                  size={15}
                  strokeWidth={1.25}
                  className="text-[#5C554E] group-hover:text-[#7C4728] dark:group-hover:text-[#C59B6D] transition-colors"
                />
              </div>
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-editorial text-xl font-medium">
                    {lang === 'ar' ? cat.name_ar : cat.name_en}
                  </h3>
                  <p className="mt-1 text-[11px] text-[#5C554E] dark:text-[#A89E93] line-clamp-2">
                    {lang === 'ar' ? cat.description_ar : cat.description_en}
                  </p>
                </div>
                {cat.image_url && (
                  <img
                    src={cat.image_url}
                    alt={lang === 'ar' ? cat.name_ar : cat.name_en}
                    loading="lazy"
                    className="h-12 w-12 rounded-full object-cover border border-[#E6E1D8] dark:border-[#2E261F] shrink-0"
                  />
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 md:px-6">
        <SignatureDivider />
      </div>

      {/* 3. Admin-Configurable Quick Filter Tabs & Selected Products Grid */}
      <section className="max-w-7xl mx-auto px-4 md:px-6 pb-14">
        <div className="flex items-end justify-between mb-5">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
              {featuredEyebrow}
            </p>
            <h2 className="font-editorial text-2xl md:text-4xl font-medium mt-1">
              {featuredTitle}
            </h2>
          </div>
          <Link
            to="/shop"
            className="text-[11px] uppercase tracking-[0.18em] text-[#7C4728] dark:text-[#C59B6D] underline"
          >
            {featuredCta}
          </Link>
        </div>

        {/* 4 Configurable Filter Tabs (Synced Mobile & Desktop) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-5 mb-2">
          {homeTabs.map((tb) => {
            const active = activeHomeTab === tb.key;
            return (
              <button
                key={tb.key}
                type="button"
                onClick={() => setActiveHomeTab(tb.key)}
                className={`shrink-0 px-4 py-2 text-[12px] font-medium rounded-xl border transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                    : 'border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] text-[#111111] dark:text-[#F2ECE4] hover:border-[#7C4728]'
                }`}
              >
                {lang === 'ar' ? tb.label_ar : tb.label_en}
              </button>
            );
          })}
        </div>

        {tabProducts.length === 0 ? (
          <div className="py-14 text-center text-[13px] text-[#5C554E] dark:text-[#A89E93]">
            {t('لا توجد منتجات محددة في هذا التبويب حالياً.', 'No products assigned to this tab yet.')}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
            {tabProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Global Custom Order Banner & Form */}
      <CustomOrderSection />
    </div>
  );
}
