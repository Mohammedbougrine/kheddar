import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { parsePlace, type DeliveryAddress, type Place, type Zone } from '@kheddar/shared';
import { ApiError, api } from './api';
import { confirm } from './confirm';
import { useI18n, type Lang } from './i18n';
import type { ShopDict } from './shop-i18n';

export type Category = { id: string; slug: string; nameFr: string; nameAr: string; emoji: string | null; _count?: { products: number } };
export type MerchantRef = { id: string; displayNameFr: string; displayNameAr: string | null; zone: Zone };
export type Product = {
  id: string; nameFr: string; nameAr: string | null; descriptionFr: string | null; descriptionAr: string | null; unit: string;
  emoji: string | null; imageUrl: string | null; priceCents: string; compareAtCents: string | null; featured: boolean; available: boolean;
  category: Omit<Category, '_count'> | null; merchant: MerchantRef;
};
export type OrderView = {
  id: string; number: string; status: string; zone: Zone; deliverySlot: string | null; note: string | null; cancelReason: string | null;
  paymentStatus: string; subtotalCents: string; deliveryFeeCents: string; totalCents: string;
  deliveryAddress: DeliveryAddress; createdAt: string; merchant: MerchantRef;
  courier: { id: string; user: { fullName: string | null; phone: string } } | null;
  items: { id: string; productId: string; nameSnapshot: string; unitPriceCents: string; quantity: number; product: { unit: string; emoji: string | null } }[];
  events: { fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
};

/** Montant en centimes -> « 1 250,50 DH » (sans dépendre de l'Intl du téléphone). */
export function mad(cents: string | number | null | undefined, lang: Lang) {
  const c = Math.round(Number(cents ?? 0));
  const whole = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  const s = c % 100 ? `${whole},${String(c % 100).padStart(2, '0')}` : whole;
  return `${s}\u00a0${lang === 'ar' ? 'درهم' : 'DH'}`;
}
export const pick = (lang: Lang, fr: string, ar?: string | null) => (lang === 'ar' && ar ? ar : fr);
export function formatDate(iso: string) {
  const d = new Date(iso);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
export function discount(p: Product) {
  const was = Number(p.compareAtCents ?? 0);
  return was > Number(p.priceCents) ? Math.round((1 - Number(p.priceCents) / was) * 100) : 0;
}
/** Message lisible : les erreurs réseau n'exposent pas l'adresse technique de l'API. */
export function errorMessage(e: unknown, s: ShopDict) {
  if (!(e instanceof ApiError)) return s.offline;
  return e.status === 401 ? s.sessionExpired : e.message;
}

// ---------- Panier (mono-commerçant, conservé sur le téléphone) ----------
export type CartLine = { productId: string; name: string; nameAr: string | null; unit: string; emoji: string | null; imageUrl: string | null; priceCents: number; quantity: number; unavailable?: boolean };
export type Cart = { merchant: MerchantRef | null; lines: CartLine[] };
const CART_KEY = 'kheddar.cart';
const PLACE_KEY = 'kheddar.place';
const DEFAULT_ZONE: Zone = 'RABAT';
const MAX_QTY = 50;
const empty: Cart = { merchant: null, lines: [] };

export const cartCount = (c: Cart) => c.lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (c: Cart) => c.lines.reduce((n, l) => n + (l.unavailable ? 0 : l.priceCents * l.quantity), 0);

type Shop = {
  ready: boolean; cart: Cart; zone: Zone;
  /** Lieu de livraison ; null tant que le client n'a pas choisi. */
  place: Place | null; setPlace: (p: Place) => void;
  add: (p: Product) => Promise<void>; setQty: (productId: string, qty: number) => void; clear: () => void;
  /** Relit prix et disponibilités ; renvoie true si quelque chose a changé. */
  refresh: () => Promise<boolean>;
};
const Ctx = createContext<Shop>(null as never);

export function ShopProvider({ children }: { children: ReactNode }) {
  const { s, lang } = useI18n();
  const [ready, setReady] = useState(false);
  const [cart, setCart] = useState<Cart>(empty);
  const [place, setPlaceState] = useState<Place | null>(null);
  const ref = useRef<Cart>(empty); // toujours à jour, même entre deux appuis rapides

  const write = useCallback((c: Cart) => {
    const next = c.lines.length ? c : empty;
    ref.current = next;
    setCart(next);
    AsyncStorage.setItem(CART_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([AsyncStorage.getItem(CART_KEY), AsyncStorage.getItem(PLACE_KEY)])
      .then(([c, z]) => {
        const saved = c ? (JSON.parse(c) as Cart) : null;
        if (saved?.merchant && Array.isArray(saved.lines) && !ref.current.lines.length) write(saved);
        setPlaceState((current) => current ?? parsePlace(z));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [write]);

  const setPlace = (p: Place) => { setPlaceState(p); AsyncStorage.setItem(PLACE_KEY, JSON.stringify(p)).catch(() => {}); };

  const setQty = useCallback((productId: string, qty: number) => {
    const c = ref.current;
    write({ ...c, lines: qty <= 0 ? c.lines.filter((l) => l.productId !== productId) : c.lines.map((l) => (l.productId === productId ? { ...l, quantity: Math.min(MAX_QTY, qty) } : l)) });
  }, [write]);

  const add = async (p: Product) => {
    const current = ref.current.merchant;
    if (current && current.id !== p.merchant.id) {
      const ok = await confirm({ title: s.replaceTitle, message: s.replaceCart(pick(lang, current.displayNameFr, current.displayNameAr)), yes: s.replaceYes, no: s.cancel });
      if (!ok) return;
    }
    const lines = ref.current.merchant?.id === p.merchant.id ? ref.current.lines : [];
    const line = lines.find((l) => l.productId === p.id);
    if (line) setQty(p.id, line.quantity + 1);
    else write({ merchant: p.merchant, lines: [...lines, { productId: p.id, name: p.nameFr, nameAr: p.nameAr, unit: p.unit, emoji: p.emoji, imageUrl: p.imageUrl, priceCents: Number(p.priceCents), quantity: 1 }] });
  };

  const refresh = useCallback(async () => {
    const fresh = new Map(await Promise.all(ref.current.lines.map(async (l) => {
      try {
        return [l.productId, await api<Product>(`/products/${l.productId}`)] as const;
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return [l.productId, null] as const;
        throw e;
      }
    })));
    let changed = false;
    // Appliqué au panier actuel : il a pu être modifié pendant la lecture.
    const lines = ref.current.lines.map((l) => {
      if (!fresh.has(l.productId)) return l;
      const p = fresh.get(l.productId);
      const unavailable = !p?.available;
      const priceCents = p ? Number(p.priceCents) : l.priceCents;
      if (unavailable === !!l.unavailable && priceCents === l.priceCents) return l;
      changed = true;
      return { ...l, unavailable, priceCents };
    });
    if (changed) write({ ...ref.current, lines });
    return changed;
  }, [write]);

  const clear = useCallback(() => write(empty), [write]);
  return <Ctx.Provider value={{ ready, cart, zone: place?.zone ?? DEFAULT_ZONE, place, setPlace, add, setQty, clear, refresh }}>{children}</Ctx.Provider>;
}

export const useShop = () => useContext(Ctx);
