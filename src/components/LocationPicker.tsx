import React, { useState } from 'react';
import { MapPin, Navigation, ExternalLink, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

export interface LocationData {
  lat: number;
  lng: number;
  mapUrl: string;
  label?: string;
}

interface LocationPickerProps {
  value: LocationData | null;
  onChange: (loc: LocationData | null) => void;
  lang?: 'ar' | 'en';
  required?: boolean;
}

export const LocationPicker: React.FC<LocationPickerProps> = ({
  value,
  onChange,
  lang = 'ar',
  required = true,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(value?.label || '');

  const isAr = lang === 'ar';

  const handleDetectLocation = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(
        isAr
          ? 'متصفحك لا يدعم تحديد الموقع الجغرافي. يرجى تفعيل الموقع أو استخدام متصفح حديث.'
          : 'Your browser does not support geolocation.'
      );
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
        onChange({
          lat,
          lng,
          mapUrl,
          label: note.trim() || undefined,
        });
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError(
            isAr
              ? 'تم رفض إذن الوصول للموقع. يرجى تفعيل الموقع (GPS) والسماح للمتصفح بالوصول ثم المحاولة مجدداً.'
              : 'Location permission denied. Please enable GPS and allow browser location access.'
          );
        } else {
          setError(
            isAr
              ? 'تعذر تحديد الموقع بدقة حالياً. تأكد من تشغيل GPS في جهازك وحاول مرة أخرى.'
              : 'Unable to determine your location. Ensure GPS is enabled and try again.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  const handleNoteChange = (val: string) => {
    setNote(val);
    if (value) {
      onChange({ ...value, label: val.trim() || undefined });
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-900/50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm font-semibold text-stone-800 dark:text-stone-100">
          <MapPin className="h-4 w-4 text-amber-700 dark:text-amber-500" />
          <span>
            {isAr ? 'موقع التوصيل الجغرافي (GPS)' : 'Delivery GPS Location'}
            {required && <span className="text-red-500 mr-1">*</span>}
          </span>
        </label>

        <button
          type="button"
          onClick={handleDetectLocation}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-stone-900 dark:bg-amber-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800 dark:hover:bg-amber-600 disabled:opacity-60 transition cursor-pointer"
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Navigation className="h-3.5 w-3.5" />
          )}
          <span>
            {loading
              ? isAr
                ? 'جاري تحديد موقعك...'
                : 'Detecting location...'
              : value
              ? isAr
                ? 'تحديث الموقع الحالي'
                : 'Update Current Location'
              : isAr
              ? 'تفعيل وتحديد موقعي الآن'
              : 'Enable & Detect My Location'}
          </span>
        </button>
      </div>

      {value ? (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {isAr ? 'تم تحديد الموقع — سيُرسل رابط الخريطة مع كود الطلب عبر واتساب' : 'GPS Captured — Map link will be sent via WhatsApp'}
            </span>
            <a
              href={value.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-400 hover:underline"
            >
              <span>{isAr ? 'معاينة على الخريطة' : 'Open in Maps'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="font-mono text-[11px] text-stone-600 dark:text-stone-400" dir="ltr">
            {value.lat}, {value.lng}
          </div>
        </div>
      ) : (
        <p className="text-xs text-stone-500 dark:text-stone-400">
          {isAr
            ? 'اضغط على زر "تفعيل وتحديد موقعي الآن" لإرسال رابط موقعك الجغرافي تلقائياً في رسالة الواتساب مع كود الطلب.'
            : 'Click "Enable & Detect My Location" to attach your Google Maps link automatically in WhatsApp.'}
        </p>
      )}

      <div>
        <input
          type="text"
          value={note}
          onChange={(e) => handleNoteChange(e.target.value)}
          placeholder={
            isAr
              ? 'معلم قريب أو ملاحظة إضافية للمندوب (اختياري — مثال: جوار جامع أو بقالة...)'
              : 'Nearby landmark or courier note (optional)'
          }
          className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-2.5 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

export default LocationPicker;
