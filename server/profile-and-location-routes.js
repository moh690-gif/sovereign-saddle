export function registerProfileAndLocationRoutes(app, { execute, queryOne, requireAuth }) {
  app.put('/api/user/profile', requireAuth, async (req, res) => {
    try {
      const userId = req.user.id;
      const {
        name,
        phone,
        email,
        city,
        rider_level,
        helmet_size,
        boot_size,
        gps_location,
      } = req.body || {};

      if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'NAME_REQUIRED' });
      }
      if (!phone || !String(phone).trim()) {
        return res.status(400).json({ error: 'PHONE_REQUIRED' });
      }

      const gpsJson = gps_location ? JSON.stringify(gps_location) : null;

      await execute(
        `UPDATE users
         SET name = ?,
             phone = ?,
             email = ?,
             city = ?,
             rider_level = ?,
             helmet_size = ?,
             boot_size = ?,
             gps_location_json = ?
         WHERE id = ?`,
        [
          String(name).trim(),
          String(phone).trim(),
          email ? String(email).trim() : '',
          city ? String(city).trim() : 'صنعاء',
          rider_level ? String(rider_level).trim() : '',
          helmet_size ? String(helmet_size).trim() : '',
          boot_size ? String(boot_size).trim() : '',
          gpsJson,
          userId,
        ]
      );

      const updated = await queryOne('SELECT * FROM users WHERE id = ?', [userId]);
      res.json({
        user: {
          ...updated,
          gps_location: updated?.gps_location_json ? JSON.parse(updated.gps_location_json) : null,
        },
      });
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ error: 'PROFILE_UPDATE_FAILED' });
    }
  });
}

export function formatGpsAddress(gpsLocation, fallbackCity = '') {
  if (!gpsLocation || typeof gpsLocation !== 'object') {
    return fallbackCity;
  }
  const { lat, lng, mapUrl, label } = gpsLocation;
  const url = mapUrl || (lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : '');
  const parts = [
    fallbackCity,
    label ? `(${label})` : '',
    url ? `GPS: ${url}` : '',
  ].filter(Boolean);
  return parts.join(' — ');
}
```[cite: 13]

* **إذا لم يكن لديك مجلد `server` في مستودعك:** تجاوز هذا الملف تماماً وارفع الملفات الستة الجاهزة في أماكنها داخل `src/` على GitHub، ثم حدّث `App.tsx` لربط `/profile` ومكونات الطلب والواتساب[cite: 12, 14, 17, 18].

هل مستودعك على GitHub فيه مجلد `server` أم أنه ملفات الواجهة فقط؟
