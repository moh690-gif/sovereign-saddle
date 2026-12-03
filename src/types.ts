export type Lang = 'ar' | 'en';
export type Currency = 'YER' | 'SAR' | 'USD';
export type Theme = 'light' | 'dark';

export type HomeFilterTabKey = 'for_you' | 'newest' | 'offers' | 'bestsellers';

export interface HomeFilterTabConfig {
  key: HomeFilterTabKey;
  label_ar: string;
  label_en: string;
}

export interface StoreSettings {
  logo_url: string;
  show_signature_bars: string;
  announcement_enabled: string;
  announcement_ar: string;
  announcement_en: string;
  sar_rate: string;
  usd_rate: string;
  whatsapp_number: string;
  instagram_url: string;
  google_client_id: string;
  booking_terms_ar: string;
  booking_terms_en: string;
  import_policy_ar: string;
  import_policy_en: string;
  home_tabs_config?: string;
  home_auto_filter_enabled?: string;
  home_brand_eyebrow_ar?: string;
  home_brand_eyebrow_en?: string;
  home_brand_title_ar?: string;
  home_brand_title_en?: string;
  home_brand_desc_ar?: string;
  home_brand_desc_en?: string;
  home_brand_cta_ar?: string;
  home_brand_cta_en?: string;
  home_categories_eyebrow_ar?: string;
  home_categories_eyebrow_en?: string;
  home_categories_title_ar?: string;
  home_categories_title_en?: string;
  home_featured_eyebrow_ar?: string;
  home_featured_eyebrow_en?: string;
  home_featured_title_ar?: string;
  home_featured_title_en?: string;
  home_featured_cta_ar?: string;
  home_featured_cta_en?: string;
}

export interface Category {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  image_url?: string;
  sort_order: number;
}

export interface ProductColor {
  id?: number;
  name_ar: string;
  name_en: string;
  hex: string;
  has_color?: boolean;
  is_metallic?: boolean;
  shimmer_hex?: string;
  image_url?: string;
}

export interface PackagePiece {
  key: string;
  label_ar: string;
  label_en: string;
  options: string[];
}

export interface Product {
  id: number;
  category_id: number | null;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  price_yer: number;
  discount_price_yer: number | null;
  images: string[];
  colors: ProductColor[];
  sizes: string[];
  measurements: string[];
  is_package: boolean;
  package_pieces: PackagePiece[];
  stock_status: 'in_stock' | 'limited' | 'out_of_stock';
  stock_count: number;
  featured: boolean;
  home_tabs?: HomeFilterTabKey[];
  sales_count?: number;
  review_count: number;
  avg_rating: number;
}

export interface HeroSlide {
  id: number;
  image_url: string;
  eyebrow_ar: string;
  eyebrow_en: string;
  title_ar: string;
  title_en: string;
  subtitle_ar: string;
  subtitle_en: string;
  cta_label_ar: string;
  cta_label_en: string;
  cta_link: string;
  sort_order: number;
}

export interface DeliveryCity {
  id: number;
  name_ar: string;
  name_en: string;
  fee_yer: number;
  is_active: number;
}

export interface BankAccount {
  id: number;
  bank_name_ar: string;
  bank_name_en: string;
  account_holder: string;
  account_number: string;
  notes_ar: string;
  notes_en: string;
}

export interface User {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  avatar_url?: string | null;
}

export interface NotificationItem {
  id: number;
  user_id: number;
  order_number: string | null;
  title_ar: string;
  title_en: string;
  message_ar: string;
  message_en: string;
  is_read: number;
  created_at: string;
}

export interface CartItem {
  key: string;
  productId: number;
  slug: string;
  name_ar: string;
  name_en: string;
  image: string;
  unitPriceYer: number;
  color?: ProductColor | null;
  size?: string | null;
  measurement?: string | null;
  packageSizes?: Record<string, string> | null;
  quantity: number;
}

export interface Review {
  id: number;
  product_id: number;
  author_name: string;
  rating: number;
  comment: string;
  created_at: string;
  product_name_ar?: string;
  product_name_en?: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  customer_name: string;
  customer_phone: string;
  city_name_ar: string;
  city_name_en: string;
  address: string;
  items: any[];
  currency: Currency;
  sar_rate: number;
  subtotal_yer: number;
  delivery_fee_yer: number;
  discount_yer: number;
  coupon_code: string | null;
  total_yer: number;
  deposit_yer: number;
  status: 'pending_payment' | 'confirmed_deposit' | 'shipped' | 'out_for_delivery' | 'completed' | 'cancelled';
  notes: string;
  created_at: string;
}

export interface CustomOrder {
  id: number;
  order_number: string;
  user_id: number;
  customer_name: string;
  customer_phone: string;
  product_name: string;
  product_url: string;
  color_size: string;
  image_url: string;
  notes: string;
  status: 'pending_payment' | 'confirmed_deposit' | 'shipped' | 'out_for_delivery' | 'completed' | 'cancelled';
  estimated_total_yer: number;
  created_at: string;
}

export interface AdminSession {
  session_id: string;
  admin_name: string;
  device_info: string;
  ip_address: string;
  login_time: string;
  last_active: string;
}
