import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../context/StoreContext';
import { getSwatchStyle } from '../utils/colorSwatch';

export function CartDrawer() {
  const {
    lang,
    cart,
    products,
    cartSubtotalYer,
    isCartOpen,
    setIsCartOpen,
    updateCartQty,
    removeFromCart,
    formatPrice,
    user,
    openAuthModal,
    t,
  } = useStore();
  const navigate = useNavigate();
  const [cartError, setCartError] = useState('');

  useEffect(() => {
    setCartError('');
  }, [cart, isCartOpen]);

  const handleCheckout = () => {
    setCartError('');
    for (const item of cart) {
      const liveProd = products.find((p) => p.id === item.productId);
      if (!liveProd) {
        setCartError(t('أحد المنتجات الموجودة في السلة لم يعد متوفراً.', 'An item in your bag is no longer available.'));
        return;
      }
      if (liveProd.stock_status === 'out_of_stock') {
        setCartError(
          t(
            `عذراً، نفدت كمية المنتج: ${liveProd.name_ar}`,
            `Sorry, this item is out of stock: ${liveProd.name_en}`
          )
        );
        return;
      }
      if (liveProd.stock_status === 'limited' && liveProd.stock_count > 0 && item.quantity > liveProd.stock_count) {
        setCartError(
          t(
            `الكمية المطلوبة غير متوفرة حالياً من (${liveProd.name_ar}) — المتبقي: ${liveProd.stock_count}.`,
            `Requested quantity unavailable for (${liveProd.name_en}) — Only ${liveProd.stock_count} left.`
          )
        );
        return;
      }
    }

    setIsCartOpen(false);
    if (!user) {
      openAuthModal(() => navigate('/checkout'));
    } else {
      navigate('/checkout');
    }
  };

  return (
    <AnimatePresence>
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 bg-black/45"
          />

          <motion.aside
            initial={{ x: lang === 'ar' ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: lang === 'ar' ? '-100%' : '100%' }}
            transition={{ type: 'tween', duration: 0.28 }}
            className="relative z-10 flex h-full max-md:h-[100dvh] max-md:max-h-[100dvh] w-full max-md:max-w-[92vw] rounded-s-2xl md:max-w-md flex-col bg-white dark:bg-[#12100E] border-s border-[#E6E1D8] dark:border-[#2E261F] overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-[#E6E1D8] dark:border-[#2E261F]">
              <div className="flex items-center gap-2.5">
                <ShoppingBag size={18} strokeWidth={1.25} />
                <h2 className="text-[13px] uppercase tracking-[0.15em] font-semibold">
                  {t('حقيبة التسوق', 'Shopping Bag')} ({cart.reduce((a, b) => a + b.quantity, 0)})
                </h2>
              </div>
              <button type="button" onClick={() => setIsCartOpen(false)} className="p-1">
                <X size={19} strokeWidth={1.25} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 divide-y divide-[#E6E1D8] dark:divide-[#2E261F]">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-4">
                  <ShoppingBag size={32} strokeWidth={1} className="text-[#8B8379]" />
                  <p className="text-[13px] text-[#5C554E] dark:text-[#A89E93]">
                    {t('حقيبة التسوق فارغة حالياً.', 'Your shopping bag is currently empty.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(false)}
                    className="px-6 py-2.5 border border-[#111111] dark:border-[#F2ECE4] text-[12px] uppercase tracking-wider"
                  >
                    {t('متابعة التسوق', 'Continue Shopping')}
                  </button>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.key} className="py-4 flex gap-4">
                    <img
                      src={item.image}
                      alt={lang === 'ar' ? item.name_ar : item.name_en}
                      className="h-24 w-20 object-cover bg-[#F8F7F4] dark:bg-[#1E1915] border border-[#E6E1D8] dark:border-[#2E261F] shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[13px] font-medium leading-snug">
                            {lang === 'ar' ? item.name_ar : item.name_en}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            className="text-[#6D655D] hover:text-[#8B1E24]"
                            aria-label={t('حذف', 'Remove')}
                          >
                            <Trash2 size={14} strokeWidth={1.25} />
                          </button>
                        </div>

                        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#5C554E] dark:text-[#A89E93]">
                          {item.color && (
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="h-2.5 w-2.5 rounded-full border border-[#E6E1D8]"
                                style={getSwatchStyle(item.color)}
                              />
                              {lang === 'ar' ? item.color.name_ar : item.color.name_en}
                            </span>
                          )}
                          {item.size && <span>{t('القياس:', 'Size:')} {item.size}</span>}
                          {item.measurement && <span>{t('المقاس:', 'Measurement:')} {item.measurement}</span>}
                          {item.packageSizes && (
                            <span>
                              {Object.entries(item.packageSizes)
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(' | ')}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#E6E1D8] dark:border-[#2E261F]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, -1)}
                            className="px-2 py-1 hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915]"
                          >
                            <Minus size={12} strokeWidth={1.25} />
                          </button>
                          <span className="px-3 text-[12px]">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, 1)}
                            className="px-2 py-1 hover:bg-[#F8F7F4] dark:hover:bg-[#1E1915]"
                          >
                            <Plus size={12} strokeWidth={1.25} />
                          </button>
                        </div>
                        <span className="text-[13px] font-medium">
                          {formatPrice(item.unitPriceYer * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="shrink-0 max-md:sticky max-md:bottom-0 max-md:z-10 border-t border-[#E6E1D8] dark:border-[#2E261F] p-5 space-y-4 bg-[#F8F7F4] dark:bg-[#1E1915]">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-[#5C554E] dark:text-[#A89E93]">{t('المجموع الفرعي', 'Subtotal')}</span>
                  <span className="font-semibold text-[15px]">{formatPrice(cartSubtotalYer)}</span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={handleCheckout}
                    className="w-full rounded-xl py-3.5 bg-[#111111] dark:bg-[#F2ECE4] text-white dark:text-[#12100E] text-[12px] uppercase tracking-[0.18em] font-medium hover:bg-[#7C4728] dark:hover:bg-[#C59B6D] transition-colors"
                  >
                    {t('إتمام الطلب', 'Proceed to Checkout')}
                  </button>
                  {cartError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-[#8B1E24] bg-[#8B1E24]/5 px-3.5 py-2.5 text-[12px] text-[#8B1E24] leading-snug"
                    >
                      {cartError}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(false)}
                    className="w-full rounded-xl py-2.5 border border-[#E6E1D8] dark:border-[#2E261F] text-[12px] uppercase tracking-wider hover:border-[#111111] dark:hover:border-[#F2ECE4]"
                  >
                    {t('متابعة التسوق', 'Continue Shopping')}
                  </button>
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
