import React from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { motion } from 'framer-motion';
import type { Product } from '../types';
import { useStore } from '../context/StoreContext';

export function ProductCard({ product, index = 0 }: { product: Product; index?: number }) {
  const { lang, wishlist, toggleWishlist, formatPrice, t } = useStore();
  const isSaved = wishlist.includes(product.id);

  const primaryImg = product.images[0] || '/logo.webp';
  const secondaryImg = product.images[1] || primaryImg;
  const hasDiscount = product.discount_price_yer && product.discount_price_yer > 0 && product.discount_price_yer < product.price_yer;
  const discountPct = hasDiscount
    ? Math.round(((product.price_yer - product.discount_price_yer!) / product.price_yer) * 100)
    : 0;
  const activePrice = hasDiscount ? product.discount_price_yer! : product.price_yer;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.05, 0.25) }}
      className="group relative flex flex-col"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-[#F8F7F4] dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F]">
        <Link to={`/product/${product.slug}`} className="block h-full w-full">
          <img
            src={primaryImg}
            alt={lang === 'ar' ? product.name_ar : product.name_en}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-all duration-700 ease-out group-hover:scale-[1.04]"
          />
          {secondaryImg !== primaryImg && (
            <img
              src={secondaryImg}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-700 ease-out group-hover:opacity-100 group-hover:scale-[1.04]"
            />
          )}
        </Link>

        {/* Discount Badge in Deep Burgundy (#8B1E24) */}
        {hasDiscount && (
          <span className="pointer-events-none absolute top-2.5 start-2.5 rounded-lg bg-[#8B1E24] px-2 py-0.5 text-[10px] font-medium tracking-wider text-white">
            -{discountPct}%
          </span>
        )}

        {/* Out of Stock Ribbon */}
        {product.stock_status === 'out_of_stock' && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-white/90 dark:bg-[#12100E]/90 border-t border-[#E6E1D8] dark:border-[#2E261F] py-1.5 text-center text-[10px] uppercase tracking-widest text-[#8B1E24]">
            {t('نفدت الكمية', 'Out of Stock')}
          </div>
        )}

        {/* Heart / Save Wishlist Button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={t('إعجاب وحفظ المنتج', 'Like & save item')}
          className="absolute top-2 end-2 flex h-8 w-8 items-center justify-center rounded-xl bg-white/85 dark:bg-[#12100E]/85 border border-[#E6E1D8] dark:border-[#2E261F] text-[#111111] dark:text-[#F2ECE4] transition-colors hover:border-[#7C4728] dark:hover:border-[#C59B6D]"
        >
          <Heart
            size={15}
            strokeWidth={1.35}
            className={isSaved ? 'fill-[#8B1E24] text-[#8B1E24]' : ''}
          />
        </button>
      </div>

      {/* Minimal Editorial Product Info Below Image: Title + Price Only */}
      <Link to={`/product/${product.slug}`} className="mt-2.5 flex flex-col gap-1">
        <h3 className="text-[13px] md:text-[14px] font-normal leading-snug text-[#111111] dark:text-[#F2ECE4] line-clamp-1 group-hover:text-[#7C4728] dark:group-hover:text-[#C59B6D] transition-colors">
          {lang === 'ar' ? product.name_ar : product.name_en}
        </h3>
        <div className="flex items-center gap-2 text-[12px] md:text-[13px]">
          <span className="font-medium text-[#111111] dark:text-[#F2ECE4]">{formatPrice(activePrice)}</span>
          {hasDiscount && (
            <span className="text-[11px] text-[#8B8379] line-through">{formatPrice(product.price_yer)}</span>
          )}
        </div>
      </Link>
    </motion.article>
  );
}
