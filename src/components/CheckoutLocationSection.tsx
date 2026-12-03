import React from 'react';
import LocationPicker, { LocationData } from './LocationPicker';

interface CheckoutLocationSectionProps {
  city: string;
  onCityChange: (city: string) => void;
  location: LocationData | null;
  onLocationChange: (loc: LocationData | null) => void;
  lang?: 'ar' | 'en';
}

export const CheckoutLocationSection: React.FC<CheckoutLocationSectionProps> = ({
  city,
  onCityChange,
  location,
  onLocationChange,
  lang = 'ar',
}) => {
  const isAr = lang === 'ar';

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
          {isAr ? 'المحافظة' : 'Governorate'} <span className="text-red-500">*</span>
        </label>
        <select
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          required
          className="w-full rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
        >
          <option value="صنعاء">صنعاء</option>
          <option value="عدن">عدن</option>
          <option value="تعز">تعز</option>
          <option value="إب">إب</option>
          <option value="الحديدة">الحديدة</option>
          <option value="حضرموت">حضرموت</option>
          <option value="ذمار">ذمار</option>
          <option value="مأرب">مأرب</option>
          <option value="أخرى">محافظة أخرى</option>
        </select>
      </div>

      <LocationPicker
        value={location}
        onChange={onLocationChange}
        lang={lang}
        required={true}
      />
    </div>
  );
};

export default CheckoutLocationSection;
