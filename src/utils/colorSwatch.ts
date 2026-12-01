import type { CSSProperties } from 'react';
import type { Lang, ProductColor } from '../types';

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function getSwatchStyle(
  color: Pick<ProductColor, 'hex' | 'has_color' | 'is_metallic' | 'shimmer_hex'>
): CSSProperties {
  const hasColor = color.has_color !== false;
  const isMetallic = Boolean(color.is_metallic);
  const baseHex = color.hex || '#181818';
  const shimmerHex = color.shimmer_hex || '#D4AF37';

  // Case 1: Color only (Matte / Normal)
  if (hasColor && !isMetallic) {
    return { backgroundColor: baseHex };
  }

  // Case 2: Shimmer only WITHOUT base color (translucent crystal/pearl base + shimmer sparkle)
  if (!hasColor && isMetallic) {
    const shimmerBright = adjustHex(shimmerHex, 70);
    return {
      background: `
        radial-gradient(circle at 28% 28%, rgba(255,255,255,0.95) 0%, transparent 32%),
        radial-gradient(circle at 72% 68%, ${shimmerBright} 0%, transparent 38%),
        linear-gradient(135deg, #FAF8F5 0%, ${shimmerBright} 45%, #EFECE6 62%, ${shimmerHex} 88%, #FAF8F5 100%)
      `,
      boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.85), inset 0 -1px 2px rgba(0,0,0,0.2)',
    };
  }

  // Case 3: Base Color + Shimmer / Metallic Gloss
  const shimmerHighlight = adjustHex(shimmerHex, 65);
  const baseDeep = adjustHex(baseHex, -28);
  return {
    background: `
      radial-gradient(circle at 28% 26%, rgba(255,255,255,0.65) 0%, transparent 26%),
      radial-gradient(circle at 70% 70%, ${shimmerHighlight} 0%, transparent 34%),
      linear-gradient(135deg, ${baseHex} 0%, ${baseDeep} 38%, ${shimmerHex} 54%, ${baseHex} 72%, ${shimmerHighlight} 92%)
    `,
    boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.55), inset 0 -1px 2px rgba(0,0,0,0.4)',
  };
}

export function formatColorLabel(color: ProductColor | null | undefined, lang: Lang): string {
  if (!color) return '';
  const base = (lang === 'ar' ? color.name_ar : color.name_en) || '';
  if (!color.is_metallic) return base;
  if (color.has_color === false) {
    const lower = base.toLowerCase();
    if (lower.includes('بدون لون') || lower.includes('shimmer only')) return base;
    return lang === 'ar' ? `${base || 'لمعة'} (بدون لون)` : `${base || 'Shimmer'} (No Base Color)`;
  }
  const lower = base.toLowerCase();
  if (lower.includes('ميتاليك') || lower.includes('لامع') || lower.includes('لمعة') || lower.includes('metallic') || lower.includes('shimmer')) {
    return base;
  }
  return lang === 'ar' ? `${base} + لمعة` : `${base} + Shimmer`;
}

export interface PresetColor {
  name_ar: string;
  name_en: string;
  hex: string;
  has_color: boolean;
  is_metallic: boolean;
  shimmer_hex?: string;
}

export const PRESET_COLORS: PresetColor[] = [
  { name_ar: 'أسود مطفي', name_en: 'Obsidian Matte', hex: '#181818', has_color: true, is_metallic: false },
  { name_ar: 'بني إسبرسو', name_en: 'Espresso', hex: '#4A2C1D', has_color: true, is_metallic: false },
  { name_ar: 'بني سرجي', name_en: 'Saddle Cognac', hex: '#7C4728', has_color: true, is_metallic: false },
  { name_ar: 'كحلي داكن', name_en: 'Midnight Navy', hex: '#1B2432', has_color: true, is_metallic: false },
  { name_ar: 'عنابي داكن', name_en: 'Burgundy', hex: '#8B1E24', has_color: true, is_metallic: false },
  { name_ar: 'وردي ناعم', name_en: 'Blush Pink', hex: '#E3A7B2', has_color: true, is_metallic: false },
  { name_ar: 'عاجي دافئ', name_en: 'Warm Ivory', hex: '#EAE5DA', has_color: true, is_metallic: false },
  { name_ar: 'أسود بلمعة ذهبية', name_en: 'Black Gold Shimmer', hex: '#181818', has_color: true, is_metallic: true, shimmer_hex: '#D4AF37' },
  { name_ar: 'أسود بلمعة فضية', name_en: 'Black Silver Shimmer', hex: '#181818', has_color: true, is_metallic: true, shimmer_hex: '#D5DCE0' },
  { name_ar: 'ذهبي لامع', name_en: 'Metallic Gold', hex: '#D4AF37', has_color: true, is_metallic: true, shimmer_hex: '#FFF3B0' },
  { name_ar: 'فضي ميتاليك', name_en: 'Metallic Silver', hex: '#BFC4CA', has_color: true, is_metallic: true, shimmer_hex: '#FFFFFF' },
  { name_ar: 'لمعة ذهبية شفافة', name_en: 'Clear Gold Shimmer', hex: '#F6F4EF', has_color: false, is_metallic: true, shimmer_hex: '#D4AF37' },
];

export const SHIMMER_PRESETS = [
  { name_ar: 'لمعة ذهبية', name_en: 'Gold Shimmer', hex: '#D4AF37' },
  { name_ar: 'لمعة فضية', name_en: 'Silver Shimmer', hex: '#D5DCE0' },
  { name_ar: 'لمعة روز جولد', name_en: 'Rose Gold Shimmer', hex: '#D48C94' },
  { name_ar: 'لمعة برونزية', name_en: 'Bronze Shimmer', hex: '#CD7F32' },
  { name_ar: 'لمعة لؤلؤية', name_en: 'Pearl Shimmer', hex: '#FFFFFF' },
];
