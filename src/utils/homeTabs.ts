import type { HomeFilterTabConfig, HomeFilterTabKey, Product, StoreSettings } from '../types';

export const DEFAULT_HOME_TABS: HomeFilterTabConfig[] = [
  { key: 'for_you', label_ar: 'من أجلك', label_en: 'For You' },
  { key: 'newest', label_ar: 'جديدنا', label_en: 'New Arrivals' },
  { key: 'offers', label_ar: 'العروض', label_en: 'Offers' },
  { key: 'bestsellers', label_ar: 'الأكثر مبيعاً', label_en: 'Best Sellers' },
];

export function parseHomeTabsConfig(raw?: string): HomeFilterTabConfig[] {
  if (!raw) return DEFAULT_HOME_TABS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_HOME_TABS;
    const valid = parsed.filter(
      (item): item is HomeFilterTabConfig =>
        item &&
        ['for_you', 'newest', 'offers', 'bestsellers'].includes(item.key) &&
        typeof item.label_ar === 'string' &&
        typeof item.label_en === 'string'
    );
    if (valid.length === 0) return DEFAULT_HOME_TABS;
    // Append any missing default tab keys so all 4 remain editable/available
    const seen = new Set(valid.map((v) => v.key));
    for (const def of DEFAULT_HOME_TABS) {
      if (!seen.has(def.key)) valid.push(def);
    }
    return valid;
  } catch {
    return DEFAULT_HOME_TABS;
  }
}

export function getProductsForHomeTab(
  products: Product[],
  tabKey: HomeFilterTabKey,
  settings?: Partial<StoreSettings>
): Product[] {
  const autoEnabled = settings?.home_auto_filter_enabled !== 'false';
  const explicit = products.filter((p) => Array.isArray(p.home_tabs) && p.home_tabs.includes(tabKey));

  if (!autoEnabled) {
    return explicit;
  }

  const explicitIds = new Set(explicit.map((p) => p.id));
  let autoMatches: Product[] = [];

  if (tabKey === 'for_you') {
    autoMatches = products.filter((p) => !explicitIds.has(p.id) && p.featured);
  } else if (tabKey === 'newest') {
    autoMatches = [...products]
      .filter((p) => !explicitIds.has(p.id))
      .sort((a, b) => b.id - a.id);
  } else if (tabKey === 'offers') {
    autoMatches = products.filter(
      (p) =>
        !explicitIds.has(p.id) &&
        p.discount_price_yer !== null &&
        p.discount_price_yer > 0 &&
        p.discount_price_yer < p.price_yer
    );
  } else if (tabKey === 'bestsellers') {
    autoMatches = [...products]
      .filter((p) => !explicitIds.has(p.id))
      .sort(
        (a, b) =>
          (b.sales_count || 0) - (a.sales_count || 0) ||
          (b.review_count || 0) - (a.review_count || 0) ||
          Number(b.featured) - Number(a.featured)
      );
  }

  const combined = [...explicit, ...autoMatches];
  return combined.length > 0 ? combined : products;
}
