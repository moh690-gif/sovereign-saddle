import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import sharp from 'sharp';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  ensureDbReady,
  queryOne,
  queryAll,
  execute,
  insertGetId,
  hashPassword,
  verifyPassword,
  getNextOrderNumber,
} from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.join(__dirname, '..');
const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
app.set('trust proxy', 1);

const PORT = process.env.PORT || 3001;
const SITE_URL = (process.env.SITE_URL || process.env.PUBLIC_DOMAIN || '').replace(/\/+$/, '');
const USER_SESSION_SECRET =
  process.env.USER_SESSION_SECRET || 'sovereign-saddle-customer-isolation-secret-2026';
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || 'sovereign-saddle-admin-isolation-secret-2026';

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

if (fs.existsSync(UPLOADS_DIR)) {
  app.use('/uploads', express.static(UPLOADS_DIR));
}
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
}

// Ensure Neon/SQLite tables & initial seed exist before handling any /api route
app.use(
  '/api',
  ah(async (_req, _res, next) => {
    await ensureDbReady();
    next();
  })
);

// Rate Limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'TOO_MANY_REQUESTS' },
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'TOO_MANY_REQUESTS' },
});

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'TOO_MANY_REQUESTS' },
});

// Sanitization Helpers
function cleanText(val, maxLen = 1000) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function cleanUrl(val, allowRelative = false) {
  const s = String(val || '').trim();
  if (!s) return '';
  if (allowRelative && /^data:image\/(webp|png|jpeg|jpg|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
    return s.slice(0, 3_000_000);
  }
  if (allowRelative && (s.startsWith('/') || s.startsWith('#'))) return s.slice(0, 500);
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
  } catch {
    // invalid URL
  }
  return '';
}

function cleanImageList(images) {
  if (!Array.isArray(images)) return [];
  return images.map((img) => cleanUrl(img, true)).filter(Boolean);
}

function normalizeGpsLocation(raw) {
  if (!raw) return null;
  const obj = typeof raw === 'string' ? safeJsonParse(raw, null) : raw;
  if (!obj || typeof obj !== 'object') return null;
  const lat = Number(obj.lat);
  const lng = Number(obj.lng);
  const mapUrl = cleanUrl(obj.mapUrl || (Number.isFinite(lat) && Number.isFinite(lng) ? `https://www.google.com/maps?q=${lat},${lng}` : ''), false);
  const label = cleanText(obj.label || '', 200);
  if (!mapUrl && (!Number.isFinite(lat) || !Number.isFinite(lng))) return null;
  return {
    ...(Number.isFinite(lat) ? { lat } : {}),
    ...(Number.isFinite(lng) ? { lng } : {}),
    mapUrl,
    label,
  };
}

function parseDeviceInfo(uaRaw) {
  const ua = String(uaRaw || '');
  let os = 'Unknown OS';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${os} · ${browser}`;
}

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : (fwd || req.socket?.remoteAddress || req.ip || '').split(',')[0];
  return String(raw).replace(/^::ffff:/, '').trim() || '127.0.0.1';
}

// Memory storage + Sharp WebP Base64 compression for permanent DB storage on Vercel
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function fileToCompressedDataUrl(file) {
  if (!file?.buffer) return '';
  try {
    const webpBuffer = await sharp(file.buffer)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
    return `data:image/webp;base64,${webpBuffer.toString('base64')}`;
  } catch {
    const mime = /^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.mimetype || '')
      ? file.mimetype
      : 'image/jpeg';
    return `data:${mime};base64,${file.buffer.toString('base64')}`;
  }
}

// --- Separate Token Helpers (Strict Customer vs Admin Isolation) ---
function signWithSecret(payload, secret) {
  const data = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyWithSecret(token, secret) {
  if (!token || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function cookieOptions(req, maxAgeMs) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(isHttps),
    maxAge: maxAgeMs,
  };
}

function extractBearer(req, headerName = 'authorization') {
  const raw = String(req.headers[headerName] || '');
  if (raw.startsWith('Bearer ')) return raw.slice(7).trim();
  return '';
}

function formatUserRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    avatar_url: row.avatar_url,
    city: row.city || '',
    rider_level: row.rider_level || '',
    helmet_size: row.helmet_size || '',
    boot_size: row.boot_size || '',
    gps_location: normalizeGpsLocation(row.gps_location_json),
    created_at: row.created_at,
  };
}

let ensuredProfileColumns = false;
async function ensureProfileColumns() {
  if (ensuredProfileColumns) return;
  const alters = [
    'ALTER TABLE users ADD COLUMN city TEXT',
    'ALTER TABLE users ADD COLUMN rider_level TEXT',
    'ALTER TABLE users ADD COLUMN helmet_size TEXT',
    'ALTER TABLE users ADD COLUMN boot_size TEXT',
    'ALTER TABLE users ADD COLUMN gps_location_json TEXT',
  ];
  for (const sql of alters) {
    try {
      await execute(sql);
    } catch {
      // Column may already exist
    }
  }
  ensuredProfileColumns = true;
}

async function fetchUserById(userId) {
  await ensureProfileColumns();
  const row = await queryOne(
    'SELECT id, name, email, phone, avatar_url, city, rider_level, helmet_size, boot_size, gps_location_json, created_at FROM users WHERE id = ?',
    [Number(userId)]
  );
  return formatUserRecord(row);
}

async function getAuthUser(req) {
  const token = req.cookies?.ss_user_token || extractBearer(req, 'authorization');
  const parsed = verifyWithSecret(token, USER_SESSION_SECRET);
  if (!parsed?.userId || parsed?.scope !== 'customer') return null;
  return fetchUserById(Number(parsed.userId));
}

const requireUser = ah(async (req, res, next) => {
  const user = await getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'AUTH_REQUIRED' });
  req.user = user;
  next();
});

let lastPruneAt = 0;
async function pruneStaleAdminSessions() {
  const now = Date.now();
  if (now - lastPruneAt < 20000) return; // throttle prune to once every 20s under high load
  lastPruneAt = now;
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) {
    await execute("DELETE FROM admin_sessions WHERE last_active < NOW() - INTERVAL '10 minutes'");
  } else {
    await execute("DELETE FROM admin_sessions WHERE datetime(last_active) < datetime('now', '-10 minutes')");
  }
}

async function getActiveAdminSession(req) {
  await pruneStaleAdminSessions();
  const token = req.cookies?.ss_admin_token || extractBearer(req, 'x-admin-token') || extractBearer(req, 'authorization');
  const parsed = verifyWithSecret(token, ADMIN_SESSION_SECRET);
  if (!parsed?.isAdmin || !parsed?.sessionId || parsed?.scope !== 'admin') {
    return { status: 'unauthenticated', session: null };
  }
  const session = await queryOne('SELECT * FROM admin_sessions WHERE session_id = ?', [String(parsed.sessionId)]);
  if (!session) {
    return { status: 'kicked', session: null };
  }
  await execute('UPDATE admin_sessions SET last_active = CURRENT_TIMESTAMP WHERE session_id = ?', [session.session_id]);
  return { status: 'active', session };
}

const requireAdmin = ah(async (req, res, next) => {
  const { status, session } = await getActiveAdminSession(req);
  if (status === 'kicked') {
    res.clearCookie('ss_admin_token');
    return res.status(401).json({ error: 'SESSION_KICKED' });
  }
  if (status !== 'active' || !session) {
    return res.status(401).json({ error: 'ADMIN_AUTH_REQUIRED' });
  }
  req.adminSession = session;
  next();
});

// --- Real-Time SSE Notification Clients ---
const sseClients = new Map(); // userId -> Set<res>

async function pushNotification(userId, { order_number, title_ar, title_en, message_ar, message_en }) {
  const id = await insertGetId(
    'INSERT INTO notifications (user_id, order_number, title_ar, title_en, message_ar, message_en) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, order_number || null, title_ar, title_en, message_ar, message_en]
  );

  const created = await queryOne('SELECT * FROM notifications WHERE id = ?', [id]);
  const clients = sseClients.get(Number(userId));
  if (clients && created) {
    const payload = `data: ${JSON.stringify({ type: 'notification', notification: created })}\n\n`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        // closed stream
      }
    }
  }
  return created;
}

const STATUS_LABELS = {
  pending_payment: {
    ar: 'بانتظار دفع العربون',
    en: 'Awaiting Deposit Payment',
  },
  confirmed_deposit: {
    ar: 'تم تأكيد الحجز',
    en: 'Booking Confirmed',
  },
  shipped: {
    ar: 'تم الشحن',
    en: 'Shipped',
  },
  out_for_delivery: {
    ar: 'جاري التوصيل',
    en: 'Out for Delivery',
  },
  completed: {
    ar: 'مكتمل',
    en: 'Completed',
  },
  cancelled: {
    ar: 'ملغي',
    en: 'Cancelled',
  },
};

function getStatusNotificationMessages(status, orderNumber, isCustom = false) {
  const label = isCustom ? `طلبك الخاص رقم ${orderNumber}` : `طلبك رقم ${orderNumber}`;
  const labelEn = isCustom ? `your custom order ${orderNumber}` : `your order ${orderNumber}`;

  switch (status) {
    case 'pending_payment':
      return {
        ar: `${label} حالياً بانتظار دفع العربون لتأكيد الحجز.`,
        en: `${labelEn} is currently awaiting deposit payment to confirm booking.`,
      };
    case 'confirmed_deposit':
      return {
        ar: `تم تأكيد حجز ${label} بعد استلام العربون بنجاح.`,
        en: `Your booking for ${labelEn} has been confirmed following deposit receipt.`,
      };
    case 'shipped':
      return {
        ar: `تم شحن ${label} وهو الآن في الطريق إلى المقر الرئيسي.`,
        en: `${labelEn} has been shipped and is on its way to our headquarters.`,
      };
    case 'out_for_delivery':
      return {
        ar: `طلبك في الطريق إليك! مندوب التوصيل يتجه حالياً لتسليم ${label}.`,
        en: `Your order is on the way to you! Our courier is currently delivering ${labelEn}.`,
      };
    case 'completed':
      return {
        ar: `تم تسليم ${label} بنجاح واكتمل الطلب. نشكرك لثقتك بـ Sovereign Saddle.`,
        en: `${labelEn} has been delivered and completed. Thank you for choosing Sovereign Saddle.`,
      };
    case 'cancelled':
      return {
        ar: `تم إلغاء ${label} من قبل إدارة Sovereign Saddle.`,
        en: `${labelEn} has been cancelled by Sovereign Saddle management.`,
      };
    default:
      return {
        ar: `تم تحديث حالة ${label}.`,
        en: `Status updated for ${labelEn}.`,
      };
  }
}

async function getPublicSettings() {
  const rows = await queryAll('SELECT key, value FROM store_settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  delete map.admin_password_hash;
  delete map.admin_username;
  if (SITE_URL && !map.public_domain) {
    map.public_domain = SITE_URL;
  }
  return map;
}

async function getAdminSettings() {
  const rows = await queryAll('SELECT key, value FROM store_settings');
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  delete map.admin_password_hash;
  if (SITE_URL && !map.public_domain) {
    map.public_domain = SITE_URL;
  }
  return map;
}

async function getEffectiveSiteUrl(req) {
  const row = await queryOne("SELECT value FROM store_settings WHERE key = 'public_domain'");
  const configured = (SITE_URL || row?.value || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  return `${req.protocol}://${req.get('host')}`;
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function normalizeColorList(colors) {
  if (!Array.isArray(colors)) return [];
  return colors
    .filter((c) => c && (c.name_ar || c.name_en || c.hex || c.is_metallic))
    .map((c) => ({
      name_ar: cleanText(c.name_ar || c.name_en || '', 80),
      name_en: cleanText(c.name_en || c.name_ar || '', 80),
      hex: cleanText(c.hex || '#181818', 20),
      has_color: c.has_color !== false,
      is_metallic: Boolean(c.is_metallic),
      shimmer_hex: cleanText(c.shimmer_hex || '#D4AF37', 20),
      image_url: cleanUrl(c.image_url, true),
    }));
}

async function syncProductVariants(productId, colors) {
  const normalized = normalizeColorList(colors);
  await execute('DELETE FROM product_variants WHERE product_id = ?', [productId]);
  for (let idx = 0; idx < normalized.length; idx++) {
    const c = normalized[idx];
    await execute(
      'INSERT INTO product_variants (product_id, color_name_ar, color_name_en, hex_code, has_color, is_metallic, shimmer_hex, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        productId,
        c.name_ar,
        c.name_en,
        c.hex,
        c.has_color ? 1 : 0,
        c.is_metallic ? 1 : 0,
        c.shimmer_hex || '',
        c.image_url || '',
        idx,
      ]
    );
  }
  return normalized;
}

function formatProductRow(row, stats, variants) {
  const colors =
    variants.length > 0
      ? variants.map((v) => ({
          id: v.id,
          name_ar: v.color_name_ar,
          name_en: v.color_name_en,
          hex: v.hex_code,
          has_color: v.has_color !== 0,
          is_metallic: Boolean(v.is_metallic),
          shimmer_hex: v.shimmer_hex || '#D4AF37',
          image_url: v.image_url || '',
        }))
      : safeJsonParse(row.colors_json, []);

  return {
    ...row,
    images: safeJsonParse(row.images_json, []),
    colors,
    sizes: safeJsonParse(row.sizes_json, []),
    measurements: safeJsonParse(row.measurements_json, []),
    is_package: Boolean(row.is_package),
    package_pieces: safeJsonParse(row.package_pieces_json, []),
    featured: Boolean(row.featured),
    home_tabs: safeJsonParse(row.home_tabs_json, []),
    sales_count: Number(row.sales_count || 0),
    review_count: Number(stats?.count || 0),
    avg_rating: Number(Number(stats?.avg_rating || 0).toFixed(1)),
  };
}

const VALID_HOME_TABS = new Set(['for_you', 'newest', 'offers', 'bestsellers']);
function normalizeHomeTabs(tabs) {
  if (!Array.isArray(tabs)) return [];
  return Array.from(new Set(tabs.map((x) => String(x)).filter((x) => VALID_HOME_TABS.has(x))));
}

async function parseProduct(row) {
  if (!row) return null;
  const [stats, variants] = await Promise.all([
    queryOne('SELECT COUNT(*) as count, COALESCE(AVG(rating), 0) as avg_rating FROM reviews WHERE product_id = ?', [
      row.id,
    ]),
    queryAll('SELECT * FROM product_variants WHERE product_id = ? ORDER BY sort_order ASC, id ASC', [row.id]),
  ]);
  return formatProductRow(row, stats, variants);
}

async function parseProducts(rows) {
  if (!rows || rows.length === 0) return [];
  const [allStats, allVariants] = await Promise.all([
    queryAll('SELECT product_id, COUNT(*) as count, COALESCE(AVG(rating), 0) as avg_rating FROM reviews GROUP BY product_id'),
    queryAll('SELECT * FROM product_variants ORDER BY sort_order ASC, id ASC'),
  ]);
  const statsMap = new Map(allStats.map((s) => [Number(s.product_id), s]));
  const variantsMap = new Map();
  for (const v of allVariants) {
    const pid = Number(v.product_id);
    if (!variantsMap.has(pid)) variantsMap.set(pid, []);
    variantsMap.get(pid).push(v);
  }
  return rows.map((row) => formatProductRow(row, statsMap.get(Number(row.id)), variantsMap.get(Number(row.id)) || []));
}

// --- Store Bootstrap Endpoint ---
app.get(
  '/api/bootstrap',
  ah(async (req, res) => {
    const [settings, categories, slides, rawProducts, cities, banks, user] = await Promise.all([
      getPublicSettings(),
      queryAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC'),
      queryAll('SELECT * FROM hero_slides ORDER BY sort_order ASC, id ASC'),
      queryAll('SELECT * FROM products ORDER BY featured DESC, id DESC'),
      queryAll('SELECT * FROM delivery_cities WHERE is_active = 1 ORDER BY id ASC'),
      queryAll('SELECT * FROM bank_accounts ORDER BY id ASC'),
      getAuthUser(req),
    ]);

    const products = await parseProducts(rawProducts);

    let wishlist = [];
    let notifications = [];
    let cart = [];
    if (user) {
      const [wishRows, notifRows, cartRow] = await Promise.all([
        queryAll('SELECT product_id FROM wishlist WHERE user_id = ?', [user.id]),
        queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40', [user.id]),
        queryOne('SELECT items_json FROM user_carts WHERE user_id = ?', [user.id]),
      ]);
      wishlist = wishRows.map((r) => r.product_id);
      notifications = notifRows;
      cart = cartRow ? safeJsonParse(cartRow.items_json, []) : [];
    }

    if (!user) {
      res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=45');
    } else {
      res.setHeader('Cache-Control', 'private, no-cache');
    }
    res.json({ settings, categories, slides, products, cities, banks, user, wishlist, notifications, cart });
  })
);

// --- User Profile Update (Name, Phone, Email, Equestrian Sizes & GPS) ---
app.put(
  '/api/user/profile',
  requireUser,
  ah(async (req, res) => {
    await ensureProfileColumns();

    const name = cleanText(req.body.name ?? req.user.name, 120);
    const phoneRaw = req.body.phone !== undefined ? cleanText(req.body.phone, 40).replace(/\s+/g, '') : req.user.phone;
    const emailRaw =
      req.body.email !== undefined ? cleanText(req.body.email, 160).toLowerCase() : req.user.email;
    const city = req.body.city !== undefined ? cleanText(req.body.city, 100) : req.user.city || '';
    const rider_level =
      req.body.rider_level !== undefined ? cleanText(req.body.rider_level, 100) : req.user.rider_level || '';
    const helmet_size =
      req.body.helmet_size !== undefined ? cleanText(req.body.helmet_size, 50) : req.user.helmet_size || '';
    const boot_size =
      req.body.boot_size !== undefined ? cleanText(req.body.boot_size, 50) : req.user.boot_size || '';

    if (!name) {
      return res.status(400).json({ error: 'NAME_REQUIRED' });
    }
    if (!phoneRaw || phoneRaw.replace(/\D/g, '').length < 6) {
      return res.status(400).json({ error: 'INVALID_PHONE' });
    }

    const emailToSave = emailRaw || null;
    if (emailToSave && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailToSave)) {
      return res.status(400).json({ error: 'INVALID_EMAIL' });
    }

    const gps =
      req.body.gps_location !== undefined
        ? normalizeGpsLocation(req.body.gps_location)
        : req.user.gps_location || null;

    await execute(
      `UPDATE users SET
        name = ?,
        phone = ?,
        email = ?,
        city = ?,
        rider_level = ?,
        helmet_size = ?,
        boot_size = ?,
        gps_location_json = ?
      WHERE id = ?`,
      [
        name,
        phoneRaw,
        emailToSave,
        city,
        rider_level,
        helmet_size,
        boot_size,
        gps ? JSON.stringify(gps) : null,
        req.user.id,
      ]
    );

    const updatedUser = await fetchUserById(req.user.id);
    res.json({ ok: true, user: updatedUser });
  })
);

// --- Product Details + Reviews ---
app.get(
  '/api/products/:slugOrId',
  ah(async (req, res) => {
    const param = req.params.slugOrId;
    const row = /^\d+$/.test(param)
      ? await queryOne('SELECT * FROM products WHERE id = ?', [Number(param)])
      : await queryOne('SELECT * FROM products WHERE slug = ?', [param]);
    if (!row) return res.status(404).json({ error: 'NOT_FOUND' });
    const [product, reviews] = await Promise.all([
      parseProduct(row),
      queryAll('SELECT * FROM reviews WHERE product_id = ? ORDER BY id DESC', [row.id]),
    ]);
    res.json({ product, reviews });
  })
);

app.post(
  '/api/products/:id/reviews',
  requireUser,
  ah(async (req, res) => {
    const productId = Number(req.params.id);
    const numRating = Number(req.body.rating);
    const comment = cleanText(req.body.comment, 1000);
    if (!numRating || numRating < 1 || numRating > 5 || !comment) {
      return res.status(400).json({ error: 'INVALID_REVIEW' });
    }
    const prod = await queryOne('SELECT id FROM products WHERE id = ?', [productId]);
    if (!prod) return res.status(404).json({ error: 'NOT_FOUND' });

    const id = await insertGetId(
      'INSERT INTO reviews (product_id, user_id, author_name, rating, comment) VALUES (?, ?, ?, ?, ?)',
      [productId, req.user.id, req.user.name, numRating, comment]
    );
    const review = await queryOne('SELECT * FROM reviews WHERE id = ?', [id]);
    res.json({ review });
  })
);

// --- Helper to merge guest cart/wishlist into user on auth ---
async function mergeUserStateOnAuth(userId, guestWishlist, guestCart) {
  if (Array.isArray(guestWishlist)) {
    for (const pid of guestWishlist) {
      if (Number.isInteger(Number(pid))) {
        await execute('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?) ON CONFLICT(user_id, product_id) DO NOTHING', [
          userId,
          Number(pid),
        ]);
      }
    }
  }

  const existingCartRow = await queryOne('SELECT items_json FROM user_carts WHERE user_id = ?', [userId]);
  const dbCart = existingCartRow ? safeJsonParse(existingCartRow.items_json, []) : [];
  if (Array.isArray(guestCart) && guestCart.length > 0) {
    const merged = [...dbCart];
    for (const gc of guestCart) {
      if (!gc || !gc.productId) continue;
      const idx = merged.findIndex((m) => m.key === gc.key);
      if (idx >= 0) {
        merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + (Number(gc.quantity) || 1) };
      } else {
        merged.push(gc);
      }
    }
    await execute(
      'INSERT INTO user_carts (user_id, items_json, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET items_json = excluded.items_json, updated_at = CURRENT_TIMESTAMP',
      [userId, JSON.stringify(merged)]
    );
    return merged;
  }
  return dbCart;
}

// --- User Authentication ---
app.post(
  '/api/auth/register',
  authLimiter,
  ah(async (req, res) => {
    await ensureProfileColumns();
    const name = cleanText(req.body.name, 120);
    const idClean = cleanText(req.body.identifier, 160);
    const password = String(req.body.password || '');
    const { guestWishlist, guestCart } = req.body;

    if (!name || !idClean) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'WEAK_PASSWORD' });
    }
    const isEmail = idClean.includes('@');
    const email = isEmail ? idClean.toLowerCase() : null;
    const phone = !isEmail ? idClean.replace(/\s+/g, '') : null;

    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'INVALID_IDENTIFIER' });
    }
    if (!isEmail && phone.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: 'INVALID_IDENTIFIER' });
    }

    const existing = email
      ? await queryOne('SELECT id FROM users WHERE email = ?', [email])
      : await queryOne('SELECT id FROM users WHERE phone = ?', [phone]);
    if (existing) {
      return res.status(409).json({ error: 'ACCOUNT_EXISTS' });
    }

    const userId = await insertGetId('INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)', [
      name,
      email,
      phone,
      hashPassword(password),
    ]);

    const cart = await mergeUserStateOnAuth(userId, guestWishlist, guestCart);

    const token = signWithSecret({ userId, scope: 'customer' }, USER_SESSION_SECRET);
    res.cookie('ss_user_token', token, cookieOptions(req, 30 * 24 * 3600 * 1000));
    const [user, wishRows, notifications] = await Promise.all([
      fetchUserById(userId),
      queryAll('SELECT product_id FROM wishlist WHERE user_id = ?', [userId]),
      queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC', [userId]),
    ]);
    res.json({ user, wishlist: wishRows.map((r) => r.product_id), notifications, cart, token });
  })
);

app.post(
  '/api/auth/login',
  authLimiter,
  ah(async (req, res) => {
    await ensureProfileColumns();
    const idClean = cleanText(req.body.identifier, 160);
    const password = String(req.body.password || '');
    const { guestWishlist, guestCart } = req.body;

    if (!idClean || !password) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
    }
    const userRow = idClean.includes('@')
      ? await queryOne('SELECT * FROM users WHERE email = ?', [idClean.toLowerCase()])
      : await queryOne('SELECT * FROM users WHERE phone = ?', [idClean.replace(/\s+/g, '')]);

    if (!userRow) {
      return res.status(404).json({ error: 'ACCOUNT_NOT_FOUND' });
    }
    if (!userRow.password_hash) {
      return res.status(400).json({ error: 'GOOGLE_ACCOUNT_ONLY' });
    }
    if (!verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'WRONG_PASSWORD' });
    }

    if (!userRow.password_hash.startsWith('$2')) {
      await execute('UPDATE users SET password_hash = ? WHERE id = ?', [hashPassword(password), userRow.id]);
    }

    const cart = await mergeUserStateOnAuth(userRow.id, guestWishlist, guestCart);

    const token = signWithSecret({ userId: userRow.id, scope: 'customer' }, USER_SESSION_SECRET);
    res.cookie('ss_user_token', token, cookieOptions(req, 30 * 24 * 3600 * 1000));
    const user = await fetchUserById(userRow.id);
    const [wishRows, notifications] = await Promise.all([
      queryAll('SELECT product_id FROM wishlist WHERE user_id = ?', [user.id]),
      queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC', [user.id]),
    ]);
    res.json({ user, wishlist: wishRows.map((r) => r.product_id), notifications, cart, token });
  })
);

app.get(
  '/api/auth/google/url',
  ah(async (req, res) => {
    const clientIdRow = await queryOne("SELECT value FROM store_settings WHERE key = 'google_client_id'");
    const clientId = clientIdRow?.value || process.env.GOOGLE_CLIENT_ID || '';
    if (!clientId) {
      return res.json({ configured: false });
    }
    const redirectUri = `${await getEffectiveSiteUrl(req)}/api/auth/google/callback`;
    const url =
      `https://accounts.google.com/o/oauth2/v2/auth?` +
      new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'token id_token',
        scope: 'openid email profile',
        nonce: crypto.randomBytes(8).toString('hex'),
      }).toString();
    res.json({ configured: true, url, clientId });
  })
);

app.post(
  '/api/auth/google',
  authLimiter,
  ah(async (req, res) => {
    await ensureProfileColumns();
    const { idToken, email, name, googleId, guestWishlist, guestCart } = req.body;
    let verifiedEmail = null;
    let verifiedName = null;
    let verifiedSub = null;

    if (idToken) {
      try {
        const resp = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
        if (!resp.ok) return res.status(401).json({ error: 'INVALID_GOOGLE_TOKEN' });
        const data = await resp.json();
        verifiedEmail = data.email?.toLowerCase();
        verifiedName = cleanText(data.name || verifiedEmail?.split('@')[0], 120);
        verifiedSub = data.sub;
      } catch {
        return res.status(401).json({ error: 'GOOGLE_VERIFY_FAILED' });
      }
    } else {
      const clientIdRow = await queryOne("SELECT value FROM store_settings WHERE key = 'google_client_id'");
      if (clientIdRow?.value) {
        return res.status(400).json({ error: 'ID_TOKEN_REQUIRED' });
      }
      const cleanedEmail = cleanText(email, 160).toLowerCase();
      if (!cleanedEmail || !cleanedEmail.includes('@')) return res.status(400).json({ error: 'EMAIL_REQUIRED' });
      verifiedEmail = cleanedEmail;
      verifiedName = cleanText(name, 120) || verifiedEmail.split('@')[0];
      verifiedSub =
        cleanText(googleId, 120) ||
        `google-local-${crypto.createHash('sha256').update(verifiedEmail).digest('hex').slice(0, 16)}`;
    }

    let userRow = await queryOne('SELECT * FROM users WHERE google_id = ? OR email = ?', [verifiedSub, verifiedEmail]);

    if (!userRow) {
      const newUserId = await insertGetId('INSERT INTO users (name, email, google_id) VALUES (?, ?, ?)', [
        verifiedName,
        verifiedEmail,
        verifiedSub,
      ]);
      userRow = await queryOne('SELECT * FROM users WHERE id = ?', [newUserId]);
    } else if (!userRow.google_id) {
      await execute('UPDATE users SET google_id = ? WHERE id = ?', [verifiedSub, userRow.id]);
    }

    const cart = await mergeUserStateOnAuth(userRow.id, guestWishlist, guestCart);

    const token = signWithSecret({ userId: userRow.id, scope: 'customer' }, USER_SESSION_SECRET);
    res.cookie('ss_user_token', token, cookieOptions(req, 30 * 24 * 3600 * 1000));
    const user = await fetchUserById(userRow.id);
    const [wishRows, notifications] = await Promise.all([
      queryAll('SELECT product_id FROM wishlist WHERE user_id = ?', [user.id]),
      queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC', [user.id]),
    ]);
    res.json({ user, wishlist: wishRows.map((r) => r.product_id), notifications, cart, token });
  })
);

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('ss_user_token');
  res.json({ ok: true });
});

// --- Server-Side User Cart Isolation ---
app.get(
  '/api/cart',
  requireUser,
  ah(async (req, res) => {
    const row = await queryOne('SELECT items_json FROM user_carts WHERE user_id = ?', [req.user.id]);
    res.json({ cart: row ? safeJsonParse(row.items_json, []) : [] });
  })
);

app.put(
  '/api/cart',
  requireUser,
  ah(async (req, res) => {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    await execute(
      'INSERT INTO user_carts (user_id, items_json, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET items_json = excluded.items_json, updated_at = CURRENT_TIMESTAMP',
      [req.user.id, JSON.stringify(items)]
    );
    res.json({ ok: true });
  })
);

// --- Wishlist (Strictly User-Scoped) ---
app.post(
  '/api/wishlist/toggle',
  requireUser,
  ah(async (req, res) => {
    const productId = Number(req.body.productId);
    if (!Number.isInteger(productId)) return res.status(400).json({ error: 'INVALID_PRODUCT' });
    const existing = await queryOne('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?', [
      req.user.id,
      productId,
    ]);
    if (existing) {
      await execute('DELETE FROM wishlist WHERE id = ? AND user_id = ?', [existing.id, req.user.id]);
    } else {
      await execute('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?) ON CONFLICT(user_id, product_id) DO NOTHING', [
        req.user.id,
        productId,
      ]);
    }
    const wishlist = (await queryAll('SELECT product_id FROM wishlist WHERE user_id = ?', [req.user.id])).map(
      (r) => r.product_id
    );
    res.json({ wishlist });
  })
);

// --- Notifications & Real-Time SSE (Strictly User-Scoped) ---
app.get(
  '/api/notifications/stream',
  ah(async (req, res) => {
    const user = await getAuthUser(req);
    if (!user) return res.status(401).end();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (!sseClients.has(user.id)) sseClients.set(user.id, new Set());
    sseClients.get(user.id).add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.get(user.id)?.delete(res);
    });
  })
);

app.post(
  '/api/notifications/read',
  requireUser,
  ah(async (req, res) => {
    const { id } = req.body;
    if (id) {
      await execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [Number(id), req.user.id]);
    } else {
      await execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    }
    const notifications = await queryAll('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40', [
      req.user.id,
    ]);
    res.json({ notifications });
  })
);

// --- Coupon Validation ---
app.post(
  '/api/coupons/validate',
  ah(async (req, res) => {
    const cleanCode = cleanText(req.body.code, 50).toUpperCase();
    if (!cleanCode) return res.status(400).json({ error: 'EMPTY_CODE' });

    const coupon = await queryOne('SELECT * FROM coupons WHERE UPPER(code) = ?', [cleanCode]);
    if (!coupon || !coupon.is_active) return res.status(404).json({ error: 'INVALID_COUPON' });
    if (coupon.used_count >= coupon.max_uses) return res.status(400).json({ error: 'COUPON_EXHAUSTED' });
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date(new Date().toISOString().slice(0, 10))) {
      return res.status(400).json({ error: 'COUPON_EXPIRED' });
    }

    const sub = Number(req.body.subtotalYer) || 0;
    const discountYer =
      coupon.discount_type === 'percent'
        ? Math.round((sub * coupon.discount_value) / 100)
        : Math.min(sub, Math.round(coupon.discount_value));

    res.json({ coupon, discountYer });
  })
);

// --- Orders (Protected by Auth Gate + Rate Limiter) ---
app.post(
  '/api/orders',
  requireUser,
  orderLimiter,
  ah(async (req, res) => {
    const customer_name = cleanText(req.body.customer_name, 120);
    const customer_phone = cleanText(req.body.customer_phone, 40);
    const city_id = Number(req.body.city_id);
    const gps = normalizeGpsLocation(req.body.gps_location);
    const rawAddress = cleanText(req.body.address, 300);
    const address =
      rawAddress ||
      (gps
        ? [gps.label ? `معلم قريب: ${gps.label}` : '', gps.mapUrl ? `GPS: ${gps.mapUrl}` : '']
            .filter(Boolean)
            .join(' | ')
        : '');
    const notes = cleanText(req.body.notes, 500);
    const coupon_code = cleanText(req.body.coupon_code, 50);
    const { items, currency, terms_accepted } = req.body;

    if (!customer_name || !customer_phone || !address || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
    }
    if (!terms_accepted) return res.status(400).json({ error: 'TERMS_REQUIRED' });

    const city = await queryOne('SELECT * FROM delivery_cities WHERE id = ?', [city_id]);
    if (!city) return res.status(400).json({ error: 'INVALID_CITY' });

    const [sarRow, usdRow] = await Promise.all([
      queryOne("SELECT value FROM store_settings WHERE key = 'sar_rate'"),
      queryOne("SELECT value FROM store_settings WHERE key = 'usd_rate'"),
    ]);
    const sarRate = Math.max(1, Number(sarRow?.value || 140));
    const usdRate = Math.max(1, Number(usdRow?.value || 530));
    const selectedCurrency = currency === 'SAR' || currency === 'USD' ? currency : 'YER';

    let subtotalYer = 0;
    const normalizedItems = [];

    for (const item of items) {
      const prod = await queryOne('SELECT * FROM products WHERE id = ?', [Number(item.productId)]);
      if (!prod) return res.status(400).json({ error: 'PRODUCT_NOT_FOUND' });
      if (prod.stock_status === 'out_of_stock') {
        return res.status(400).json({ error: 'OUT_OF_STOCK', product: prod.name_ar, product_en: prod.name_en });
      }

      const unitPriceYer =
        prod.discount_price_yer && prod.discount_price_yer > 0 ? prod.discount_price_yer : prod.price_yer;
      const qty = Math.max(1, Math.min(99, Number(item.quantity) || 1));
      if (prod.stock_status === 'limited' && prod.stock_count > 0 && qty > prod.stock_count) {
        return res.status(400).json({
          error: 'INSUFFICIENT_STOCK',
          product: prod.name_ar,
          product_en: prod.name_en,
          available: prod.stock_count,
        });
      }
      subtotalYer += unitPriceYer * qty;

      normalizedItems.push({
        productId: prod.id,
        name_ar: prod.name_ar,
        name_en: prod.name_en,
        image: cleanUrl(item.image, true) || safeJsonParse(prod.images_json, [])[0] || '/logo.webp',
        color: item.color || null,
        size: item.size ? cleanText(item.size, 60) : null,
        measurement: item.measurement ? cleanText(item.measurement, 60) : null,
        packageSizes: item.packageSizes || null,
        quantity: qty,
        unitPriceYer,
      });
    }

    let discountYer = 0;
    let validCouponCode = null;
    if (coupon_code) {
      const cleanCode = coupon_code.toUpperCase();
      const coupon = await queryOne('SELECT * FROM coupons WHERE UPPER(code) = ?', [cleanCode]);
      if (coupon && coupon.is_active && coupon.used_count < coupon.max_uses) {
        const notExpired =
          !coupon.expires_at || new Date(coupon.expires_at) >= new Date(new Date().toISOString().slice(0, 10));
        if (notExpired) {
          discountYer =
            coupon.discount_type === 'percent'
              ? Math.round((subtotalYer * coupon.discount_value) / 100)
              : Math.min(subtotalYer, Math.round(coupon.discount_value));
          validCouponCode = coupon.code;
          const newUsed = coupon.used_count + 1;
          await execute('UPDATE coupons SET used_count = ?, is_active = ? WHERE id = ?', [
            newUsed,
            newUsed >= coupon.max_uses ? 0 : 1,
            coupon.id,
          ]);
        }
      }
    }

    const deliveryFeeYer = city.fee_yer;
    const totalYer = Math.max(0, subtotalYer - discountYer + deliveryFeeYer);
    const depositYer = Math.round(totalYer * 0.5);
    const orderNumber = await getNextOrderNumber();

    await execute(
      `INSERT INTO orders (
        order_number, user_id, customer_name, customer_phone, city_name_ar, city_name_en,
        address, items_json, currency, sar_rate, usd_rate, subtotal_yer, delivery_fee_yer, discount_yer,
        coupon_code, total_yer, deposit_yer, terms_accepted, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'pending_payment', ?)`,
      [
        orderNumber,
        req.user.id,
        customer_name,
        customer_phone,
        city.name_ar,
        city.name_en,
        address,
        JSON.stringify(normalizedItems),
        selectedCurrency,
        sarRate,
        usdRate,
        subtotalYer,
        deliveryFeeYer,
        discountYer,
        validCouponCode,
        totalYer,
        depositYer,
        notes,
      ]
    );

    await execute(
      "INSERT INTO user_carts (user_id, items_json) VALUES (?, '[]') ON CONFLICT(user_id) DO UPDATE SET items_json = '[]'",
      [req.user.id]
    );

    for (const ni of normalizedItems) {
      await execute('UPDATE products SET sales_count = COALESCE(sales_count, 0) + ? WHERE id = ?', [
        ni.quantity,
        ni.productId,
      ]);
    }

    const order = await queryOne('SELECT * FROM orders WHERE order_number = ?', [orderNumber]);

    await pushNotification(req.user.id, {
      order_number: orderNumber,
      title_ar: `تم تسجيل الطلب ${orderNumber}`,
      title_en: `Order ${orderNumber} Registered`,
      message_ar: `تم استلام طلبك رقم ${orderNumber} بنجاح وهو الآن بانتظار دفع العربون (50%).`,
      message_en: `Your order ${orderNumber} has been registered and is awaiting 50% deposit payment.`,
    });

    res.json({ order: { ...order, items: normalizedItems, gps_location: gps } });
  })
);

// --- Global Custom Orders (Protected by Auth Gate + Rate Limiter, Base64 WebP stored in DB) ---
app.post(
  '/api/custom-orders',
  requireUser,
  orderLimiter,
  upload.single('image'),
  ah(async (req, res) => {
    const customer_name = cleanText(req.body.customer_name, 120);
    const customer_phone = cleanText(req.body.customer_phone, 40);
    const product_name = cleanText(req.body.product_name, 200);
    const rawUrl = String(req.body.product_url || '').trim();
    const product_url = cleanUrl(rawUrl, false);
    const color_size = cleanText(req.body.color_size, 150);
    const gps = normalizeGpsLocation(req.body.gps_location);
    const gpsSummary = gps
      ? [gps.label ? `معلم قريب: ${gps.label}` : '', gps.mapUrl ? `GPS: ${gps.mapUrl}` : '']
          .filter(Boolean)
          .join(' | ')
      : '';
    const notes = [cleanText(req.body.notes, 500), gpsSummary].filter(Boolean).join(' — ').slice(0, 600);

    if (!customer_name || !customer_phone || !product_name || !rawUrl) {
      return res.status(400).json({ error: 'MISSING_FIELDS' });
    }
    if (!product_url) {
      return res.status(400).json({ error: 'INVALID_URL' });
    }
    const orderNumber = await getNextOrderNumber();
    const imageUrl = req.file ? await fileToCompressedDataUrl(req.file) : '';

    await execute(
      `INSERT INTO custom_orders (
        order_number, user_id, customer_name, customer_phone, product_name, product_url, color_size, image_url, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment')`,
      [orderNumber, req.user.id, customer_name, customer_phone, product_name, product_url, color_size, imageUrl, notes]
    );

    const customOrder = await queryOne('SELECT * FROM custom_orders WHERE order_number = ?', [orderNumber]);

    await pushNotification(req.user.id, {
      order_number: orderNumber,
      title_ar: `تم تسجيل طلب الاستيراد ${orderNumber}`,
      title_en: `Custom Order ${orderNumber} Received`,
      message_ar: `تم استلام طلب الاستيراد الخاص رقم ${orderNumber} (${product_name}) وهو الآن بانتظار المراجعة ودفع العربون.`,
      message_en: `Your global custom order ${orderNumber} (${product_name}) has been received and is awaiting review & deposit.`,
    });

    res.json({ customOrder: { ...customOrder, gps_location: gps } });
  })
);

// --- User Orders & Public Tracking ---
app.get(
  '/api/my-orders',
  requireUser,
  ah(async (req, res) => {
    const [rawOrders, customOrders] = await Promise.all([
      queryAll('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC', [req.user.id]),
      queryAll('SELECT * FROM custom_orders WHERE user_id = ? ORDER BY id DESC', [req.user.id]),
    ]);
    const orders = rawOrders.map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }));
    res.json({ orders, customOrders });
  })
);

app.get(
  '/api/orders/track',
  orderLimiter,
  ah(async (req, res) => {
    const rawNum = cleanText(req.query.orderNumber, 30);
    const rawPhone = cleanText(req.query.phone, 30).replace(/\s+/g, '');
    if (!rawNum || !rawPhone) return res.status(400).json({ error: 'MISSING_PARAMS' });

    const normalizedNum = rawNum.startsWith('#') ? rawNum : `#${rawNum}`;
    const order = await queryOne(
      "SELECT order_number, customer_name, status, currency, total_yer, deposit_yer, created_at, items_json FROM orders WHERE UPPER(order_number) = UPPER(?) AND REPLACE(customer_phone, ' ', '') = ?",
      [normalizedNum, rawPhone]
    );

    if (order) {
      return res.json({ type: 'regular', order: { ...order, items: safeJsonParse(order.items_json, []) } });
    }

    const customOrder = await queryOne(
      "SELECT order_number, customer_name, product_name, status, estimated_total_yer, created_at FROM custom_orders WHERE UPPER(order_number) = UPPER(?) AND REPLACE(customer_phone, ' ', '') = ?",
      [normalizedNum, rawPhone]
    );

    if (customOrder) {
      return res.json({ type: 'custom', order: customOrder });
    }

    res.status(404).json({ error: 'ORDER_NOT_FOUND' });
  })
);

// --- Admin Multi-Session Auth & Remote Session Management ---
app.get(
  ['/api/admin/session', '/api/admin/me'],
  ah(async (req, res) => {
    const { status, session } = await getActiveAdminSession(req);
    if (status === 'kicked') {
      res.clearCookie('ss_admin_token');
      return res.json({ authenticated: false, kicked: true });
    }
    if (status === 'active' && session) {
      return res.json({
        authenticated: true,
        kicked: false,
        sessionId: session.session_id,
        adminName: session.admin_name,
      });
    }
    res.json({ authenticated: false, kicked: false });
  })
);

app.post(
  '/api/admin/login',
  adminLoginLimiter,
  ah(async (req, res) => {
    const usernameInput = cleanText(req.body.username, 80).toLowerCase();
    const deviceLabel = cleanText(req.body.device_label || req.body.admin_name, 80);
    const password = String(req.body.password || '');

    const [userSetting, hashSetting] = await Promise.all([
      queryOne("SELECT value FROM store_settings WHERE key = 'admin_username'"),
      queryOne("SELECT value FROM store_settings WHERE key = 'admin_password_hash'"),
    ]);

    const storedUsername = (userSetting?.value || 'admin').trim().toLowerCase();
    const storedHash = hashSetting?.value;

    if (!usernameInput || usernameInput !== storedUsername || !password || !verifyPassword(password, storedHash)) {
      return res.status(401).json({ error: 'INVALID_ADMIN_CREDENTIALS' });
    }

    if (!storedHash.startsWith('$2')) {
      await execute("UPDATE store_settings SET value = ? WHERE key = 'admin_password_hash'", [hashPassword(password)]);
    }

    const sessionId = crypto.randomUUID();
    const deviceInfo = parseDeviceInfo(req.headers['user-agent']);
    const ipAddress = getClientIp(req);
    const sessionLabel = deviceLabel || storedUsername;

    await execute('INSERT INTO admin_sessions (session_id, admin_name, device_info, ip_address) VALUES (?, ?, ?, ?)', [
      sessionId,
      sessionLabel,
      deviceInfo,
      ipAddress,
    ]);

    const token = signWithSecret({ isAdmin: true, sessionId, scope: 'admin' }, ADMIN_SESSION_SECRET);
    res.cookie('ss_admin_token', token, cookieOptions(req, 7 * 24 * 3600 * 1000));
    res.json({ authenticated: true, sessionId, adminName: sessionLabel, token });
  })
);

app.post(
  '/api/admin/heartbeat',
  requireAdmin,
  ah(async (req, res) => {
    const sessions = await queryAll('SELECT * FROM admin_sessions ORDER BY last_active DESC');
    res.json({ ok: true, sessions, currentSessionId: req.adminSession.session_id });
  })
);

app.post(
  ['/api/admin/logout', '/api/admin/session/close'],
  ah(async (req, res) => {
    const token = req.cookies?.ss_admin_token;
    const parsed = verifyWithSecret(token, ADMIN_SESSION_SECRET);
    if (parsed?.sessionId) {
      await execute('DELETE FROM admin_sessions WHERE session_id = ?', [String(parsed.sessionId)]);
    }
    res.clearCookie('ss_admin_token');
    res.json({ ok: true });
  })
);

// Reset / Clear Sales & Deposits Counter
app.post(
  '/api/admin/sales/reset',
  requireAdmin,
  ah(async (_req, res) => {
    const nowIso = new Date().toISOString();
    await execute(
      'INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      ['sales_reset_at', nowIso]
    );
    res.json({ ok: true, sales_reset_at: nowIso });
  })
);

// Remote Kick Specific Admin Session (Cannot kick self)
app.delete(
  '/api/admin/sessions/:sessionId',
  requireAdmin,
  ah(async (req, res) => {
    const targetId = String(req.params.sessionId || '');
    if (targetId === 'others-all') {
      await execute('DELETE FROM admin_sessions WHERE session_id != ?', [req.adminSession.session_id]);
    } else {
      if (targetId === req.adminSession.session_id) {
        return res.status(400).json({ error: 'CANNOT_KICK_SELF' });
      }
      await execute('DELETE FROM admin_sessions WHERE session_id = ?', [targetId]);
    }
    const sessions = await queryAll('SELECT * FROM admin_sessions ORDER BY last_active DESC');
    res.json({ sessions, currentSessionId: req.adminSession.session_id });
  })
);

// --- Admin File Upload (Compressed WebP Base64 Data URLs for Permanent DB Storage) ---
app.post(
  '/api/admin/upload',
  requireAdmin,
  upload.array('files', 10),
  ah(async (req, res) => {
    const urls = await Promise.all((req.files || []).map((f) => fileToCompressedDataUrl(f)));
    res.json({ urls: urls.filter(Boolean) });
  })
);

// --- Ultra-Fast Live Orders & Sessions Endpoint (Lightweight for 3s Live Sync) ---
app.get(
  '/api/admin/live-orders',
  requireAdmin,
  ah(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const [rawOrders, customOrders, sessions, settings] = await Promise.all([
      queryAll('SELECT * FROM orders ORDER BY id DESC'),
      queryAll('SELECT * FROM custom_orders ORDER BY id DESC'),
      queryAll('SELECT * FROM admin_sessions ORDER BY last_active DESC'),
      getAdminSettings(),
    ]);

    const orders = rawOrders.map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }));
    const activeOrdersList = orders.filter((o) => o.status !== 'completed');
    const activeCustomOrdersList = customOrders.filter((c) => c.status !== 'completed');
    const archivedOrders =
      orders.filter((o) => o.status === 'completed').length +
      customOrders.filter((c) => c.status === 'completed').length;
    const totalOrders = activeOrdersList.length + activeCustomOrdersList.length;
    const pendingOrders =
      activeOrdersList.filter((o) => o.status === 'pending_payment').length +
      activeCustomOrdersList.filter((c) => c.status === 'pending_payment').length;
    const confirmedOrders =
      activeOrdersList.filter((o) => ['confirmed_deposit', 'shipped', 'out_for_delivery'].includes(o.status)).length +
      activeCustomOrdersList.filter((c) => ['confirmed_deposit', 'shipped', 'out_for_delivery'].includes(c.status)).length;

    const resetCutoff = settings.sales_reset_at ? new Date(settings.sales_reset_at).getTime() : 0;
    const isAfterReset = (o) => {
      if (!resetCutoff || Number.isNaN(resetCutoff)) return true;
      const t = new Date(o.created_at).getTime();
      return Number.isNaN(t) ? true : t >= resetCutoff;
    };

    const totalSalesYer = orders
      .filter((o) => o.status !== 'cancelled' && isAfterReset(o))
      .reduce((acc, o) => acc + (Number(o.total_yer) || 0), 0);
    const totalDepositReceivedYer = orders
      .filter((o) => ['confirmed_deposit', 'shipped', 'out_for_delivery', 'completed'].includes(o.status) && isAfterReset(o))
      .reduce((acc, o) => acc + (Number(o.deposit_yer) || 0), 0);

    res.json({
      stats: {
        totalOrders,
        archivedOrders,
        pendingOrders,
        confirmedOrders,
        totalSalesYer,
        totalDepositReceivedYer,
        activeAdmins: sessions.length,
      },
      sessions,
      orders,
      customOrders,
    });
  })
);

// --- Admin Overview & Full Data ---
app.get(
  '/api/admin/dashboard',
  requireAdmin,
  ah(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const [
      rawOrders,
      customOrders,
      rawProducts,
      categories,
      slides,
      coupons,
      cities,
      banks,
      reviews,
      users,
      sessions,
      settings,
    ] = await Promise.all([
      queryAll('SELECT * FROM orders ORDER BY id DESC'),
      queryAll('SELECT * FROM custom_orders ORDER BY id DESC'),
      queryAll('SELECT * FROM products ORDER BY id DESC'),
      queryAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC'),
      queryAll('SELECT * FROM hero_slides ORDER BY sort_order ASC, id ASC'),
      queryAll('SELECT * FROM coupons ORDER BY id DESC'),
      queryAll('SELECT * FROM delivery_cities ORDER BY id ASC'),
      queryAll('SELECT * FROM bank_accounts ORDER BY id ASC'),
      queryAll(
        'SELECT r.*, p.name_ar as product_name_ar, p.name_en as product_name_en FROM reviews r LEFT JOIN products p ON r.product_id = p.id ORDER BY r.id DESC'
      ),
      queryAll('SELECT id, name, email, phone, created_at FROM users ORDER BY id DESC'),
      queryAll('SELECT * FROM admin_sessions ORDER BY last_active DESC'),
      getAdminSettings(),
    ]);

    const orders = rawOrders.map((o) => ({ ...o, items: safeJsonParse(o.items_json, []) }));
    const products = await parseProducts(rawProducts);

    const activeOrdersList = orders.filter((o) => o.status !== 'completed');
    const activeCustomOrdersList = customOrders.filter((c) => c.status !== 'completed');
    const archivedOrders =
      orders.filter((o) => o.status === 'completed').length +
      customOrders.filter((c) => c.status === 'completed').length;
    const totalOrders = activeOrdersList.length + activeCustomOrdersList.length;
    const pendingOrders =
      activeOrdersList.filter((o) => o.status === 'pending_payment').length +
      activeCustomOrdersList.filter((c) => c.status === 'pending_payment').length;
    const confirmedOrders =
      activeOrdersList.filter((o) => ['confirmed_deposit', 'shipped', 'out_for_delivery'].includes(o.status)).length +
      activeCustomOrdersList.filter((c) => ['confirmed_deposit', 'shipped', 'out_for_delivery'].includes(c.status)).length;
    const resetCutoff = settings.sales_reset_at ? new Date(settings.sales_reset_at).getTime() : 0;
    const isAfterReset = (o) => {
      if (!resetCutoff || Number.isNaN(resetCutoff)) return true;
      const t = new Date(o.created_at).getTime();
      return Number.isNaN(t) ? true : t >= resetCutoff;
    };

    const totalSalesYer = orders
      .filter((o) => o.status !== 'cancelled' && isAfterReset(o))
      .reduce((acc, o) => acc + (Number(o.total_yer) || 0), 0);
    const totalDepositReceivedYer = orders
      .filter((o) => ['confirmed_deposit', 'shipped', 'out_for_delivery', 'completed'].includes(o.status) && isAfterReset(o))
      .reduce((acc, o) => acc + (Number(o.deposit_yer) || 0), 0);

    res.json({
      stats: {
        totalOrders,
        archivedOrders,
        pendingOrders,
        confirmedOrders,
        totalSalesYer,
        totalDepositReceivedYer,
        activeAdmins: sessions.length,
      },
      currentSessionId: req.adminSession.session_id,
      currentAdminName: req.adminSession.admin_name,
      sessions,
      orders,
      customOrders,
      products,
      categories,
      slides,
      coupons,
      cities,
      banks,
      reviews,
      users,
      settings,
    });
  })
);

// --- Admin Brand, Slider & Store Settings ---
app.put(
  '/api/admin/settings',
  requireAdmin,
  ah(async (req, res) => {
    const allowedKeys = [
      'logo_url',
      'show_signature_bars',
      'announcement_enabled',
      'announcement_ar',
      'announcement_en',
      'sar_rate',
      'usd_rate',
      'whatsapp_number',
      'instagram_url',
      'public_domain',
      'google_client_id',
      'booking_terms_ar',
      'booking_terms_en',
      'import_policy_ar',
      'import_policy_en',
      'home_tabs_config',
      'home_auto_filter_enabled',
      'home_brand_eyebrow_ar',
      'home_brand_eyebrow_en',
      'home_brand_title_ar',
      'home_brand_title_en',
      'home_brand_desc_ar',
      'home_brand_desc_en',
      'home_brand_cta_ar',
      'home_brand_cta_en',
      'home_categories_eyebrow_ar',
      'home_categories_eyebrow_en',
      'home_categories_title_ar',
      'home_categories_title_en',
      'home_featured_eyebrow_ar',
      'home_featured_eyebrow_en',
      'home_featured_title_ar',
      'home_featured_title_en',
      'home_featured_cta_ar',
      'home_featured_cta_en',
    ];
    for (const key of allowedKeys) {
      if (req.body[key] !== undefined) {
        let val = String(req.body[key]).trim();
        if (key === 'instagram_url' && val && !val.startsWith('http')) {
          const handle = val.replace(/^@/, '');
          val = `https://instagram.com/${handle}`;
        }
        if (key === 'public_domain' && val) {
          val = val.replace(/\/+$/, '');
        }
        if (key === 'logo_url') {
          val = cleanUrl(val, true) || '/logo.webp';
        }
        await execute(
          'INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          [key, val]
        );
      }
    }
    if (req.body.new_admin_username && String(req.body.new_admin_username).trim().length >= 3) {
      await execute(
        'INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        ['admin_username', cleanText(req.body.new_admin_username, 60).toLowerCase()]
      );
    }
    if (req.body.new_admin_password && String(req.body.new_admin_password).length >= 6) {
      await execute(
        'INSERT INTO store_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        ['admin_password_hash', hashPassword(String(req.body.new_admin_password))]
      );
    }
    res.json({ settings: await getAdminSettings() });
  })
);

app.put(
  '/api/admin/slides/:id',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const image_url = cleanUrl(req.body.image_url, true) || '/images/hero-1.webp';
    const eyebrow_ar = cleanText(req.body.eyebrow_ar, 120);
    const eyebrow_en = cleanText(req.body.eyebrow_en, 120);
    const title_ar = cleanText(req.body.title_ar, 200);
    const title_en = cleanText(req.body.title_en, 200);
    const subtitle_ar = cleanText(req.body.subtitle_ar, 400);
    const subtitle_en = cleanText(req.body.subtitle_en, 400);
    const cta_label_ar = cleanText(req.body.cta_label_ar, 80);
    const cta_label_en = cleanText(req.body.cta_label_en, 80);
    const cta_link = cleanUrl(req.body.cta_link, true) || '/shop';

    await execute(
      `UPDATE hero_slides SET
        image_url = ?, eyebrow_ar = ?, eyebrow_en = ?, title_ar = ?, title_en = ?,
        subtitle_ar = ?, subtitle_en = ?, cta_label_ar = ?, cta_label_en = ?, cta_link = ?
      WHERE id = ?`,
      [
        image_url,
        eyebrow_ar,
        eyebrow_en,
        title_ar,
        title_en,
        subtitle_ar,
        subtitle_en,
        cta_label_ar,
        cta_label_en,
        cta_link,
        id,
      ]
    );
    const slides = await queryAll('SELECT * FROM hero_slides ORDER BY sort_order ASC, id ASC');
    res.json({ slides });
  })
);

// --- Admin Categories ---
app.post(
  '/api/admin/categories',
  requireAdmin,
  ah(async (req, res) => {
    const name_ar = cleanText(req.body.name_ar, 120);
    const name_en = cleanText(req.body.name_en, 120);
    const description_ar = cleanText(req.body.description_ar, 400);
    const description_en = cleanText(req.body.description_en, 400);
    const image_url = cleanUrl(req.body.image_url, true);
    const cleanSlug =
      (req.body.slug || name_en || `cat-${Date.now()}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `cat-${Date.now()}`;
    const maxSort = Number((await queryOne('SELECT COALESCE(MAX(sort_order), 0) as m FROM categories'))?.m || 0);
    const sortOrder = req.body.sort_order !== undefined && req.body.sort_order !== '' ? Number(req.body.sort_order) : maxSort + 1;
    await execute(
      'INSERT INTO categories (slug, name_ar, name_en, description_ar, description_en, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [cleanSlug, name_ar, name_en, description_ar, description_en, image_url, sortOrder]
    );
    res.json({ categories: await queryAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC') });
  })
);

app.put(
  '/api/admin/categories/:id',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await queryOne('SELECT * FROM categories WHERE id = ?', [id]);
    if (!existing) return res.status(404).json({ error: 'NOT_FOUND' });
    const image_url = req.body.image_url !== undefined ? cleanUrl(req.body.image_url, true) : existing.image_url || '';
    const sort_order = req.body.sort_order !== undefined ? Number(req.body.sort_order) : existing.sort_order;
    await execute(
      'UPDATE categories SET name_ar = ?, name_en = ?, description_ar = ?, description_en = ?, image_url = ?, sort_order = ? WHERE id = ?',
      [
        cleanText(req.body.name_ar, 120),
        cleanText(req.body.name_en, 120),
        cleanText(req.body.description_ar, 400),
        cleanText(req.body.description_en, 400),
        image_url,
        sort_order,
        id,
      ]
    );
    res.json({ categories: await queryAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC') });
  })
);

app.delete(
  '/api/admin/categories/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM categories WHERE id = ?', [Number(req.params.id)]);
    res.json({ categories: await queryAll('SELECT * FROM categories ORDER BY sort_order ASC, id ASC') });
  })
);

// --- Admin Products & Instant Stock ---
app.post(
  '/api/admin/products',
  requireAdmin,
  ah(async (req, res) => {
    const name_ar = cleanText(req.body.name_ar, 200);
    const name_en = cleanText(req.body.name_en, 200);
    const description_ar = cleanText(req.body.description_ar, 2000);
    const description_en = cleanText(req.body.description_en, 2000);
    const {
      category_id,
      price_yer,
      discount_price_yer,
      images,
      colors,
      sizes,
      measurements,
      is_package,
      package_pieces,
      stock_status,
      stock_count,
      featured,
      home_tabs,
    } = req.body;
    const baseSlug = (name_en || 'product')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${baseSlug || 'item'}-${Date.now().toString(36)}`;

    const normalizedColors = normalizeColorList(colors);
    const cleanedImages = cleanImageList(images);
    const normalizedHomeTabs = normalizeHomeTabs(home_tabs);
    const newId = await insertGetId(
      `INSERT INTO products (
        category_id, slug, name_ar, name_en, description_ar, description_en,
        price_yer, discount_price_yer, images_json, colors_json, sizes_json, measurements_json,
        is_package, package_pieces_json, stock_status, stock_count, featured, home_tabs_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(category_id) || null,
        slug,
        name_ar,
        name_en,
        description_ar,
        description_en,
        Number(price_yer) || 0,
        discount_price_yer ? Number(discount_price_yer) : null,
        JSON.stringify(cleanedImages),
        JSON.stringify(normalizedColors),
        JSON.stringify(Array.isArray(sizes) ? sizes : []),
        JSON.stringify(Array.isArray(measurements) ? measurements : []),
        is_package ? 1 : 0,
        JSON.stringify(package_pieces || []),
        stock_status || 'in_stock',
        Number(stock_count ?? 10),
        featured ? 1 : 0,
        JSON.stringify(normalizedHomeTabs),
      ]
    );
    await syncProductVariants(newId, normalizedColors);
    const product = await parseProduct(await queryOne('SELECT * FROM products WHERE id = ?', [newId]));
    res.json({ product });
  })
);

app.put(
  '/api/admin/products/:id',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const name_ar = cleanText(req.body.name_ar, 200);
    const name_en = cleanText(req.body.name_en, 200);
    const description_ar = cleanText(req.body.description_ar, 2000);
    const description_en = cleanText(req.body.description_en, 2000);
    const {
      category_id,
      price_yer,
      discount_price_yer,
      images,
      colors,
      sizes,
      measurements,
      is_package,
      package_pieces,
      stock_status,
      stock_count,
      featured,
      home_tabs,
    } = req.body;
    const normalizedColors = normalizeColorList(colors);
    const cleanedImages = cleanImageList(images);
    const normalizedHomeTabs = normalizeHomeTabs(home_tabs);

    await execute(
      `UPDATE products SET
        category_id = ?, name_ar = ?, name_en = ?, description_ar = ?, description_en = ?,
        price_yer = ?, discount_price_yer = ?, images_json = ?, colors_json = ?, sizes_json = ?, measurements_json = ?,
        is_package = ?, package_pieces_json = ?, stock_status = ?, stock_count = ?, featured = ?, home_tabs_json = ?
      WHERE id = ?`,
      [
        Number(category_id) || null,
        name_ar,
        name_en,
        description_ar,
        description_en,
        Number(price_yer) || 0,
        discount_price_yer ? Number(discount_price_yer) : null,
        JSON.stringify(cleanedImages),
        JSON.stringify(normalizedColors),
        JSON.stringify(Array.isArray(sizes) ? sizes : []),
        JSON.stringify(Array.isArray(measurements) ? measurements : []),
        is_package ? 1 : 0,
        JSON.stringify(package_pieces || []),
        stock_status || 'in_stock',
        Number(stock_count ?? 10),
        featured ? 1 : 0,
        JSON.stringify(normalizedHomeTabs),
        id,
      ]
    );
    await syncProductVariants(id, normalizedColors);
    const product = await parseProduct(await queryOne('SELECT * FROM products WHERE id = ?', [id]));
    res.json({ product });
  })
);

app.patch(
  '/api/admin/products/:id/stock',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const { stock_status, stock_count } = req.body;
    const count = stock_status === 'out_of_stock' ? 0 : Math.max(0, Number(stock_count ?? 3));
    await execute('UPDATE products SET stock_status = ?, stock_count = ? WHERE id = ?', [stock_status, count, id]);
    const product = await parseProduct(await queryOne('SELECT * FROM products WHERE id = ?', [id]));
    res.json({ product });
  })
);

app.delete(
  '/api/admin/products/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM products WHERE id = ?', [Number(req.params.id)]);
    res.json({ ok: true });
  })
);

// --- Admin Orders Status + Auto Real-Time Customer Notification ---
app.patch(
  '/api/admin/orders/:id/status',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body;
    if (!STATUS_LABELS[status]) return res.status(400).json({ error: 'INVALID_STATUS' });

    const order = await queryOne('SELECT * FROM orders WHERE id = ?', [id]);
    if (!order) return res.status(404).json({ error: 'NOT_FOUND' });

    const notifText = getStatusNotificationMessages(status, order.order_number, false);
    await pushNotification(order.user_id, {
      order_number: order.order_number,
      title_ar: `${STATUS_LABELS[status].ar} — ${order.order_number}`,
      title_en: `${STATUS_LABELS[status].en} — ${order.order_number}`,
      message_ar: notifText.ar,
      message_en: notifText.en,
    });

    if (status === 'cancelled') {
      await execute('DELETE FROM orders WHERE id = ?', [id]);
      return res.json({ deleted: true, id });
    }

    await execute('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    const updated = await queryOne('SELECT * FROM orders WHERE id = ?', [id]);
    res.json({ order: { ...updated, items: safeJsonParse(updated.items_json, []) } });
  })
);

app.patch(
  '/api/admin/custom-orders/:id/status',
  requireAdmin,
  ah(async (req, res) => {
    const id = Number(req.params.id);
    const { status, estimated_total_yer } = req.body;
    if (!STATUS_LABELS[status]) return res.status(400).json({ error: 'INVALID_STATUS' });

    const order = await queryOne('SELECT * FROM custom_orders WHERE id = ?', [id]);
    if (!order) return res.status(404).json({ error: 'NOT_FOUND' });

    const notifText = getStatusNotificationMessages(status, order.order_number, true);
    await pushNotification(order.user_id, {
      order_number: order.order_number,
      title_ar: `${STATUS_LABELS[status].ar} — ${order.order_number}`,
      title_en: `${STATUS_LABELS[status].en} — ${order.order_number}`,
      message_ar: notifText.ar,
      message_en: notifText.en,
    });

    if (status === 'cancelled') {
      await execute('DELETE FROM custom_orders WHERE id = ?', [id]);
      return res.json({ deleted: true, id });
    }

    await execute('UPDATE custom_orders SET status = ?, estimated_total_yer = ? WHERE id = ?', [
      status,
      estimated_total_yer !== undefined ? Number(estimated_total_yer) : order.estimated_total_yer,
      id,
    ]);

    res.json({ customOrder: await queryOne('SELECT * FROM custom_orders WHERE id = ?', [id]) });
  })
);

// --- Admin Coupons ---
app.post(
  '/api/admin/coupons',
  requireAdmin,
  ah(async (req, res) => {
    const cleanCode = cleanText(req.body.code, 40).toUpperCase();
    const { discount_type, discount_value, max_uses, expires_at } = req.body;
    if (!cleanCode || !discount_value) return res.status(400).json({ error: 'INVALID_COUPON' });
    await execute(
      'INSERT INTO coupons (code, discount_type, discount_value, max_uses, expires_at, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [cleanCode, discount_type === 'fixed' ? 'fixed' : 'percent', Number(discount_value), Number(max_uses) || 1, expires_at || null]
    );
    res.json({ coupons: await queryAll('SELECT * FROM coupons ORDER BY id DESC') });
  })
);

app.delete(
  '/api/admin/coupons/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM coupons WHERE id = ?', [Number(req.params.id)]);
    res.json({ coupons: await queryAll('SELECT * FROM coupons ORDER BY id DESC') });
  })
);

// --- Admin Delivery Cities ---
app.post(
  '/api/admin/cities',
  requireAdmin,
  ah(async (req, res) => {
    await execute('INSERT INTO delivery_cities (name_ar, name_en, fee_yer, is_active) VALUES (?, ?, ?, 1)', [
      cleanText(req.body.name_ar, 120),
      cleanText(req.body.name_en, 120),
      Number(req.body.fee_yer) || 0,
    ]);
    res.json({ cities: await queryAll('SELECT * FROM delivery_cities ORDER BY id ASC') });
  })
);

app.put(
  '/api/admin/cities/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('UPDATE delivery_cities SET name_ar = ?, name_en = ?, fee_yer = ? WHERE id = ?', [
      cleanText(req.body.name_ar, 120),
      cleanText(req.body.name_en, 120),
      Number(req.body.fee_yer) || 0,
      Number(req.params.id),
    ]);
    res.json({ cities: await queryAll('SELECT * FROM delivery_cities ORDER BY id ASC') });
  })
);

app.delete(
  '/api/admin/cities/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM delivery_cities WHERE id = ?', [Number(req.params.id)]);
    res.json({ cities: await queryAll('SELECT * FROM delivery_cities ORDER BY id ASC') });
  })
);

// --- Admin Bank Accounts ---
app.post(
  '/api/admin/banks',
  requireAdmin,
  ah(async (req, res) => {
    await execute(
      'INSERT INTO bank_accounts (bank_name_ar, bank_name_en, account_holder, account_number, notes_ar, notes_en) VALUES (?, ?, ?, ?, ?, ?)',
      [
        cleanText(req.body.bank_name_ar, 140),
        cleanText(req.body.bank_name_en, 140),
        cleanText(req.body.account_holder, 140),
        cleanText(req.body.account_number, 100),
        cleanText(req.body.notes_ar, 300),
        cleanText(req.body.notes_en, 300),
      ]
    );
    res.json({ banks: await queryAll('SELECT * FROM bank_accounts ORDER BY id ASC') });
  })
);

app.delete(
  '/api/admin/banks/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM bank_accounts WHERE id = ?', [Number(req.params.id)]);
    res.json({ banks: await queryAll('SELECT * FROM bank_accounts ORDER BY id ASC') });
  })
);

// --- Admin Reviews ---
app.delete(
  '/api/admin/reviews/:id',
  requireAdmin,
  ah(async (req, res) => {
    await execute('DELETE FROM reviews WHERE id = ?', [Number(req.params.id)]);
    const reviews = await queryAll(
      'SELECT r.*, p.name_ar as product_name_ar, p.name_en as product_name_en FROM reviews r LEFT JOIN products p ON r.product_id = p.id ORDER BY r.id DESC'
    );
    res.json({ ok: true, reviews });
  })
);

// JSON fallback for API errors (including Multer file size/upload errors)
app.use('/api', (err, _req, res, _next) => {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'FILE_TOO_LARGE' });
  }
  console.error(err);
  res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
});


function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function renderHtmlWithRouteSeo(req, rawHtml) {
  const siteUrl = await getEffectiveSiteUrl(req);
  const reqPath = req.path || '/';
  const canonicalUrl = `${siteUrl}${reqPath === '/' ? '/' : reqPath}`;

  let title = 'Sovereign Saddle | متجر أدوات ومستلزمات الفروسية والخيل في صنعاء واليمن';
  let description =
    'متجر Sovereign Saddle لأفخم أدوات الفروسية، سروج الخيل، الخوذ المعتمدة، ملابس الفرسان، واللجام في صنعاء. توصيل لجميع أحياء صنعاء ومحافظات اليمن.';
  let imageUrl = `${siteUrl}/images/hero-1.webp`;

  if (reqPath.startsWith('/shop')) {
    title = 'المتجر الكامل | Sovereign Saddle — مستلزمات الفروسية في صنعاء واليمن';
    description = 'تصفح جميع منتجات ومعدات الفروسية والخيل المتوفرة في Sovereign Saddle مع خيارات الحجز والدفع بعدة عملات.';
  } else if (reqPath.startsWith('/category/')) {
    const slug = decodeURIComponent(reqPath.replace('/category/', '').split('/')[0] || '');
    const cat = await queryOne('SELECT name_ar, name_en, description_ar, image_url FROM categories WHERE slug = ?', [slug]);
    if (cat) {
      title = `${cat.name_ar} | ${cat.name_en} — Sovereign Saddle`;
      description = cat.description_ar || description;
      if (cat.image_url && cat.image_url.startsWith('/')) {
        imageUrl = `${siteUrl}${cat.image_url}`;
      }
    }
  } else if (reqPath.startsWith('/product/')) {
    const slugOrId = decodeURIComponent(reqPath.replace('/product/', '').split('/')[0] || '');
    const prod = /^\d+$/.test(slugOrId)
      ? await queryOne('SELECT name_ar, name_en, description_ar, price_yer, images_json FROM products WHERE id = ?', [Number(slugOrId)])
      : await queryOne('SELECT name_ar, name_en, description_ar, price_yer, images_json FROM products WHERE slug = ?', [slugOrId]);
    if (prod) {
      title = `${prod.name_ar} (${Number(prod.price_yer || 0).toLocaleString('en-US')} ر.ي) | Sovereign Saddle`;
      description = prod.description_ar || description;
      const imgs = safeJsonParse(prod.images_json, []);
      if (imgs[0] && imgs[0].startsWith('/')) {
        imageUrl = `${siteUrl}${imgs[0]}`;
      }
    }
  } else if (reqPath.startsWith('/custom-order')) {
    title = 'الطلب الخاص والاستيراد العالمي | Sovereign Saddle';
    description = 'اطلب أي قطعة أو معدة فروسية من المتاجر العالمية مباشرة عبر خدمة الطلب الخاص من Sovereign Saddle.';
  } else if (reqPath.startsWith('/track')) {
    title = 'تتبع حالة الطلب | Sovereign Saddle';
    description = 'تابع حالة طلبك أو طلبك الخاص لحظياً برقم الطلب ورقم الجوال في Sovereign Saddle.';
  } else if (reqPath.startsWith('/policy')) {
    title = 'السياسات وشروط الحجز والاستيراد | Sovereign Saddle';
    description = 'اطلع على شروط الحجز، نظام العربون 50%، التوصيل، وسياسة الاستيراد لدى Sovereign Saddle.';
  }

  let out = rawHtml.replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
  out = out.replace(
    /<meta\s+name="description"[^>]*>/i,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`
  );
  if (/<link\s+rel="canonical"[^>]*>/i.test(out)) {
    out = out.replace(/<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`);
  } else {
    out = out.replace('</head>', `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />
  </head>`);
  }
  if (/<meta\s+property="og:image"[^>]*>/i.test(out)) {
    out = out.replace(/<meta\s+property="og:image"[^>]*>/i, `<meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />`);
  } else {
    out = out.replace('</head>', `  <meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />
  </head>`);
  }
  return out;
}

// Serve built Vite SPA in standalone Node mode (Vercel uses dist/ + vercel.json)
if (!process.env.VERCEL && fs.existsSync(DIST_DIR)) {
  app.use(
    express.static(DIST_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        }
      },
    })
  );
  app.get('*', async (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      try {
        const rawHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
        const rendered = await renderHtmlWithRouteSeo(req, rawHtml);
        res.type('html').send(rendered);
      } catch {
        res.sendFile(path.join(DIST_DIR, 'index.html'));
      }
    }
  });
}

if (!process.env.VERCEL) {
  process.on('uncaughtException', (err) => {
    console.error('Uncaught exception:', err);
  });
  process.on('unhandledRejection', (err) => {
    console.error('Unhandled rejection:', err);
  });

  ensureDbReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Sovereign Saddle API running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize database:', err);
      process.exit(1);
    });
}

export default app;
