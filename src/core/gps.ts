export interface GeoCoordinates {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  capturedAt?: string;
  source?: 'browser_gps' | 'site_geocoded' | 'manual';
  label?: string;
}

export interface CapturedGpsCoordinates extends GeoCoordinates {
  capturedAt: string;
  source: 'browser_gps' | 'site_geocoded' | 'manual';
}

export const CITY_COORDINATES: Record<string, { lat: number; lng: number; label: string }> = {
  dakar: { lat: 14.7167, lng: -17.4677, label: 'Dakar · Zone Industrielle Bel-Air' },
  kirene: { lat: 14.6754, lng: -17.0531, label: 'Kirene · Axe Mbour' },
  diamniadio: { lat: 14.7219, lng: -17.1856, label: 'Diamniadio · Pôle Industriel' },
  'richard-toll': { lat: 16.4625, lng: -15.7008, label: 'Richard-Toll · Domaine CSS' },
  thies: { lat: 14.791, lng: -16.9359, label: 'Thiès · Base Régionale' },
  thiès: { lat: 14.791, lng: -16.9359, label: 'Thiès · Base Régionale' },
  mbour: { lat: 14.4167, lng: -16.9667, label: 'Mbour · Zone Côtière' },
  rufisque: { lat: 14.7158, lng: -17.2711, label: 'Rufisque · Est Dakar' },
  abidjan: { lat: 5.3097, lng: -4.0127, label: 'Abidjan · Zone Portuaire & Vridi' },
  yopougon: { lat: 5.3453, lng: -4.085, label: 'Abidjan · Zone Industrielle Yopougon' },
  conakry: { lat: 9.6412, lng: -13.5784, label: 'Conakry · Kaloum / Port' },
  bamako: { lat: 12.6392, lng: -8.0029, label: 'Bamako · ZI Sotuba' },
  douala: { lat: 4.0511, lng: 9.7679, label: 'Douala · Bassa / Port' },
  cotonou: { lat: 6.3703, lng: 2.3912, label: 'Cotonou · Zone Portuaire' },
  ouagadougou: { lat: 12.3714, lng: -1.5197, label: 'Ouagadougou · Kossodo' },
  libreville: { lat: 0.4162, lng: 9.4673, label: 'Libreville · Owendo' },
};

export function resolveSiteCoordinates(
  city: string,
  jitterSeed = 0,
): GeoCoordinates {
  const key = city.trim().toLowerCase();
  const matched =
    CITY_COORDINATES[key] ??
    Object.entries(CITY_COORDINATES).find(([k]) => key.includes(k))?.[1] ??
    CITY_COORDINATES.dakar;

  const offsetLat = ((jitterSeed % 7) - 3) * 0.008;
  const offsetLng = ((jitterSeed % 5) - 2) * 0.009;

  return {
    lat: Number((matched.lat + offsetLat).toFixed(5)),
    lng: Number((matched.lng + offsetLng).toFixed(5)),
    source: 'site_geocoded',
    label: matched.label,
  };
}

export function calculateDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Number((R * c).toFixed(1));
}

export function estimateTravelMinutes(distanceKm: number): number {
  if (distanceKm <= 0.5) return 5;
  // Average urban/industrial corridor speed ~34 km/h + 6 min gate check
  return Math.max(8, Math.round((distanceKm / 34) * 60 + 6));
}

export function formatCoords(coords?: { lat: number; lng: number } | null): string {
  if (!coords) return '—';
  const latDir = coords.lat >= 0 ? 'N' : 'S';
  const lngDir = coords.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(coords.lat).toFixed(4)}° ${latDir}, ${Math.abs(coords.lng).toFixed(4)}° ${lngDir}`;
}

export function captureCurrentGpsPosition(
  fallbackCity: string,
): Promise<CapturedGpsCoordinates> {
  const nowStr = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    const fallback = resolveSiteCoordinates(fallbackCity);
    return Promise.resolve({
      ...fallback,
      accuracyMeters: 25,
      capturedAt: nowStr,
      source: 'site_geocoded',
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    const finishFallback = () => {
      if (settled) return;
      settled = true;
      const fallback = resolveSiteCoordinates(fallbackCity);
      resolve({
        ...fallback,
        accuracyMeters: 25,
        capturedAt: nowStr,
        source: 'site_geocoded',
      });
    };

    const timer = setTimeout(finishFallback, 3500);

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve({
            lat: Number(pos.coords.latitude.toFixed(5)),
            lng: Number(pos.coords.longitude.toFixed(5)),
            accuracyMeters: Math.round(pos.coords.accuracy || 12),
            capturedAt: nowStr,
            source: 'browser_gps',
            label: fallbackCity,
          });
        },
        () => {
          clearTimeout(timer);
          finishFallback();
        },
        { enableHighAccuracy: true, timeout: 3000, maximumAge: 30000 },
      );
    } catch {
      clearTimeout(timer);
      finishFallback();
    }
  });
}

export function buildGoogleMapsDirectionsUrl(
  destination: { lat: number; lng: number } | string,
  origin?: { lat: number; lng: number } | null,
): string {
  const destParam =
    typeof destination === 'string'
      ? encodeURIComponent(destination)
      : `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`;
  const originParam = origin
    ? `&origin=${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}`
    : '';
  return `https://www.google.com/maps/dir/?api=1&destination=${destParam}${originParam}&travelmode=driving`;
}

export function simulateFleetStep(
  current: { lat: number; lng: number },
  target?: { lat: number; lng: number },
  stepSeed = 0,
): { lat: number; lng: number; updatedAt: string } {
  const nowStr = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (target) {
    const nextLat = current.lat + (target.lat - current.lat) * 0.25;
    const nextLng = current.lng + (target.lng - current.lng) * 0.25;
    return {
      lat: Number(nextLat.toFixed(5)),
      lng: Number(nextLng.toFixed(5)),
      updatedAt: nowStr,
    };
  }
  const deltaLat = (((stepSeed % 3) - 1) * 0.0022) || 0.0014;
  const deltaLng = (((stepSeed % 2) === 0 ? 1 : -1) * 0.0019);
  return {
    lat: Number((current.lat + deltaLat).toFixed(5)),
    lng: Number((current.lng + deltaLng).toFixed(5)),
    updatedAt: nowStr,
  };
}
