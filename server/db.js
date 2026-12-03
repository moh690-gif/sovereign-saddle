import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import dns from 'node:dns';
import { neon } from '@neondatabase/serverless';
import sharp from 'sharp';

dns.setDefaultResultOrder('ipv4first');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');

// Load .env.local first (Neon CLI / local overrides), then .env
dotenv.config({ path: path.join(ROOT_DIR, '.env.local') });
dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const DATABASE_URL = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
export const isPostgres = Boolean(DATABASE_URL);

let neonSql = null;
let sqliteDb = null;

if (isPostgres) {
  neonSql = neon(DATABASE_URL, { fullResults: true });
}

async function getSqliteDb() {
  if (sqliteDb) return sqliteDb;
  const { DatabaseSync } = await import('node:sqlite');
  const DATA_DIR = path.join(ROOT_DIR, 'data');
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const dbPath = path.join(DATA_DIR, 'sovereign_saddle.sqlite');
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
  return sqliteDb;
}

function toPgSql(sql) {
  let idx = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      idx++;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

async function neonQueryWithRetry(fn, retries = 2) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = String(err?.message || '');
      const code = err?.code || err?.sourceError?.code || err?.sourceError?.cause?.code || '';
      const isTransient =
        msg.includes('fetch failed') ||
        code === 'UND_ERR_CONNECT_TIMEOUT' ||
        code === 'ETIMEDOUT' ||
        code === 'ECONNRESET';
      if (!isTransient || i === retries) throw err;
      await new Promise((r) => setTimeout(r, 350 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function queryAll(sql, params = []) {
  if (isPostgres) {
    const res = await neonQueryWithRetry(() => neonSql.query(toPgSql(sql), params));
    return res.rows;
  }
  const sdb = await getSqliteDb();
  return sdb.prepare(sql).all(...params);
}

export async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

export async function execute(sql, params = []) {
  if (isPostgres) {
    const res = await neonQueryWithRetry(() => neonSql.query(toPgSql(sql), params));
    return { rowCount: res.rowCount || 0, rows: res.rows };
  }
  const sdb = await getSqliteDb();
  const info = sdb.prepare(sql).run(...params);
  return { rowCount: info.changes || 0, lastInsertRowid: Number(info.lastInsertRowid || 0), rows: [] };
}

export async function insertGetId(sql, params = []) {
  if (isPostgres) {
    const trimmed = sql.trim().replace(/;$/, '');
    const withReturning = /\bRETURNING\b/i.test(trimmed) ? trimmed : `${trimmed} RETURNING id`;
    const res = await neonQueryWithRetry(() => neonSql.query(toPgSql(withReturning), params));
    return Number(res.rows[0]?.id || 0);
  }
  const sdb = await getSqliteDb();
  const info = sdb.prepare(sql).run(...params);
  return Number(info.lastInsertRowid || 0);
}

export function hashPassword(password) {
  return bcrypt.hashSync(password, 12);
}

export function verifyPassword(password, stored) {
  if (!stored || !password) return false;
  if (stored.startsWith('$2a$') || stored.startsWith('$2b$') || stored.startsWith('$2y$')) {
    return bcrypt.compareSync(password, stored);
  }
  if (stored.includes(':')) {
    const [salt, hash] = stored.split(':');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
  }
  return false;
}

async function initPostgresSchema() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT,
      google_id TEXT UNIQUE,
      avatar_url TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT DEFAULT '',
      description_en TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT DEFAULT '',
      description_en TEXT DEFAULT '',
      price_yer INTEGER NOT NULL,
      discount_price_yer INTEGER,
      images_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      sizes_json TEXT NOT NULL DEFAULT '[]',
      measurements_json TEXT NOT NULL DEFAULT '[]',
      is_package INTEGER NOT NULL DEFAULT 0,
      package_pieces_json TEXT NOT NULL DEFAULT '[]',
      stock_status TEXT NOT NULL DEFAULT 'in_stock',
      stock_count INTEGER NOT NULL DEFAULT 10,
      featured INTEGER NOT NULL DEFAULT 0,
      home_tabs_json TEXT NOT NULL DEFAULT '[]',
      sales_count INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS wishlist (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS hero_slides (
      id INTEGER PRIMARY KEY,
      image_url TEXT NOT NULL,
      eyebrow_ar TEXT DEFAULT '',
      eyebrow_en TEXT DEFAULT '',
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      subtitle_ar TEXT DEFAULT '',
      subtitle_en TEXT DEFAULT '',
      cta_label_ar TEXT NOT NULL,
      cta_label_en TEXT NOT NULL,
      cta_link TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0
    )`,
    `CREATE TABLE IF NOT EXISTS coupons (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'fixed')),
      discount_value DOUBLE PRECISION NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 10,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS delivery_cities (
      id SERIAL PRIMARY KEY,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      fee_yer INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    )`,
    `CREATE TABLE IF NOT EXISTS bank_accounts (
      id SERIAL PRIMARY KEY,
      bank_name_ar TEXT NOT NULL,
      bank_name_en TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      account_number TEXT NOT NULL,
      notes_ar TEXT DEFAULT '',
      notes_en TEXT DEFAULT ''
    )`,
    `CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city_name_ar TEXT NOT NULL,
      city_name_en TEXT NOT NULL,
      address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'YER',
      sar_rate DOUBLE PRECISION NOT NULL DEFAULT 140,
      usd_rate DOUBLE PRECISION NOT NULL DEFAULT 530,
      subtotal_yer INTEGER NOT NULL,
      delivery_fee_yer INTEGER NOT NULL DEFAULT 0,
      discount_yer INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT,
      total_yer INTEGER NOT NULL,
      deposit_yer INTEGER NOT NULL,
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending_payment',
      notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS custom_orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_url TEXT NOT NULL,
      color_size TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_payment',
      estimated_total_yer INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_number TEXT,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS order_sequence (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_number INTEGER NOT NULL DEFAULT 1000
    )`,
    `CREATE TABLE IF NOT EXISTS admin_sessions (
      session_id TEXT PRIMARY KEY,
      admin_name TEXT NOT NULL,
      device_info TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      login_time TIMESTAMPTZ DEFAULT NOW(),
      last_active TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS user_carts (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      items_json TEXT NOT NULL DEFAULT '[]',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS product_variants (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color_name_ar TEXT NOT NULL,
      color_name_en TEXT NOT NULL,
      hex_code TEXT NOT NULL,
      has_color INTEGER NOT NULL DEFAULT 1,
      is_metallic INTEGER NOT NULL DEFAULT 0,
      shimmer_hex TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0
    )`,
    `ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS has_color INTEGER NOT NULL DEFAULT 1`,
    `ALTER TABLE product_variants ADD COLUMN IF NOT EXISTS shimmer_hex TEXT DEFAULT ''`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS usd_rate DOUBLE PRECISION NOT NULL DEFAULT 530`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS measurements_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS home_tabs_json TEXT NOT NULL DEFAULT '[]'`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS sales_count INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT ''`,
    `CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_custom_orders_status ON custom_orders(status)`,
    `CREATE INDEX IF NOT EXISTS idx_custom_orders_user_id ON custom_orders(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id)`,
    `CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id)`,
    `CREATE INDEX IF NOT EXISTS idx_admin_sessions_last_active ON admin_sessions(last_active)`,
  ];

  await neonSql.transaction(statements.map((s) => neonSql.query(s)));
}

async function initSqliteSchema() {
  const sdb = await getSqliteDb();
  sdb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT,
      google_id TEXT UNIQUE,
      avatar_url TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT DEFAULT '',
      description_en TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      slug TEXT UNIQUE NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      description_ar TEXT DEFAULT '',
      description_en TEXT DEFAULT '',
      price_yer INTEGER NOT NULL,
      discount_price_yer INTEGER,
      images_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      sizes_json TEXT NOT NULL DEFAULT '[]',
      measurements_json TEXT NOT NULL DEFAULT '[]',
      is_package INTEGER NOT NULL DEFAULT 0,
      package_pieces_json TEXT NOT NULL DEFAULT '[]',
      stock_status TEXT NOT NULL DEFAULT 'in_stock',
      stock_count INTEGER NOT NULL DEFAULT 10,
      featured INTEGER NOT NULL DEFAULT 0,
      home_tabs_json TEXT NOT NULL DEFAULT '[]',
      sales_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hero_slides (
      id INTEGER PRIMARY KEY,
      image_url TEXT NOT NULL,
      eyebrow_ar TEXT DEFAULT '',
      eyebrow_en TEXT DEFAULT '',
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      subtitle_ar TEXT DEFAULT '',
      subtitle_en TEXT DEFAULT '',
      cta_label_ar TEXT NOT NULL,
      cta_label_en TEXT NOT NULL,
      cta_link TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      discount_type TEXT NOT NULL CHECK(discount_type IN ('percent', 'fixed')),
      discount_value REAL NOT NULL,
      max_uses INTEGER NOT NULL DEFAULT 10,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_cities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      fee_yer INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS bank_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bank_name_ar TEXT NOT NULL,
      bank_name_en TEXT NOT NULL,
      account_holder TEXT NOT NULL,
      account_number TEXT NOT NULL,
      notes_ar TEXT DEFAULT '',
      notes_en TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city_name_ar TEXT NOT NULL,
      city_name_en TEXT NOT NULL,
      address TEXT NOT NULL,
      items_json TEXT NOT NULL,
      currency TEXT NOT NULL DEFAULT 'YER',
      sar_rate REAL NOT NULL DEFAULT 140,
      usd_rate REAL NOT NULL DEFAULT 530,
      subtotal_yer INTEGER NOT NULL,
      delivery_fee_yer INTEGER NOT NULL DEFAULT 0,
      discount_yer INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT,
      total_yer INTEGER NOT NULL,
      deposit_yer INTEGER NOT NULL,
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending_payment',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS custom_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_url TEXT NOT NULL,
      color_size TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_payment',
      estimated_total_yer INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_number TEXT,
      title_ar TEXT NOT NULL,
      title_en TEXT NOT NULL,
      message_ar TEXT NOT NULL,
      message_en TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_sequence (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      last_number INTEGER NOT NULL DEFAULT 1000
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      session_id TEXT PRIMARY KEY,
      admin_name TEXT NOT NULL,
      device_info TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      login_time TEXT DEFAULT (datetime('now')),
      last_active TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_carts (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      items_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      color_name_ar TEXT NOT NULL,
      color_name_en TEXT NOT NULL,
      hex_code TEXT NOT NULL,
      has_color INTEGER NOT NULL DEFAULT 1,
      is_metallic INTEGER NOT NULL DEFAULT 0,
      shimmer_hex TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0
    );
  `);

  const pvCols = sdb.prepare('PRAGMA table_info(product_variants)').all().map((c) => c.name);
  if (!pvCols.includes('has_color')) {
    sdb.exec('ALTER TABLE product_variants ADD COLUMN has_color INTEGER NOT NULL DEFAULT 1;');
  }
  if (!pvCols.includes('shimmer_hex')) {
    sdb.exec("ALTER TABLE product_variants ADD COLUMN shimmer_hex TEXT DEFAULT '';");
  }
  const ordCols = sdb.prepare('PRAGMA table_info(orders)').all().map((c) => c.name);
  if (!ordCols.includes('usd_rate')) {
    sdb.exec('ALTER TABLE orders ADD COLUMN usd_rate REAL NOT NULL DEFAULT 530;');
  }
  const prodCols = sdb.prepare('PRAGMA table_info(products)').all().map((c) => c.name);
  if (!prodCols.includes('measurements_json')) {
    sdb.exec("ALTER TABLE products ADD COLUMN measurements_json TEXT NOT NULL DEFAULT '[]';");
  }
  if (!prodCols.includes('home_tabs_json')) {
    sdb.exec("ALTER TABLE products ADD COLUMN home_tabs_json TEXT NOT NULL DEFAULT '[]';");
  }
  if (!prodCols.includes('sales_count')) {
    sdb.exec('ALTER TABLE products ADD COLUMN sales_count INTEGER NOT NULL DEFAULT 0;');
  }
  const catCols = sdb.prepare('PRAGMA table_info(categories)').all().map((c) => c.name);
  if (!catCols.includes('image_url')) {
    sdb.exec("ALTER TABLE categories ADD COLUMN image_url TEXT DEFAULT '';");
  }
  sdb.exec(`
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_custom_orders_status ON custom_orders(status);
    CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_last_active ON admin_sessions(last_active);
  `);
}

export async function getNextOrderNumber() {
  if (isPostgres) {
    const res = await neonSql.query(
      'UPDATE order_sequence SET last_number = last_number + 1 WHERE id = 1 RETURNING last_number'
    );
    return `#${res.rows[0].last_number}`;
  }
  const sdb = await getSqliteDb();
  sdb.exec('BEGIN IMMEDIATE');
  try {
    sdb.prepare('UPDATE order_sequence SET last_number = last_number + 1 WHERE id = 1').run();
    const row = sdb.prepare('SELECT last_number FROM order_sequence WHERE id = 1').get();
    sdb.exec('COMMIT');
    return `#${row.last_number}`;
  } catch (err) {
    sdb.exec('ROLLBACK');
    throw err;
  }
}

async function loadCategoryWebpDataUrl(filename) {
  const fullPath = path.join(ROOT_DIR, 'public', 'images', filename);
  if (!fs.existsSync(fullPath)) return '';
  try {
    const buf = await sharp(fullPath)
      .resize({ width: 360, height: 360, fit: 'cover' })
      .webp({ quality: 76 })
      .toBuffer();
    return `data:image/webp;base64,${buf.toString('base64')}`;
  } catch {
    return `/images/${filename}`;
  }
}

async function seedInitialData() {
  await execute('INSERT INTO order_sequence (id, last_number) VALUES (1, 1000) ON CONFLICT(id) DO NOTHING');

  const defaultHomeTabs = JSON.stringify([
    { key: 'for_you', label_ar: 'من أجلك', label_en: 'For You' },
    { key: 'newest', label_ar: 'جديدنا', label_en: 'New Arrivals' },
    { key: 'offers', label_ar: 'العروض', label_en: 'Offers' },
    { key: 'bestsellers', label_ar: 'الأكثر مبيعاً', label_en: 'Best Sellers' },
  ]);

  const defaultSettings = {
    logo_url: '/logo.webp',
    show_signature_bars: 'true',
    announcement_enabled: 'true',
    announcement_ar: 'تشكيلة الفروسية الجديدة 2026 — شحن آمن لجميع المحافظات مع نظام العربون 50%',
    announcement_en: 'THE 2026 EQUESTRIAN COLLECTION — SECURED 50% DEPOSIT BOOKING ACROSS YEMEN',
    sar_rate: '140',
    usd_rate: '530',
    whatsapp_number: '967778998833',
    instagram_url: 'https://instagram.com/sov_sdl',
    public_domain: process.env.SITE_URL || process.env.PUBLIC_DOMAIN || '',
    google_client_id: process.env.GOOGLE_CLIENT_ID || '',
    admin_username: 'admin',
    admin_password_hash: hashPassword('Sov@2026'),
    home_tabs_config: defaultHomeTabs,
    home_auto_filter_enabled: 'true',
    home_brand_eyebrow_ar: 'صنعاء — دار الفروسية',
    home_brand_eyebrow_en: "Sana'a — Equestrian Atelier",
    home_brand_title_ar: 'حرفية السروج الأصيلة وتجهيزات الفارس بمعايير الدور العالمية',
    home_brand_title_en: 'Heritage Saddlery & Rider Protection Crafted to Global Standards',
    home_brand_desc_ar: 'نختار بعناية خوذ الحماية المعتمدة، ملابس العروض المفصلة، ومعدات الخيل من أرقى الجلود الطبيعية مع خدمة الاستيراد المباشر.',
    home_brand_desc_en: 'Curating certified helmets, tailored competition apparel, and vegetable-tanned tack alongside bespoke global sourcing.',
    home_brand_cta_ar: 'تصفح المتجر الكامل',
    home_brand_cta_en: 'Explore Full Shop',
    home_categories_eyebrow_ar: 'تصفح حسب القسم',
    home_categories_eyebrow_en: 'Browse Collections',
    home_categories_title_ar: 'الأقسام الرئيسية',
    home_categories_title_en: 'Shop by Category',
    home_featured_eyebrow_ar: 'مختارات الدار',
    home_featured_eyebrow_en: 'Signature Selection',
    home_featured_title_ar: 'أبرز المنتجات المختارة',
    home_featured_title_en: 'Featured Pieces',
    home_featured_cta_ar: 'عرض الكل',
    home_featured_cta_en: 'View All',
    booking_terms_ar: `1. تأكيد الحجز يتطلب سداد عربون بنسبة 50% من إجمالي قيمة الفاتورة عبر أحد الحسابات البنكية أو الصرافين المعتمدين لدى Sovereign Saddle.\n2. يُعتمد الطلب رسمياً فور استلام إيصال الحوالة عبر الواتساب ومطابقته من قبل الإدارة.\n3. تتراوح مدة التجهيز والتوصيل داخل صنعاء بين 24 إلى 48 ساعة، وللمحافظات الأخرى من 3 إلى 5 أيام عمل.\n4. يُسمح بالاستبدال للمقاسات خلال 48 ساعة من الاستلام بشرط بقاء المنتج بحالته الأصلية وغلافه الأصلي وبطاقاته.`,
    booking_terms_en: `1. Booking confirmation requires a 50% deposit of the total invoice via one of Sovereign Saddle's verified bank or exchange accounts.\n2. Orders are officially confirmed upon receipt and verification of the transfer receipt via WhatsApp.\n3. Preparation and delivery within Sana'a takes 24–48 hours, and 3–5 business days for other governorates.\n4. Size exchanges are permitted within 48 hours of delivery provided the item remains unused in original packaging with tags attached.`,
    import_policy_ar: `1. خدمة الطلب الخاص تتيح استيراد مستلزمات الفروسية والأزياء من المتاجر العالمية (مثل Amazon و Shein وغيرها) بناءً على الرابط والمواصفات المحددة.\n2. يتم تسعير الطلب الخاص شاملاً الشحن الدولي والجمارك وإرساله للعميل للاعتماد قبل تنفيذ الشراء.\n3. يبدأ تنفيذ الطلب الخاص بعد سداد العربون المتفق عليه (50% من القيمة الإجمالية).\n4. مدة الشحن الدولي التقديرية تتراوح بين 14 إلى 25 يوماً حسب المتجر وشركة الشحن.\n5. الطلبات الخاصة المستوردة حسب المواصفات لا تخضع للاسترجاع إلا في حال وجود عيب مصنعي أو خطأ في المواصفات المطلوبة.`,
    import_policy_en: `1. Global Custom Order allows sourcing equestrian equipment and apparel from international retailers (such as Amazon, Shein, and European tack houses) via exact product link.\n2. Custom orders are quoted inclusive of international freight and customs clearance prior to purchase execution.\n3. Sourcing begins immediately after the agreed 50% deposit is settled.\n4. Estimated international transit is 14 to 25 days depending on origin merchant and carrier.\n5. Custom-sourced items are non-returnable unless delivered with a manufacturing defect or mismatch against your submitted specification.`,
  };

  const existingSettingsKeys = new Set((await queryAll('SELECT key FROM store_settings')).map((r) => r.key));
  for (const [k, v] of Object.entries(defaultSettings)) {
    if (!existingSettingsKeys.has(k)) {
      await execute('INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING', [k, v]);
    }
  }

  const canonicalCategories = [
    {
      slug: 'helmets-protection',
      name_ar: 'الخوذ ومعدات الحماية',
      name_en: 'Helmets & Protection',
      description_ar: 'خوذ فروسية معتمدة بمعايير أمان عالمية وسترات حماية متقنة.',
      description_en: 'Certified equestrian helmets and articulated protective gear.',
      sort_order: 1,
      imgFile: 'helmet.webp',
    },
    {
      slug: 'equestrian-apparel',
      name_ar: 'ملابس الفروسية',
      name_en: 'Equestrian Apparel',
      description_ar: 'جاكيتات عروض، بناطيل فروسية، وقمصان مفصلة بأعلى دقة.',
      description_en: 'Tailored show coats, breeches, and equestrian competition attire.',
      sort_order: 2,
      imgFile: 'jacket.webp',
    },
    {
      slug: 'horse-gear',
      name_ar: 'معدات الخيل',
      name_en: 'Horse Gear',
      description_ar: 'سروج جلد طبيعي، لجم مبطنة، وإكسسوارات الخيل العربي.',
      description_en: 'Hand-stitched leather saddles, bridles, and bespoke Arabian tack.',
      sort_order: 3,
      imgFile: 'saddle.webp',
    },
    {
      slug: 'boots-belts',
      name_ar: 'أحذية وأحزمة الفروسية',
      name_en: 'Boots & Belts',
      description_ar: 'أحذية فروسية طويلة من جلد العجل الفاخر وأحزمة جلدية متقنة.',
      description_en: 'Hand-lasted calfskin tall riding boots and tailored leather belts.',
      sort_order: 4,
      imgFile: 'boots.webp',
    },
    {
      slug: 'horse-care',
      name_ar: 'العناية بالخيل',
      name_en: 'Horse Care',
      description_ar: 'أدوات تنظيف الخيل، زيوت الحوافر، ومستحضرات العناية بالجلود.',
      description_en: 'Curated equine grooming brushes, hoof oils, and leather care balms.',
      sort_order: 5,
      imgFile: fs.existsSync(path.join(ROOT_DIR, 'public', 'images', 'horse-care.webp'))
        ? 'horse-care.webp'
        : 'bridle.webp',
    },
    {
      slug: 'special-packages',
      name_ar: 'الباكجات والعروض الخاصة',
      name_en: 'Special Packages',
      description_ar: 'مجموعات مختارة بعناية للفرسان مع خيارات تحديد مقاس كل قطعة.',
      description_en: 'Curated multi-piece rider & horse sets with individual piece sizing.',
      sort_order: 6,
      imgFile: 'package-protection.webp',
    },
  ];

  const existingCats = await queryAll('SELECT id, slug, image_url FROM categories');
  const existingCatMap = new Map(existingCats.map((c) => [c.slug, c]));
  const hadBootsCategory = existingCatMap.has('boots-belts');

  for (const cat of canonicalCategories) {
    const existing = existingCatMap.get(cat.slug);
    if (!existing) {
      const imgDataUrl = await loadCategoryWebpDataUrl(cat.imgFile);
      await execute(
        'INSERT INTO categories (slug, name_ar, name_en, description_ar, description_en, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO NOTHING',
        [cat.slug, cat.name_ar, cat.name_en, cat.description_ar, cat.description_en, imgDataUrl, cat.sort_order]
      );
    } else if (!existing.image_url) {
      const imgDataUrl = await loadCategoryWebpDataUrl(cat.imgFile);
      if (imgDataUrl) {
        await execute('UPDATE categories SET image_url = ? WHERE id = ?', [imgDataUrl, existing.id]);
      }
    }
  }

  // One-time order alignment when expanding from 4 -> 6 canonical categories
  if (!hadBootsCategory) {
    await execute("UPDATE categories SET sort_order = 6 WHERE slug = 'special-packages'");
    const bootsCat = await queryOne("SELECT id FROM categories WHERE slug = 'boots-belts'");
    if (bootsCat) {
      await execute("UPDATE products SET category_id = ? WHERE slug = 'cognac-tall-riding-boots'", [bootsCat.id]);
    }
  }

  const slideCount = Number((await queryOne('SELECT COUNT(*) as c FROM hero_slides'))?.c || 0);
  if (slideCount === 0) {
    const slides = [
      [
        1,
        '/images/hero-1.webp',
        'صنعاء — التشكيلة الملكية',
        'SANA’A — THE SOVEREIGN EDIT',
        'أناقة الفروسية\nبمعايير عالمية',
        'EQUESTRIAN CRAFT\nDEFINED BY PRECISION',
        'تشكيلة حصرية من الخوذ المعتمدة، ملابس العروض، والسروج الجلدية الفاخرة.',
        'Curated certified helmets, tailored show attire, and hand-stitched leather tack.',
        'تصفح التشكيلة',
        'EXPLORE COLLECTION',
        '/shop',
        1,
      ],
      [
        2,
        '/images/hero-2.webp',
        'حرفية السروج الجلدية',
        'ATELIER SADDLERY',
        'سروج الترويض\nالمصنوعة يدوياً',
        'HAND-STITCHED\nDRESSAGE SADDLES',
        'جلود طبيعية فاخرة بدرزات دقيقة تمنح الفارس والجواد توازناً مطلقاً.',
        'Full-grain cognac leather engineered for poise, balance, and enduring heritage.',
        'معدات الخيل',
        'HORSE GEAR',
        '/category/horse-gear',
        2,
      ],
      [
        3,
        '/images/hero-3.webp',
        'حماية الفارس والباكجات',
        'CURATED PACKAGES',
        'باكجات الفرسان\nوالطلب العالمي',
        'RIDER PACKAGES &\nGLOBAL SOURCING',
        'باكجات متكاملة بمقاسات مخصصة لكل قطعة، أو استيراد مباشر من المتاجر العالمية.',
        'Multi-piece protective kits with custom sizing or direct international sourcing.',
        'الباكجات الخاصة',
        'VIEW PACKAGES',
        '/category/special-packages',
        3,
      ],
    ];
    for (const s of slides) {
      await execute(
        'INSERT INTO hero_slides (id, image_url, eyebrow_ar, eyebrow_en, title_ar, title_en, subtitle_ar, subtitle_en, cta_label_ar, cta_label_en, cta_link, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING',
        s
      );
    }
  }

  const prodCount = Number((await queryOne('SELECT COUNT(*) as c FROM products'))?.c || 0);
  if (prodCount === 0) {
    const cats = await queryAll('SELECT id, slug FROM categories');
    const catMap = Object.fromEntries(cats.map((c) => [c.slug, c.id]));

    const seededProducts = [
      [
        catMap['helmets-protection'],
        'sovereign-carbon-helmet',
        'خوذة سوفرين كربون مات',
        'Sovereign Carbon Matte Helmet',
        'خوذة فروسية احترافية بهيكل خارجي مطفي مقاوم للصدمات، نظام تهوية خفي بست قنوات، وبطانة داخلية قابلة للإزالة والغسل، مع حزام ذقن من الجلد الطبيعي.',
        'Competition-grade matte equestrian helmet featuring a high-impact shell, concealed 6-channel airflow, washable memory-foam liner, and full-grain leather harness.',
        89000,
        74500,
        JSON.stringify(['/images/helmet.webp', '/images/helmet-detail.webp']),
        JSON.stringify([
          { name_ar: 'أسود مطفي', name_en: 'Obsidian Matte', hex: '#181818' },
          { name_ar: 'بني إسبرسو', name_en: 'Espresso', hex: '#4A2C1D' },
          { name_ar: 'كحلي داكن', name_en: 'Midnight Navy', hex: '#1B2432' },
        ]),
        JSON.stringify(['S (52-54)', 'M (55-57)', 'L (58-60)']),
        '[]',
        0,
        '[]',
        'limited',
        3,
        1,
      ],
      [
        catMap['helmets-protection'],
        'articulated-body-protector',
        'سترة الحماية الفروسية المفصلية',
        'Articulated Equestrian Safety Vest',
        'سترة حماية احترافية خفيفة الوزن بتقنية امتصاص الصدمات متعددة الطبقات مع حرية حركة كاملة للقفز والتدريب.',
        'Lightweight articulated body protector engineered with multi-layer impact foam panels for unrestricted rider mobility.',
        72000,
        null,
        JSON.stringify(['/images/safety-vest.webp', '/images/hero-3.webp']),
        JSON.stringify([{ name_ar: 'أسود فحمي', name_en: 'Charcoal Black', hex: '#1C1C1C' }]),
        JSON.stringify(['S', 'M', 'L', 'XL']),
        '[]',
        0,
        '[]',
        'in_stock',
        9,
        0,
      ],
      [
        catMap['equestrian-apparel'],
        'atelier-show-jacket',
        'جاكيت عروض الفروسية المفصّل',
        'Atelier Tailored Show Coat',
        'جاكيت عروض فروسية بقصة إيطالية حادة من نسيج تقني مرن يسمح بالتنفس، مزود بأزرار برونزية منقوشة وجيوب مخفية.',
        'Sharp Italian-cut riding show coat crafted from breathable four-way stretch technical wool blend with tonal horn buttons.',
        78000,
        null,
        JSON.stringify(['/images/jacket.webp', '/images/hero-1.webp']),
        JSON.stringify([
          { name_ar: 'بني إسبرسو', name_en: 'Espresso', hex: '#3E271E' },
          { name_ar: 'أسود فحمي', name_en: 'Charcoal Black', hex: '#151515' },
        ]),
        JSON.stringify(['XS', 'S', 'M', 'L', 'XL']),
        '[]',
        0,
        '[]',
        'in_stock',
        12,
        1,
      ],
      [
        catMap['equestrian-apparel'],
        'cognac-tall-riding-boots',
        'بوت الفروسية الجلدي الطويل',
        'Heritage Cognac Tall Boots',
        'حذاء فروسية طويل مصنوع يدوياً من جلد العجل الإيطالي بلون الكونياك الفاخر، بنعل داخلي مبطن وسحاب خلفي متين مع حماية للكعب.',
        'Hand-lasted tall riding boots in supple full-grain cognac calfskin with reinforced rear YKK zip, spur rests, and shock-absorbing sole.',
        115000,
        98000,
        JSON.stringify(['/images/boots.webp', '/images/hero-1.webp']),
        JSON.stringify([
          { name_ar: 'بني كونياك', name_en: 'Cognac Leather', hex: '#7C4728' },
          { name_ar: 'أسود كلاسيكي', name_en: 'Classic Black', hex: '#161616' },
        ]),
        JSON.stringify(['37', '38', '39', '40', '41', '42', '43']),
        '[]',
        0,
        '[]',
        'in_stock',
        8,
        1,
      ],
      [
        catMap['equestrian-apparel'],
        'ivory-grip-breeches',
        'بنطلون فروسية عاجي برقعة جلدية',
        'Ivory Knee-Patch Riding Breeches',
        'بنطلون فروسية بخصر مرتفع وتفصيل دقيق باللون العاجي الدافئ، مع رقع ركبة جلدية بتدرج الكونياك لتثبيت مثالي على السرج.',
        'High-waisted equestrian breeches in warm ivory compression twill finished with tonal cognac knee grip panels.',
        46000,
        null,
        JSON.stringify(['/images/breeches.webp', '/images/hero-3.webp']),
        JSON.stringify([
          { name_ar: 'عاجي دافئ', name_en: 'Warm Ivory', hex: '#EAE5DA' },
          { name_ar: 'بيج رملي', name_en: 'Sandstone', hex: '#C7B8A1' },
        ]),
        JSON.stringify(['34', '36', '38', '40', '42', '44']),
        '[]',
        0,
        '[]',
        'in_stock',
        15,
        0,
      ],
      [
        catMap['horse-gear'],
        'sovereign-dressage-saddle',
        'سرج سوفرين للترويض والقفز',
        'Sovereign Heritage Dressage Saddle',
        'سرج احترافي مصنوع من الجلد الفرنسي الطبيعي المعالج نباتياً بلون الكونياك، مع مقعد عميق متوازن وركابات من الفولاذ المقاوم للصدأ.',
        'Vegetable-tanned cognac French leather saddle featuring an anatomical deep seat, wool-flocked panels, and brushed stainless steel stirrups.',
        340000,
        295000,
        JSON.stringify(['/images/saddle.webp', '/images/hero-2.webp']),
        JSON.stringify([
          { name_ar: 'بني سرجي', name_en: 'Saddle Cognac', hex: '#7C4728' },
          { name_ar: 'جوزي داكن', name_en: 'Dark Walnut', hex: '#492B1B' },
        ]),
        JSON.stringify(['16.5"', '17"', '17.5"', '18"']),
        '[]',
        0,
        '[]',
        'limited',
        2,
        1,
      ],
      [
        catMap['horse-gear'],
        'walnut-anatomical-bridle',
        'لجام جلدي تشريحي بإبزيم نحاسي',
        'Anatomical Walnut Leather Bridle',
        'لجام خيل مبطن بتصميم تشريحي يقلل الضغط على رقبة الجواد، مع خياطة يدوية وإبزيم نحاسي مصقول وعصابة جبين أنيقة.',
        'Anatomically contoured dark walnut leather bridle with softly padded crownpiece, hand-waxed stitching, and brushed brass buckles.',
        64000,
        null,
        JSON.stringify(['/images/bridle.webp', '/images/hero-2.webp']),
        JSON.stringify([
          { name_ar: 'جوزي داكن', name_en: 'Dark Walnut', hex: '#4F301E' },
          { name_ar: 'أسود', name_en: 'Obsidian', hex: '#1A1A1A' },
        ]),
        JSON.stringify(['Pony', 'Cob', 'Full']),
        '[]',
        0,
        '[]',
        'in_stock',
        9,
        0,
      ],
      [
        catMap['special-packages'],
        'rider-protection-package',
        'باكج حماية الفارس المتكامل',
        'Rider Protection & Elegance Package',
        'باكج حصري يجمع بين خوذة سوفرين الكربونية، قفازات جلدية مبطنة، ولباد سرج مبطن بنقشة ماسية — مع إمكانية اختيار مقاس كل قطعة على حدة.',
        'Curated signature ensemble combining our Sovereign Carbon Helmet, supple leather riding gloves, and diamond-quilted saddle pad — individually sized per piece.',
        138000,
        118000,
        JSON.stringify(['/images/package-protection.webp', '/images/helmet.webp']),
        JSON.stringify([
          { name_ar: 'أسود وكونياك', name_en: 'Obsidian & Cognac', hex: '#2B1F18' },
          { name_ar: 'عاجي وبني', name_en: 'Ivory & Chestnut', hex: '#7C4728' },
        ]),
        JSON.stringify(['Standard Set']),
        '[]',
        1,
        JSON.stringify([
          { key: 'helmet', label_ar: 'مقاس الخوذة', label_en: 'Helmet Size', options: ['S (52-54)', 'M (55-57)', 'L (58-60)'] },
          { key: 'gloves', label_ar: 'مقاس القفازات', label_en: 'Gloves Size', options: ['XS', 'S', 'M', 'L'] },
          { key: 'pad', label_ar: 'مقاس لباد السرج', label_en: 'Saddle Pad Size', options: ['Cob', 'Full'] },
        ]),
        'in_stock',
        6,
        1,
      ],
      [
        catMap['special-packages'],
        'champions-kit-package',
        'باكج الفرسان الملكي (خوذة + بوت + جاكيت)',
        'The Champions Equestrian Package',
        'باكج الفرسان الكامل للاستعداد للمنافسات والتدريب الاحترافي، يشمل الخوذة الكربونية وبوت الفروسية الجلدي الطويل مع جاكيت العروض.',
        'Complete rider competition kit pairing our matte carbon helmet, tall cognac leather boots, and tailored show coat with per-item sizing.',
        265000,
        229000,
        JSON.stringify(['/images/hero-1.webp', '/images/boots.webp']),
        JSON.stringify([{ name_ar: 'إسبرسو وأسود', name_en: 'Espresso & Obsidian', hex: '#3B2316' }]),
        JSON.stringify(['Complete Set']),
        '[]',
        1,
        JSON.stringify([
          { key: 'helmet', label_ar: 'مقاس الخوذة', label_en: 'Helmet Size', options: ['S (52-54)', 'M (55-57)', 'L (58-60)'] },
          { key: 'boots', label_ar: 'مقاس البوت', label_en: 'Boot Size', options: ['37', '38', '39', '40', '41', '42', '43'] },
          { key: 'jacket', label_ar: 'مقاس الجاكيت', label_en: 'Jacket Size', options: ['XS', 'S', 'M', 'L', 'XL'] },
        ]),
        'limited',
        3,
        1,
      ],
    ];

    for (const p of seededProducts) {
      await execute(
        `INSERT INTO products (
          category_id, slug, name_ar, name_en, description_ar, description_en,
          price_yer, discount_price_yer, images_json, colors_json, sizes_json, measurements_json,
          is_package, package_pieces_json, stock_status, stock_count, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(slug) DO NOTHING`,
        p
      );
    }
  }

  const cityCount = Number((await queryOne('SELECT COUNT(*) as c FROM delivery_cities'))?.c || 0);
  if (cityCount === 0) {
    const cities = [
      ['صنعاء', "Sana'a", 1500],
      ['عدن', 'Aden', 4000],
      ['تعز', 'Taiz', 3500],
      ['إب', 'Ibb', 3000],
      ['المكلا - حضرموت', 'Mukalla - Hadhramaut', 4500],
      ['ذمار', 'Dhamar', 2500],
      ['الحديدة', 'Al Hudaydah', 3500],
    ];
    for (const c of cities) {
      await execute('INSERT INTO delivery_cities (name_ar, name_en, fee_yer) VALUES (?, ?, ?)', c);
    }
  }

  const bankCount = Number((await queryOne('SELECT COUNT(*) as c FROM bank_accounts'))?.c || 0);
  if (bankCount === 0) {
    const banks = [
      ['بنك الكريمي الإسلامي', 'Al-Kuraimi Islamic Bank', 'مركز سوفرين سادل للفروسية', '3045892104', 'تحويل سريع بالريال اليمني أو السعودي', 'Instant transfer in YER or SAR'],
      ['محفظة جوالي / كاش', 'Jawali / Cash Wallet', 'Sovereign Saddle', '778998833', 'أرسل صورة السند عبر واتساب فور التحويل', 'Share transfer receipt on WhatsApp after sending'],
      ['شركة النجم للصرافة', 'Al-Najm Exchange', 'إدارة Sovereign Saddle - صنعاء', '778998833', 'الحوالة باسم المركز أو رقم الهاتف', 'Transfer to store name or phone number'],
    ];
    for (const b of banks) {
      await execute(
        'INSERT INTO bank_accounts (bank_name_ar, bank_name_en, account_holder, account_number, notes_ar, notes_en) VALUES (?, ?, ?, ?, ?, ?)',
        b
      );
    }
  }

  const couponCount = Number((await queryOne('SELECT COUNT(*) as c FROM coupons'))?.c || 0);
  if (couponCount === 0) {
    await execute(
      'INSERT INTO coupons (code, discount_type, discount_value, max_uses, used_count, expires_at, is_active) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(code) DO NOTHING',
      ['SOV10', 'percent', 10, 50, 0, '2027-12-31', 1]
    );
  }

  const reviewCount = Number((await queryOne('SELECT COUNT(*) as c FROM reviews'))?.c || 0);
  if (reviewCount === 0) {
    const firstProd = await queryOne('SELECT id FROM products ORDER BY id ASC LIMIT 1');
    if (firstProd) {
      await execute('INSERT INTO reviews (product_id, author_name, rating, comment) VALUES (?, ?, ?, ?)', [
        firstProd.id,
        'طارق الحميري',
        5,
        'جودة استثنائية وتفاصيل تضاهي الماركات الأوروبية. التغليف والتوصيل في صنعاء كان في قمة الرقي.',
      ]);
      await execute('INSERT INTO reviews (product_id, author_name, rating, comment) VALUES (?, ?, ?, ?)', [
        firstProd.id,
        'Nadia Al-Mansoor',
        5,
        'Refined matte finish, lightweight ventilation, and impeccable stitching on the leather strap.',
      ]);
    }
  }

  // Migrate legacy paths if any exist
  await execute("UPDATE store_settings SET value = '/logo.webp' WHERE key = 'logo_url' AND value = '/logo.jpg'");
  await execute("UPDATE hero_slides SET image_url = REPLACE(image_url, '.jpg', '.webp') WHERE image_url LIKE '/images/%.jpg'");
  await execute("UPDATE products SET images_json = REPLACE(images_json, '.jpg', '.webp') WHERE images_json LIKE '%/images/%.jpg%'");
  await execute("UPDATE hero_slides SET cta_link = '/shop' WHERE cta_link = '#catalog'");
  await execute("UPDATE hero_slides SET cta_link = '/category/horse-gear' WHERE cta_link = '#cat-horse-gear'");
  await execute("UPDATE hero_slides SET cta_link = '/category/special-packages' WHERE cta_link = '#cat-special-packages'");

  // Backfill product_variants from products.colors_json when variants table is empty for a product
  const allProds = await queryAll('SELECT id, colors_json FROM products');
  const existingVarCounts = await queryAll('SELECT product_id, COUNT(*) as c FROM product_variants GROUP BY product_id');
  const varCountMap = new Map(existingVarCounts.map((r) => [Number(r.product_id), Number(r.c)]));

  for (const p of allProds) {
    if (!varCountMap.get(Number(p.id))) {
      let cols = [];
      try {
        cols = JSON.parse(p.colors_json || '[]');
      } catch {
        cols = [];
      }
      for (let idx = 0; idx < cols.length; idx++) {
        const c = cols[idx];
        await execute(
          'INSERT INTO product_variants (product_id, color_name_ar, color_name_en, hex_code, has_color, is_metallic, shimmer_hex, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            p.id,
            c.name_ar || c.name_en || '',
            c.name_en || c.name_ar || '',
            c.hex || '#181818',
            c.has_color === false ? 0 : 1,
            c.is_metallic ? 1 : 0,
            c.shimmer_hex || '',
            c.image_url || '',
            idx,
          ]
        );
      }
    }
  }
}

let initPromise = null;

export async function initDb() {
  if (isPostgres) {
    await initPostgresSchema();
  } else {
    await initSqliteSchema();
  }
  await seedInitialData();
}

export function ensureDbReady() {
  if (!initPromise) {
    initPromise = initDb().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
