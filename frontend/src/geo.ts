export const DONATION_RADIUS_KM = 50;

const KNOWN_PLACE_COORDS: Array<{ keywords: string[]; latitude: number; longitude: number; label: string }> = [
  { keywords: ['jaipur', '3020'], latitude: 26.9124, longitude: 75.7873, label: 'Jaipur, Rajasthan' },
  { keywords: ['udaipur', '3130'], latitude: 24.5854, longitude: 73.7125, label: 'Udaipur, Rajasthan' },
  { keywords: ['jodhpur', '3420'], latitude: 26.2389, longitude: 73.0243, label: 'Jodhpur, Rajasthan' },
  { keywords: ['kota', '3240'], latitude: 25.2138, longitude: 75.8648, label: 'Kota, Rajasthan' },
  { keywords: ['ajmer', '3050'], latitude: 26.4499, longitude: 74.6399, label: 'Ajmer, Rajasthan' },
  { keywords: ['bikaner', '3340'], latitude: 28.0229, longitude: 73.3119, label: 'Bikaner, Rajasthan' },
  { keywords: ['new delhi', 'delhi', '1100'], latitude: 28.6139, longitude: 77.2090, label: 'New Delhi, Delhi' },
  { keywords: ['gurugram', 'gurgaon', '1220'], latitude: 28.4595, longitude: 77.0266, label: 'Gurugram, Haryana' },
  { keywords: ['noida', '2013'], latitude: 28.5355, longitude: 77.3910, label: 'Noida, Uttar Pradesh' },
  { keywords: ['mumbai', '4000'], latitude: 19.0760, longitude: 72.8777, label: 'Mumbai, Maharashtra' },
  { keywords: ['pune', '4110'], latitude: 18.5204, longitude: 73.8567, label: 'Pune, Maharashtra' },
  { keywords: ['bengaluru', 'bangalore', '5600'], latitude: 12.9716, longitude: 77.5946, label: 'Bengaluru, Karnataka' },
  { keywords: ['hyderabad', '5000'], latitude: 17.3850, longitude: 78.4867, label: 'Hyderabad, Telangana' },
  { keywords: ['chennai', '6000'], latitude: 13.0827, longitude: 80.2707, label: 'Chennai, Tamil Nadu' },
  { keywords: ['kolkata', '7000'], latitude: 22.5726, longitude: 88.3639, label: 'Kolkata, West Bengal' },
  { keywords: ['ahmedabad', '3800'], latitude: 23.0225, longitude: 72.5714, label: 'Ahmedabad, Gujarat' },
  { keywords: ['surat', '3950'], latitude: 21.1702, longitude: 72.8311, label: 'Surat, Gujarat' },
  { keywords: ['vadodara', '3900'], latitude: 22.3072, longitude: 73.1812, label: 'Vadodara, Gujarat' },
  { keywords: ['lucknow', '2260'], latitude: 26.8467, longitude: 80.9462, label: 'Lucknow, Uttar Pradesh' },
  { keywords: ['patna', '8000'], latitude: 25.5941, longitude: 85.1376, label: 'Patna, Bihar' },
  { keywords: ['bhopal', '4620'], latitude: 23.2599, longitude: 77.4126, label: 'Bhopal, Madhya Pradesh' },
  { keywords: ['indore', '4520'], latitude: 22.7196, longitude: 75.8577, label: 'Indore, Madhya Pradesh' },
  { keywords: ['chandigarh', '1600'], latitude: 30.7333, longitude: 76.7794, label: 'Chandigarh' },
  { keywords: ['guwahati', '7810'], latitude: 26.1445, longitude: 91.7362, label: 'Guwahati, Assam' },
  { keywords: ['bhubaneswar', '7510'], latitude: 20.2961, longitude: 85.8245, label: 'Bhubaneswar, Odisha' },
  { keywords: ['dehradun', '2480'], latitude: 30.3165, longitude: 78.0322, label: 'Dehradun, Uttarakhand' },
];

export function parseLatLng(latValue: unknown, lngValue: unknown): { lat: number; lng: number } | null {
  if (latValue === undefined || latValue === null || String(latValue).trim() === '') return null;
  if (lngValue === undefined || lngValue === null || String(lngValue).trim() === '') return null;
  const lat = Number(latValue);
  const lng = Number(lngValue);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return {
    lat: Math.round(lat * 1_000_000) / 1_000_000,
    lng: Math.round(lng * 1_000_000) / 1_000_000,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function detectBrowserGps(): Promise<{
  latitude: number;
  longitude: number;
  city?: string;
  state?: string;
  pincode?: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Browser geolocation is unavailable. Use Find by City/Pincode or enter coordinates.');
  }
  const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission denied. Enable browser location or look up by City/Pincode.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('GPS request timed out. Try looking up your City/Pincode instead.'));
        } else {
          reject(new Error('Could not detect GPS coordinates. Try looking up your City/Pincode.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
  const latitude = Math.round(coords.latitude * 1_000_000) / 1_000_000;
  const longitude = Math.round(coords.longitude * 1_000_000) / 1_000_000;

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
      { headers: { Accept: 'application/json' } },
    );
    if (resp.ok) {
      const data = await resp.json();
      const addr = data?.address || {};
      return {
        latitude,
        longitude,
        city: addr.city || addr.town || addr.village || addr.county || '',
        state: addr.state || '',
        pincode: addr.postcode || '',
      };
    }
  } catch {
    // Offline or Nominatim blocked; return coordinates cleanly
  }
  return { latitude, longitude };
}

export async function lookupPlaceCoordinates(
  query: string,
): Promise<{ latitude: number; longitude: number; label: string } | null> {
  const clean = query.trim();
  if (!clean) return null;

  try {
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(clean)}`,
      { headers: { Accept: 'application/json' } },
    );
    if (resp.ok) {
      const rows = await resp.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const parsed = parseLatLng(rows[0].lat, rows[0].lon);
        if (parsed) {
          return {
            latitude: parsed.lat,
            longitude: parsed.lng,
            label: String(rows[0].display_name || clean).split(',').slice(0, 2).join(', '),
          };
        }
      }
    }
  } catch {
    // Fall back to offline built-in directory
  }

  const lower = clean.toLowerCase();
  const match = KNOWN_PLACE_COORDS.find((p) => p.keywords.some((kw) => lower.includes(kw)));
  if (match) {
    return { latitude: match.latitude, longitude: match.longitude, label: match.label };
  }
  return null;
}

export function watchBrowserGps(
  onUpdate: (coords: { latitude: number; longitude: number; accuracyMeters: number }) => void,
  onError?: (message: string) => void,
): () => void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError?.('Live GPS tracking is unsupported in this browser.');
    return () => {};
  }
  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onUpdate({
        latitude: Math.round(pos.coords.latitude * 1_000_000) / 1_000_000,
        longitude: Math.round(pos.coords.longitude * 1_000_000) / 1_000_000,
        accuracyMeters: Math.round(pos.coords.accuracy || 0),
      });
    },
    (err) => {
      onError?.(
        err.code === err.PERMISSION_DENIED
          ? 'Location permission denied for Live GPS tracking.'
          : 'Waiting for live GPS signal...',
      );
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
  );
  return () => navigator.geolocation.clearWatch(watchId);
}
