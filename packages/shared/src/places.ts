import { ZONE_LABELS } from './commerce';
import { ZONES, type Zone } from './index';

/**
 * Lieu de livraison : quartier choisi et, si le client l'a partagée, sa position exacte.
 * lat/lng des quartiers : repères relevés en janvier 2027 sur OpenStreetMap (© contributeurs OpenStreetMap, ODbL) et GeoNames (CC BY), pour proposer le quartier le plus proche. Le client peut toujours corriger.
 */
export type Quarter = { id: string; zone: Zone; fr: string; ar: string; lat: number; lng: number };
export type GeoPoint = { lat: number; lng: number; accuracy: number };
export type Place = { zone: Zone; quarter: string; point?: GeoPoint };
export type DeliveryAddress = { line: string; zone: Zone; quarter?: string; location?: GeoPoint };

const q = (zone: Zone, slug: string, fr: string, ar: string, lat: number, lng: number): Quarter => ({ id: `${zone}_${slug}`, zone, fr, ar, lat, lng });
export const QUARTERS: Quarter[] = [
  q('TEMARA', 'CENTRE', 'Centre-ville', 'وسط المدينة', 33.9287, -6.9066),
  q('TEMARA', 'MASSIRA', 'Massira', 'المسيرة', 33.9266, -6.8999),
  q('TEMARA', 'WIFAQ', 'Wifaq', 'الوفاق', 33.9251, -6.933),
  q('TEMARA', 'MAGHREB_ARABI', 'Maghreb Arabi', 'المغرب العربي', 33.9264, -6.8912),
  q('TEMARA', 'GUICH_OUDAYA', 'Guich Oudaya', 'كيش الأوداية', 33.9394, -6.8863),
  q('TEMARA', 'HARHOURA', 'Harhoura', 'الهرهورة', 33.9302, -6.9471),
  q('RABAT', 'AGDAL', 'Agdal', 'أكدال', 33.9983, -6.8543),
  q('RABAT', 'AKKARI', 'Akkari', 'العكاري', 34.0092, -6.859),
  q('RABAT', 'AVIATION', 'Aviation', 'حي الطيران', 33.9918, -6.8228),
  q('RABAT', 'CENTRE', 'Centre-ville', 'وسط المدينة', 34.0201, -6.8371),
  q('RABAT', 'HASSAN', 'Hassan', 'حسان', 34.0182, -6.8308),
  q('RABAT', 'HAY_EL_FATH', 'Hay El Fath', 'حي الفتح', 33.9694, -6.8992),
  q('RABAT', 'HAY_NAHDA', 'Hay Nahda', 'حي النهضة', 33.9786, -6.8164),
  q('RABAT', 'HAY_RIAD', 'Hay Riad', 'حي الرياض', 33.9569, -6.8776),
  q('RABAT', 'MEDINA', 'Médina', 'المدينة العتيقة', 34.0259, -6.8368),
  q('RABAT', 'OCEAN', 'Océan', 'المحيط', 34.0225, -6.8478),
  q('RABAT', 'ORANGERS', 'Les Orangers', 'الليمون', 34.0148, -6.843),
  q('RABAT', 'SOUISSI', 'Souissi', 'السويسي', 33.9688, -6.8348),
  q('RABAT', 'TAKADDOUM', 'Takaddoum', 'التقدم', 33.9845, -6.8203),
  q('RABAT', 'YACOUB_EL_MANSOUR', 'Yacoub El Mansour', 'يعقوب المنصور', 33.9895, -6.8811),
  q('RABAT', 'YOUSSOUFIA', 'Youssoufia', 'اليوسفية', 33.998, -6.8154),
  q('SALE', 'BAB_LAMRISSA', 'Bab Lamrissa', 'باب المريسة', 34.0427, -6.8218),
  q('SALE', 'BETTANA', 'Bettana', 'بطانة', 34.0313, -6.8108),
  q('SALE', 'HAY_KARIMA', 'Hay Karima', 'حي كريمة', 34.0541, -6.7944),
  q('SALE', 'HAY_RAHMA', 'Hay Rahma', 'حي الرحمة', 34.0579, -6.7978),
  q('SALE', 'HAY_SALAM', 'Hay Salam', 'حي السلام', 34.0435, -6.7847),
  q('SALE', 'HSSAINE', 'Hssaine', 'احصين', 34.0172, -6.7708),
  q('SALE', 'LAAYAYDA', 'Laayayda', 'العيايدة', 34.0666, -6.7677),
  q('SALE', 'MEDINA', 'Médina', 'المدينة العتيقة', 34.0395, -6.8235),
  q('SALE', 'SALA_AL_JADIDA', 'Sala Al Jadida', 'سلا الجديدة', 33.999, -6.7429),
  q('SALE', 'SIDI_MOUSSA', 'Sidi Moussa', 'سيدي موسى', 34.0516, -6.8211),
  q('SALE', 'TABRIQUET', 'Tabriquet', 'تابريكت', 34.0426, -6.8071),
  q('KENITRA', 'BIR_RAMI', 'Bir Rami', 'بئر الرامي', 34.2473, -6.603),
  q('KENITRA', 'CENTRE', 'Centre-ville', 'وسط المدينة', 34.261, -6.5802),
  q('KENITRA', 'KHABAZAT', 'Khabazat', 'الخبازات', 34.2646, -6.5652),
  q('KENITRA', 'MAAMORA', 'Maâmora', 'المعمورة', 34.2426, -6.5528),
  q('KENITRA', 'OULED_OUJIH', 'Ouled Oujih', 'أولاد أوجيه', 34.2596, -6.6219),
  q('KENITRA', 'VILLE_HAUTE', 'Ville Haute', 'المدينة العليا', 34.2609, -6.5903),
  q('KENITRA', 'SAKNIA', 'Saknia', 'الساكنية', 34.2471, -6.5537),
];

/** Quartier absent de la liste : la ville suffit, le livreur s'appuie sur l'adresse. */
export const OTHER_QUARTER = 'OTHER';
/** Au-delà, la position (ordinateur sans GPS) sert à proposer un quartier mais pas à guider le livreur. */
export const MAX_POINT_ACCURACY_M = 200;
/** Distance maximale à un repère de quartier pour être dans la zone livrée [H]. */
const SERVICE_RADIUS_M = 5000;
const SAME_PLACE_M = 2000;

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  return Math.hypot(x, (b.lat - a.lat) * rad) * 6371000;
}

/** Quartier le plus proche d'une position ; null hors de la zone livrée. */
export function nearestQuarter(p: { lat: number; lng: number }): Quarter | null {
  const best = QUARTERS.map((x) => ({ x, d: distanceM(p, x) })).reduce((a, b) => (b.d < a.d ? b : a));
  return best.d <= SERVICE_RADIUS_M ? best.x : null;
}

/** Position -> lieu proposé au client ; null hors de la zone livrée. */
export function placeFromPoint(p: GeoPoint): Place | null {
  const near = nearestQuarter(p);
  if (!near) return null;
  return { zone: near.zone, quarter: near.id, ...(p.accuracy <= MAX_POINT_ACCURACY_M ? { point: p } : {}) };
}

/** Change le quartier. La position est oubliée si elle est trop loin : le livreur irait au mauvais endroit. */
export function withQuarter(place: Place | null, zone: Zone, quarter: string): Place {
  const target = QUARTERS.find((x) => x.id === quarter);
  const point = place?.point;
  const keep = point && (target ? distanceM(point, target) <= SAME_PLACE_M : place.zone === zone);
  return { zone, quarter, ...(keep ? { point } : {}) };
}

/** Relit un lieu enregistré sur l'appareil ; null s'il n'est plus valable. */
export function parsePlace(raw: string | null): Place | null {
  try {
    const p = JSON.parse(raw ?? '') as Place;
    if (!ZONES.includes(p.zone)) return null;
    if (p.quarter !== OTHER_QUARTER && !isQuarterOf(p.zone, p.quarter)) return null;
    return p;
  } catch { return null; }
}

export const isQuarterOf = (zone: Zone, quarter: string) => QUARTERS.some((x) => x.id === quarter && x.zone === zone);
export const quartersOf = (zone: Zone) => QUARTERS.filter((x) => x.zone === zone);

/** « Agdal, Rabat », ou « Rabat » sans quartier connu. */
export function placeLabel(p: { zone: Zone; quarter?: string }, lang: 'fr' | 'ar'): string {
  const x = QUARTERS.find((k) => k.id === p.quarter);
  const city = ZONE_LABELS[p.zone][lang];
  return x ? `${x[lang]}${lang === 'ar' ? '، ' : ', '}${city}` : city;
}
export const addressLabel = (a: DeliveryAddress, lang: 'fr' | 'ar') => `${a.line}${lang === 'ar' ? '، ' : ', '}${placeLabel(a, lang)}`;

/** Lien Google Maps : la position exacte si le client l'a donnée, sinon une recherche par adresse. */
export function mapsUrl(a: DeliveryAddress): string {
  const query = a.location ? `${a.location.lat},${a.location.lng}` : addressLabel(a, 'fr');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** Ce que l'application envoie avec la commande. */
export const orderPlace = (p: Place) => ({ zone: p.zone, quarter: p.quarter === OTHER_QUARTER ? undefined : p.quarter, location: p.point });
