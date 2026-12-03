import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Heart, Star, Plus, Minus, ZoomIn, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product, ProductColor, Review } from '../types';
import { SignatureDivider } from '../components/BrandElements';
import { formatColorLabel, getSwatchStyle } from '../utils/colorSwatch';

export function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { lang, currency, setCurrency, wishlist, toggleWishlist, formatPrice, addToCart, user, openAuthModal, t } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedMeasurement, setSelectedMeasurement] = useState<string>('');
  const [packageSizes, setPackageSizes] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLoading(true);
    fetch(`/api/products/${slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.product) {
          setProduct(data.product);
          setReviews(data.reviews || []);
          setSelectedColor(data.product.colors?.[0] || null);
          setSelectedSize(data.product.sizes?.[0] || '');
          setSelectedMeasurement(data.product.measurements?.[0] || '');
          if (data.product.is_package && data.product.package_pieces?.length) {
            const initPkg: Record<string, string> = {};
            for (const pc of data.product.package_pieces) {
              initPkg[lang === 'ar' ? pc.label_ar : pc.label_en] = pc.options?.[0] || '';
            }
            setPackageSizes(initPkg);
          } else {
            setPackageSizes({});
          }
          setActiveImgIdx(0);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-16 text-center text-[13px] text-[#5C554E]">
        {t('جاري تحميل تفاصيل القطعة...', 'Loading piece details...')}
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-24 text-center space-y-4">
        <p className="font-editorial text-2xl">{t('المنتج غير موجود', 'Product not found')}</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-6 py-2.5 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-wider"
        >
          {t('العودة للمتجر', 'Back to Store')}
        </button>
      </div>
    );
  }

  const baseImages = product.images.length > 0 ? product.images : ['/logo.webp'];
  const colorImages = product.colors
    .map((c) => c.image_url)
    .filter((u): u is string => Boolean(u && !baseImages.includes(u)));
  const images = [...baseImages, ...colorImages];
  const isSaved = wishlist.includes(product.id);
  const hasDiscount =
    product.discount_price_yer && product.discount_price_yer > 0 && product.discount_price_yer < product.price_yer;
  const discountPct = hasDiscount
    ? Math.round(((product.price_yer - product.discount_price_yer!) / product.price_yer) * 100)
    : 0;
  const unitPriceYer = hasDiscount ? product.discount_price_yer! : product.price_yer;
  const isOut = product.stock_status === 'out_of_stock';

  const handleSelectColor = (c: ProductColor) => {
    setSelectedColor(c);
    if (c.image_url) {
      const idx = images.indexOf(c.image_url);
      if (idx >= 0) {
        setActiveImgIdx(idx);
        setZoomed(false);
      }
    }
  };

  const handleAdd = (goCheckout = false) => {
    if (isOut) return;
    const colorToStore = selectedColor
      ? {
          ...selectedColor,
          name_ar: formatColorLabel(selectedColor, 'ar'),
          name_en: formatColorLabel(selectedColor, 'en'),
        }
      : null;
    addToCart({
      productId: product.id,
      slug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      image: selectedColor?.image_url || images[0],
      unitPriceYer,
      color: colorToStore,
      size: product.is_package ? null : selectedSize || null,
      measurement: product.is_package ? null : selectedMeasurement || null,
      packageSizes: product.is_package ? packageSizes : null,
      quantity,
    });
    if (goCheckout) {
      if (!user) {
        openAuthModal(() => navigate('/checkout'));
      } else {
        navigate('/checkout');
      }
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal();
      return;
    }
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ rating, comment }),
      });
      if (res.ok) {
        const data = await res.json();
        setReviews((prev) => [data.review, ...prev]);
        setComment('');
      }
    } finally {
      setSubmittingReview(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((a, b) => a + b.rating, 0) / reviews.length).toFixed(1)
      : product.avg_rating || '5.0';

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14">
        {/* Left: Editorial Multi-Image Gallery with Swipe & Zoom */}
        <div className="lg:col-span-7 space-y-3">
          <div
            className="relative aspect-[3/4] w-full overflow-hidden bg-[#F8F7F4] dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F]"
            onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchStartX.current === null || images.length <= 1) return;
              const diff = e.changedTouches[0].clientX - touchStartX.current;
              if (Math.abs(diff) > 40) {
                setActiveImgIdx((prev) =>
                  diff > 0 ? (prev - 1 + images.length) % images.length : (prev + 1) % images.length
                );
              }
              touchStartX.current = null;
            }}
          >
            <img
              src={images[activeImgIdx]}
              alt={lang === 'ar' ? product.name_ar : product.name_en}
              onClick={() => setZoomed((z) => !z)}
              className={`h-full w-full object-cover cursor-zoom-in transition-transform duration-500 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />

            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="absolute bottom-3 end-3 bg-white/85 dark:bg-[#12100E]/85 border border-[#E6E1D8] dark:border-[#2E261F] p-2"
              aria-label="Zoom"
            >
              <ZoomIn size={16} strokeWidth={1.25} />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveImgIdx((prev) => (prev - 1 + images.length) % images.length)}
                  className="absolute top-1/2 start-3 -translate-y-1/2 bg-white/80 dark:bg-[#12100E]/80 border border-[#E6E1D8] dark:border-[#2E261F] p-2"
                >
                  <ChevronLeft size={16} strokeWidth={1.25} className="rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveImgIdx((prev) => (prev + 1) % images.length)}
                  className="absolute top-1/2 end-3 -translate-y-1/2 bg-white/80 dark:bg-[#12100E]/80 border border-[#E6E1D8] dark:border-[#2E261F] p-2"
                >
                  <ChevronRight size={16} strokeWidth={1.25} className="rtl:rotate-180" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setActiveImgIdx(i);
                    setZoomed(false);
                  }}
                  className={`aspect-[3/4] overflow-hidden border transition-colors ${
                    activeImgIdx === i
                      ? 'border-[#111111] dark:border-[#F2ECE4]'
                      : 'border-[#E6E1D8] dark:border-[#2E261F] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Specifications & Actions */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-start justify-between gap-4">
            <h1 className="font-editorial text-2xl md:text-4xl font-medium leading-tight">
              {lang === 'ar' ? product.name_ar : product.name_en}
            </h1>
            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label={t('إعجاب وحفظ المنتج', 'Like & save item')}
              className="p-2.5 rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728] shrink-0"
            >
              <Heart
                size={18}
                strokeWidth={1.35}
                className={isSaved ? 'fill-[#8B1E24] text-[#8B1E24]' : ''}
              />
            </button>
          </div>

          {/* Price & Discount */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-xl md:text-2xl font-semibold">{formatPrice(unitPriceYer)}</span>
            {hasDiscount && (
              <>
                <span className="text-sm text-[#8B8379] line-through">{formatPrice(product.price_yer)}</span>
                <span className="bg-[#8B1E24] px-2 py-0.5 text-[11px] font-medium text-white">
                  -{discountPct}%
                </span>
              </>
            )}
          </div>

          {/* Synced Official Currency Selector (Dropdown with Arrow below Price) */}
          <div className="mt-2.5">
            <div className="relative inline-flex items-center">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'YER' | 'SAR' | 'USD')}
                aria-label={t('تغيير العملة', 'Select Currency')}
                className="appearance-none rounded-xl border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] ps-3 pe-8 py-1.5 text-[12px] font-medium text-[#111111] dark:text-[#F2ECE4] outline-none focus:border-[#7C4728] cursor-pointer"
              >
                <option value="YER">{t('ريال يمني (YER)', 'Yemeni Rial (YER)')}</option>
                <option value="SAR">{t('ريال سعودي (SAR)', 'Saudi Riyal (SAR)')}</option>
                <option value="USD">{t('دولار أمريكي (USD)', 'US Dollar (USD)')}</option>
              </select>
              <ChevronDown
                size={14}
                strokeWidth={1.5}
                className="pointer-events-none absolute end-2.5 text-[#7C4728] dark:text-[#C59B6D]"
              />
            </div>
          </div>

          {/* Stock Availability Indicator */}
          <div className="mt-3 pb-6 border-b border-[#E6E1D8] dark:border-[#2E261F]">
            {product.stock_status === 'in_stock' && (
              <span className="inline-flex items-center gap-2 text-[12px] text-[#15803D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                {t('متوفر — جاهز للحجز الفوري', 'In Stock — Ready for Booking')}
              </span>
            )}
            {product.stock_status === 'limited' && (
              <span className="inline-flex items-center gap-2 text-[12px] font-medium text-[#8B1E24]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8B1E24]" />
                {t(`متبقي ${product.stock_count} قطع فقط`, `Only ${product.stock_count} left in stock`)}
              </span>
            )}
            {product.stock_status === 'out_of_stock' && (
              <span className="inline-flex items-center gap-2 text-[12px] font-medium text-[#8B1E24]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#8B1E24]" />
                {t('نفدت الكمية حالياً', 'Currently Out of Stock')}
              </span>
            )}
          </div>

          {/* Description */}
          <p className="py-5 text-[13px] md:text-[14px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">
            {lang === 'ar' ? product.description_ar : product.description_en}
          </p>

          {/* Colors with Metallic Gloss & Image Binding */}
          {product.colors?.length > 0 && (
            <div className="mb-5">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#5C554E] dark:text-[#A89E93] mb-2.5">
                {t('اللون:', 'Color:')}{' '}
                <span className="text-[#111111] dark:text-[#F2ECE4] font-medium">
                  {selectedColor ? formatColorLabel(selectedColor, lang) : ''}
                </span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.colors.map((c, idx) => {
                  const active =
                    selectedColor?.hex === c.hex &&
                    selectedColor?.name_en === c.name_en &&
                    Boolean(selectedColor?.is_metallic) === Boolean(c.is_metallic) &&
                    (selectedColor?.has_color !== false) === (c.has_color !== false);
                  const label = formatColorLabel(c, lang);
                  return (
                    <button
                      key={`${c.hex}-${c.name_en}-${idx}`}
                      type="button"
                      onClick={() => handleSelectColor(c)}
                      title={label}
                      aria-label={label}
                      className={`relative h-9 w-9 rounded-full border p-0.5 transition-all ${
                        active
                          ? 'border-[#111111] dark:border-[#F2ECE4] scale-110'
                          : 'border-[#E6E1D8] dark:border-[#2E261F] hover:scale-105'
                      }`}
                    >
                      <span
                        className="relative block h-full w-full rounded-full overflow-hidden"
                        style={getSwatchStyle(c)}
                      >
                        {c.is_metallic && (
                          <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/35 to-transparent" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Multi-Piece Package Sizes OR Standard Sizes */}
          {product.is_package && product.package_pieces?.length > 0 ? (
            <div className="space-y-4 mb-6">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#7C4728] dark:text-[#C59B6D] font-semibold">
                {t('اختيار مقاس كل قطعة في الباكج', 'Select Individual Piece Sizes')}
              </p>
              {product.package_pieces.map((piece) => {
                const label = lang === 'ar' ? piece.label_ar : piece.label_en;
                return (
                  <div key={piece.key}>
                    <span className="block text-[12px] mb-2 text-[#5C554E] dark:text-[#A89E93]">{label}</span>
                    <div className="flex flex-wrap gap-2">
                      {piece.options.map((opt) => {
                        const active = packageSizes[label] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setPackageSizes((prev) => ({ ...prev, [label]: opt }))}
                            className={`px-3.5 py-2 text-[12px] border transition-colors ${
                              active
                                ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                                : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5 mb-6">
              {product.sizes?.length > 0 && (
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#5C554E] dark:text-[#A89E93] mb-2.5">
                    {t('القياس', 'Size')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`min-w-[48px] px-3.5 py-2 text-[12px] border transition-colors ${
                          selectedSize === sz
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                            : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {product.measurements?.length > 0 && (
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#5C554E] dark:text-[#A89E93] mb-2.5">
                    {t('المقاس', 'Measurement')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {product.measurements.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSelectedMeasurement(m)}
                        className={`min-w-[48px] px-3.5 py-2 text-[12px] border transition-colors ${
                          selectedMeasurement === m
                            ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F2ECE4] dark:bg-[#F2ECE4] dark:text-[#12100E]'
                            : 'border-[#E6E1D8] dark:border-[#2E261F] hover:border-[#7C4728]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quantity & Purchase Buttons */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-[11px] uppercase tracking-wider text-[#5C554E] dark:text-[#A89E93]">
                {t('الكمية', 'Quantity')}
              </span>
              <div className="inline-flex items-center border border-[#E6E1D8] dark:border-[#2E261F]">
                <button
                  type="button"
                  disabled={isOut}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915] disabled:opacity-40"
                >
                  <Minus size={14} strokeWidth={1.25} />
                </button>
                <span className="px-4 text-[13px]">{quantity}</span>
                <button
                  type="button"
                  disabled={isOut || (product.stock_status === 'limited' && product.stock_count > 0 && quantity >= product.stock_count)}
                  onClick={() =>
                    setQuantity((q) =>
                      product.stock_status === 'limited' && product.stock_count > 0
                        ? Math.min(product.stock_count, q + 1)
                        : q + 1
                    )
                  }
                  className="px-3 py-2 hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915] disabled:opacity-40"
                >
                  <Plus size={14} strokeWidth={1.25} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={isOut}
                onClick={() => handleAdd(false)}
                className="py-3.5 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-[0.18em] font-medium hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('إضافة إلى السلة', 'Add to Bag')}
              </button>
              <button
                type="button"
                disabled={isOut}
                onClick={() => handleAdd(true)}
                className="py-3.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-[0.18em] font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {t('اطلب الآن', 'Order Now')}
              </button>
            </div>
          </div>
        </div>
      </div>

      <SignatureDivider className="my-14" />

      {/* Reviews & Ratings Section */}
      <section className="max-w-4xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#7C4728] dark:text-[#C59B6D]">
              {t('آراء الفرسان', 'Client Reviews')}
            </p>
            <h2 className="font-editorial text-2xl md:text-3xl font-medium mt-1">
              {t('التقييمات والتعليقات', 'Ratings & Feedback')}
            </h2>
          </div>

          <div className="flex items-center gap-3 border border-[#E6E1D8] dark:border-[#2E261F] px-4 py-2.5">
            <span className="font-editorial text-2xl font-semibold">{avgRating}</span>
            <div className="flex items-center gap-0.5 text-[#7C4728] dark:text-[#C59B6D]">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={14}
                  strokeWidth={1.25}
                  className={s <= Math.round(Number(avgRating)) ? 'fill-current' : ''}
                />
              ))}
            </div>
            <span className="text-[11px] text-[#5C554E] dark:text-[#A89E93]">
              ({reviews.length})
            </span>
          </div>
        </div>

        {/* Add Review Form */}
        <form
          onSubmit={handleReviewSubmit}
          className="mb-10 border border-[#E6E1D8] dark:border-[#2E261F] bg-[#F8F7F4] dark:bg-[#1E1915] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium">
              {t('أضف تقييمك للقطعة', 'Write a Review')}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className="p-0.5 text-[#7C4728] dark:text-[#C59B6D]"
                >
                  <Star size={17} strokeWidth={1.25} className={n <= rating ? 'fill-current' : ''} />
                </button>
              ))}
            </div>
          </div>
          <textarea
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              user
                ? t('شاركنا تجربتك مع المنتج...', 'Share your experience with this piece...')
                : t('سجّل دخولك أولاً لإضافة تقييم...', 'Sign in first to leave a review...')
            }
            className="w-full border border-[#E6E1D8] dark:border-[#2E261F] bg-white dark:bg-[#12100E] px-3.5 py-2.5 outline-none focus:border-[#7C4728]"
          />
          <button
            type="submit"
            disabled={submittingReview}
            className="px-6 py-2.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[11px] uppercase tracking-widest font-medium"
          >
            {user ? t('نشر التقييم', 'Submit Review') : t('سجّل الدخول للتقييم', 'Sign In to Review')}
          </button>
        </form>

        <div className="divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
          {reviews.length === 0 ? (
            <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93] py-4">
              {t('لا توجد تقييمات بعد لهذه القطعة.', 'No reviews for this item yet.')}
            </p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="py-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold">{r.author_name}</span>
                  <div className="flex items-center gap-0.5 text-[#7C4728] dark:text-[#C59B6D]">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        size={13}
                        strokeWidth={1.25}
                        className={s <= r.rating ? 'fill-current' : ''}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-[13px] leading-relaxed text-[#5C554E] dark:text-[#A89E93]">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
