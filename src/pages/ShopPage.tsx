import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SignatureDivider } from '../components/BrandElements';

export function ShopPage() {
  const { lang, categories, products, currency, convertCurrency, t } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const catParam = searchParams.get('category') || 'all';
  const qParam = searchParams.get('q') || '';

  const [selectedCat, setSelectedCat] = useState<string>(catParam);
  const [searchQuery, setSearchQuery] = useState<string>(qParam);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    setSelectedCat(catParam || 'all');
  }, [catParam]);

  useEffect(() => {
    setSearchQuery(qParam || '');
  }, [qParam]);

  const selectCategory = (slug: string) => {
    setSelectedCat(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  const filteredProducts = useMemo(() => {
    const minVal = minPriceInput.trim() ? Number(minPriceInput) : null;
    const maxVal = maxPriceInput.trim() ? Number(maxPriceInput) : null;
    const q = searchQuery.trim().toLowerCase();

    let list = products.filter((p) => {
      if (selectedCat !== 'all') {
        const cat = categories.find((c) => c.slug === selectedCat);
        if (!cat || p.category_id !== cat.id) return false;
      }

      if (q) {
        const match =
          p.name_ar.toLowerCase().includes(q) ||
          p.name_en.toLowerCase().includes(q) ||
          p.description_ar.toLowerCase().includes(q) ||
          p.description_en.toLowerCase().includes(q);
        if (!match) return false;
      }

      const effectiveYer =
        p.discount_price_yer && p.discount_price_yer > 0 ? p.discount_price_yer : p.price_yer;
      const effectiveDisplay = convertCurrency(effectiveYer);

      if (minVal !== null && !Number.isNaN(minVal) && effectiveDisplay < minVal) return false;
      if (maxVal !== null && !Number.isNaN(maxVal) && effectiveDisplay > maxVal) return false;

      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort(
        (a, b) =>
          (a.discount_price_yer || a.price_yer) - (b.discount_price_yer || b.price_yer)
      );
    } else if (sortBy === 'price_desc') {
      list = [...list].sort(
        (a, b) =>
          (b.discount_price_yer || b.price_yer) - (a.discount_price_yer || a.price_yer)
      );
    }

    return list;
  }, [products, categories, selectedCat, searchQuery, sortBy, minPriceInput, maxPriceInput, currency, convertCurrency]);

  const resetFilters = () => {
    setSelectedCat('all');
    setSearchQuery('');
    setSortBy('featured');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({}, { replace: true });
  };

  const activeCategoryObj = categories.find((c) => c.slug === selectedCat);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14 min-h-[70vh]">
      <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#7C4728] dark:text-[#C59B6D]">
            {t('المتجر الكامل', 'Complete Atelier Catalog')}
          </p>
          <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
            {activeCategoryObj
              ? lang === 'ar'
                ? activeCategoryObj.name_ar
                : activeCategoryObj.name_en
              : t('جميع مستلزمات الفروسية', 'All Equestrian Pieces')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-56">
            <Search size={14} strokeWidth={1.25} className="absolute top-3 start-3 text-[#6D655D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('ابحث عن منتج...', 'Search pieces...')}
              className="w-full rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-transparent ps-9 pe-8 py-2 text-[12px] outline-none focus:border-[#7C4728]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-2.5 end-2.5 text-[#6D655D]"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <span className="text-[12px] text-[#5C554E] dark:text-[#A89E93]">
            {filteredProducts.length} {t('قطعة', 'items')}
          </span>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] hover:border-[#7C4728] transition-colors"
          >
            <SlidersHorizontal size={14} strokeWidth={1.25} />
            <span>{t('الفلترة والسعر', 'Filter & Price')}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Pills (All 6+ Database Categories) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-4 mb-4">
        <button
          type="button"
          onClick={() => selectCategory('all')}
          className={`shrink-0 px-4 py-2 text-[11px] uppercase tracking-[0.14em] rounded-xl border transition-colors ${
            selectedCat === 'all'
              ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
              : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
          }`}
        >
          {t('الكل', 'All')}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => selectCategory(cat.slug)}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.12em] rounded-xl border transition-colors ${
              selectedCat === cat.slug
                ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
            }`}
          >
            {cat.image_url && (
              <img src={cat.image_url} alt="" className="h-5 w-5 rounded-full object-cover shrink-0" />
            )}
            <span>{lang === 'ar' ? cat.name_ar : cat.name_en}</span>
          </button>
        ))}
      </div>

      {/* Expandable Price & Sort Panel */}
      {filtersOpen && (
        <div className="mb-8 rounded-2xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-4 md:p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
              {t(`الحد الأدنى للسعر (${currency})`, `Min Price (${currency})`)}
            </label>
            <input
              type="number"
              min={0}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="0"
              className="w-full max-md:rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 outline-none focus:border-[#7C4728]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
              {t(`الحد الأقصى للسعر (${currency})`, `Max Price (${currency})`)}
            </label>
            <input
              type="number"
              min={0}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder={currency === 'SAR' ? '3000' : '400000'}
              className="w-full max-md:rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 outline-none focus:border-[#7C4728]"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider mb-1 text-[#5C554E] dark:text-[#A89E93]">
              {t('الترتيب', 'Sort By')}
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-full max-md:rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3 py-2 outline-none focus:border-[#7C4728]"
            >
              <option value="featured">{t('المختارة والأحدث', 'Featured & Latest')}</option>
              <option value="price_asc">{t('السعر: من الأقل للأعلى', 'Price: Low to High')}</option>
              <option value="price_desc">{t('السعر: من الأعلى للأقل', 'Price: High to Low')}</option>
            </select>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="py-2.5 px-4 max-md:rounded-xl border border-[#111111] dark:border-[#F2ECE4] text-[11px] uppercase tracking-wider hover:bg-[#111111] hover:text-white dark:hover:bg-[#F2ECE4] dark:hover:text-[#12100E] transition-colors"
          >
            {t('إعادة ضبط', 'Reset Filters')}
          </button>
        </div>
      )}

      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center space-y-4">
          <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
            {t('لا توجد منتجات مطابقة لخيارات الفلترة المحددة.', 'No pieces match the selected filters.')}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 max-md:rounded-xl border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-wider"
          >
            {t('عرض جميع المنتجات', 'Show All Products')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
          {filteredProducts.map((p, idx) => (
            <ProductCard key={p.id} product={p} index={idx} />
          ))}
        </div>
      )}

      <SignatureDivider className="mt-14" />
    </div>
  );
}
