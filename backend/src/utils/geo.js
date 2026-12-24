export const MAX_DONATION_RADIUS_KM = 50;

export function parseCoordinate(value, min, max) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    return Number.NaN;
  }
  return Math.round(num * 1_000_000) / 1_000_000;
}

export function parseLatLngPair(latValue, lngValue) {
  const lat = parseCoordinate(latValue, -90, 90);
  const lng = parseCoordinate(lngValue, -180, 180);
  if (lat === null && lng === null) {
    return { provided: false, valid: false, lat: null, lng: null };
  }
  if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) {
    return { provided: true, valid: false, lat: null, lng: null };
  }
  return { provided: true, valid: true, lat, lng };
}

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
