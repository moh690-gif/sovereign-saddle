import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { EquestrianPattern, SignatureBars } from '../components/BrandElements';

export function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang, categories, products, t } = useStore();

  const category = categories.find((c) => c.slug === slug);
  const categoryProducts = category
    ? products.filter((p) => p.category_id === category.id)
    : [];

  if (!category) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-24 text-center space-y-4 min-h-[65vh]">
        <h1 className="font-editorial text-3xl">{t('القسم غير موجود', 'Category Not Found')}</h1>
        <Link
          to="/shop"
          className="inline-block px-7 py-3 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-widest"
        >
          {t('تصفح المتجر الكامل', 'Browse Full Shop')}
        </Link>
      </div>
    );
  }

  const isPackages = category.slug === 'special-packages';

  return (
    <div
      className={`relative overflow-hidden min-h-[70vh] ${
        isPackages ? 'bg-[#F8F7F4] dark:bg-[#1E1915]' : ''
      }`}
    >
      {isPackages && <EquestrianPattern id="category-packages-pattern" />}

      <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-6 mb-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-3">
              <SignatureBars height={14} className="text-[#7C4728] dark:text-[#C59B6D]" />
              <span className="text-[10px] uppercase tracking-[0.26em] text-[#7C4728] dark:text-[#C59B6D]">
                {t('قسم حصري', 'Curated Collection')}
              </span>
            </div>
            <h1 className="font-editorial text-3xl md:text-5xl font-medium">
              {lang === 'ar' ? category.name_ar : category.name_en}
            </h1>
            {(category.description_ar || category.description_en) && (
              <p className="text-[13px] md:text-[14px] text-[#5C554E] dark:text-[#A89E93] leading-relaxed">
                {lang === 'ar' ? category.description_ar : category.description_en}
              </p>
            )}
          </div>

          <Link
            to="/shop"
            className="text-[11px] uppercase tracking-[0.18em] text-[#7C4728] dark:text-[#C59B6D] underline self-start md:self-auto"
          >
            {t('عرض جميع الأقسام', 'View All Collections')}
          </Link>
        </div>

        {categoryProducts.length === 0 ? (
          <div className="py-16 text-center space-y-4">
            <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
              {t('لا توجد منتجات في هذا القسم حالياً.', 'No items in this category yet.')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
            {categoryProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
