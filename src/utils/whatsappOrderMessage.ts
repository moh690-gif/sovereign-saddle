import { LocationData } from '../components/LocationPicker';

export interface OrderWhatsAppPayload {
  orderCode: string;
  orderType: 'standard' | 'custom';
  customerName: string;
  customerPhone: string;
  city: string;
  gpsLocation?: LocationData | null;
  itemsSummary?: string;
  totalFormatted?: string;
  depositFormatted?: string;
  customDescription?: string;
  storeWhatsAppPhone?: string; // e.g. "96777XXXXXXX"
}

/**
 * Builds a clean, structured WhatsApp message that includes:
 * - Order / Tracking Code (#IO11 / #CO12...)
 * - Customer Name & Phone
 * - Governorate + Direct Google Maps GPS Link (https://www.google.com/maps?q=lat,lng)
 * - Order Items / Custom Request Details + Deposit
 */
export function buildOrderWhatsAppMessage(payload: OrderWhatsAppPayload): string {
  const {
    orderCode,
    orderType,
    customerName,
    customerPhone,
    city,
    gpsLocation,
    itemsSummary,
    totalFormatted,
    depositFormatted,
    customDescription,
  } = payload;

  const mapLink =
    gpsLocation?.mapUrl ||
    (gpsLocation?.lat && gpsLocation?.lng
      ? `https://www.google.com/maps?q=${gpsLocation.lat},${gpsLocation.lng}`
      : '');

  const lines: string[] = [
    orderType === 'custom'
      ? `🐎 *طلب خاص جديد — Sovereign Saddle*`
      : `🐎 *طلب جديد — Sovereign Saddle*`,
    `━━━━━━━━━━━━━━━━━━`,
    `🔢 *كود الطلب:* ${orderCode}`,
    `👤 *الاسم:* ${customerName}`,
    `📱 *الهاتف:* ${customerPhone}`,
    `🏙️ *المحافظة:* ${city}`,
  ];

  if (mapLink) {
    lines.push(`📍 *رابط الموقع الجغرافي (GPS):*`);
    lines.push(mapLink);
  }
  if (gpsLocation?.label) {
    lines.push(`🧭 *معلم قريب:* ${gpsLocation.label}`);
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);

  if (orderType === 'standard') {
    if (itemsSummary) {
      lines.push(`🛒 *المنتجات:*`);
      lines.push(itemsSummary);
    }
    if (totalFormatted) {
      lines.push(`💰 *الإجمالي:* ${totalFormatted}`);
    }
    if (depositFormatted) {
      lines.push(`💳 *العربون المطلوب (50%):* ${depositFormatted}`);
    }
  } else {
    if (customDescription) {
      lines.push(`📝 *تفاصيل الطلب الخاص:*`);
      lines.push(customDescription);
    }
  }

  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`يرجى تأكيد الطلب وإرسال بيانات تحويل العربون.`);

  return lines.join('\n');
}

/**
 * Opens WhatsApp (App / Web) directly with the pre-filled order message & GPS link
 * right after the order is created and the order code is issued.
 */
export function openWhatsAppWithOrder(payload: OrderWhatsAppPayload): string {
  const cleanPhone = (payload.storeWhatsAppPhone || '967770000000').replace(/[^0-9]/g, '');
  const message = buildOrderWhatsAppMessage(payload);
  const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
  return waUrl;
}
