import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function SavedPage() {
  const { lang, products, wishlist, toggleWishlist, addToCart, formatPrice, t } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-14 min-h-[65vh]">
      <div className="border-b border-[#E6E1D8] dark:border-[#2E261F] pb-5 mb-8">
        <p className="text-[10px] uppercase tracking-[0.25em] text-[#7C4728] dark:text-[#C59B6D]">
          {t('قائمتك الشخصية', 'Personal Curation')}
        </p>
        <h1 className="font-editorial text-3xl md:text-4xl font-medium mt-1">
          {t('المحفوظات', 'Saved Items')} ({savedProducts.length})
        </h1>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-20 text-center space-y-4">
          <Heart size={30} strokeWidth={1.2} className="mx-auto text-[#8B8379]" />
          <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
            {t('لم تقم بحفظ أي قطعة في قائمتك بعد.', 'You have no saved items yet.')}
          </p>
          <Link
            to="/"
            className="inline-block px-7 py-3 rounded-xl border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-widest"
          >
            {t('استكشاف التشكيلة', 'Explore Collection')}
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-6">
          {savedProducts.map((p) => {
            const activePrice =
              p.discount_price_yer && p.discount_price_yer > 0 ? p.discount_price_yer : p.price_yer;
            return (
              <div key={p.id} className="rounded-2xl overflow-hidden border border-[#E6E1D8] dark:border-[#2E261F] flex flex-col">
                <Link to={`/product/${p.slug}`} className="aspect-[3/4] bg-[#F8F7F4] dark:bg-[#1E1915] overflow-hidden">
                  <img
                    src={p.images[0] || '/logo.webp'}
                    alt={lang === 'ar' ? p.name_ar : p.name_en}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </Link>
                <div className="p-3 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <Link to={`/product/${p.slug}`} className="text-[13px] font-medium line-clamp-1">
                      {lang === 'ar' ? p.name_ar : p.name_en}
                    </Link>
                    <p className="text-[12px] text-[#7C4728] dark:text-[#C59B6D] mt-0.5">{formatPrice(activePrice)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={p.stock_status === 'out_of_stock'}
                      onClick={() =>
                        addToCart({
                          productId: p.id,
                          slug: p.slug,
                          name_ar: p.name_ar,
                          name_en: p.name_en,
                          image: p.images[0] || '/logo.webp',
                          unitPriceYer: activePrice,
                          color: p.colors?.[0] || null,
                          size: p.sizes?.[0] || null,
                          quantity: 1,
                        })
                      }
                      className="flex-1 py-2 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px] uppercase tracking-wider disabled:opacity-40"
                    >
                      {t('نقل للسلة', 'Move to Bag')}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.id)}
                      className="p-2 border border-[#E6E1D8] dark:border-[#2E261F] hover:text-[#8B1E24]"
                      aria-label={t('إزالة', 'Remove')}
                    >
                      <Trash2 size={14} strokeWidth={1.25} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
