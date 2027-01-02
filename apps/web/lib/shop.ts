'use client';

import { useEffect, useState } from 'react';
import { DELIVERY_FEE_CENTS, FREE_DELIVERY_FROM_CENTS, parsePlace, type DeliveryAddress, type Place, type Zone } from '@kheddar/shared';

export type Category = { id: string; slug: string; nameFr: string; nameAr: string; emoji: string | null; _count?: { products: number } };
export type MerchantRef = { id: string; displayNameFr: string; displayNameAr: string | null; zone: Zone };
export type Product = {
  id: string; nameFr: string; nameAr: string | null; descriptionFr: string | null; descriptionAr: string | null; unit: string;
  emoji: string | null; imageUrl: string | null; priceCents: string; compareAtCents: string | null; featured: boolean; available: boolean;
  category: Omit<Category, '_count'> | null; merchant: MerchantRef;
};
export type OrderView = {
  id: string; number: string; status: string; zone: Zone; customerName: string; customerPhone: string; deliverySlot: string | null; note: string | null;
  cancelReason: string | null; paymentStatus: string; collectedCents: string | null; subtotalCents: string; deliveryFeeCents: string; totalCents: string;
  deliveryAddress: DeliveryAddress; createdAt: string; updatedAt: string; merchant: MerchantRef;
  courier: { id: string; user: { fullName: string | null; phone: string } } | null;
  items: { id: string; productId: string; nameSnapshot: string; unitPriceCents: string; quantity: number; product: { unit: string; emoji: string | null } }[];
  events: { fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
};

export const n = (v: string | number | bigint | null | undefined) => Number(v ?? 0);
export function mad(cents: string | number | bigint | null | undefined, locale = 'fr') {
  const v = n(cents) / 100;
  const s = v.toLocaleString(locale === 'ar' ? 'ar-MA' : 'fr-MA', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return locale === 'ar' ? `${s} درهم` : `${s} DH`;
}
/** « 12,50 » -> 1250 ; NaN si la saisie n'est pas un montant. */
export const cents = (v: string) => (/^\d+([.,]\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v.trim().replace(',', '.')) * 100) : NaN);
/** 1250 -> « 12.5 », pour un champ de saisie. */
export const priceText = (c: string | null) => (c ? String(n(c) / 100) : '');
export const pick = (locale: string, fr: string, ar?: string | null) => (locale === 'ar' && ar ? ar : fr);

// ---------- Panier (mono-commerçant, stocké dans le navigateur) ----------
export type CartLine = { productId: string; name: string; nameAr: string | null; unit: string; emoji: string | null; priceCents: number; quantity: number };
export type Cart = { merchantId: string | null; merchantName: string | null; lines: CartLine[] };
const CART_KEY = 'kheddar.cart';
const EVT = 'kheddar-cart';
const empty: Cart = { merchantId: null, merchantName: null, lines: [] };

export function readCart(): Cart {
  if (typeof window === 'undefined') return empty;
  try { return { ...empty, ...JSON.parse(localStorage.getItem(CART_KEY) ?? '') }; } catch { return empty; }
}
function writeCart(c: Cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(c.lines.length ? c : empty));
  window.dispatchEvent(new Event(EVT));
}
export const cartCount = (c: Cart) => c.lines.reduce((s, l) => s + l.quantity, 0);
export const cartSubtotal = (c: Cart) => c.lines.reduce((s, l) => s + l.priceCents * l.quantity, 0);

/** Ajoute un produit. Renvoie false si le panier contient un autre commerçant et que l'utilisateur refuse de le vider. */
export function addToCart(p: Product, qty = 1, confirmReplace: (current: string) => boolean): boolean {
  let c = readCart();
  if (c.merchantId && c.merchantId !== p.merchant.id && c.lines.length) {
    if (!confirmReplace(c.merchantName ?? '')) return false;
    c = { ...empty };
  }
  const line = c.lines.find((l) => l.productId === p.id);
  if (line) line.quantity = Math.min(50, line.quantity + qty);
  else c.lines.push({ productId: p.id, name: p.nameFr, nameAr: p.nameAr, unit: p.unit, emoji: p.emoji, priceCents: n(p.priceCents), quantity: qty });
  writeCart({ ...c, merchantId: p.merchant.id, merchantName: p.merchant.displayNameFr });
  return true;
}
export function setQty(productId: string, qty: number) {
  const c = readCart();
  c.lines = qty <= 0 ? c.lines.filter((l) => l.productId !== productId) : c.lines.map((l) => (l.productId === productId ? { ...l, quantity: Math.min(50, qty) } : l));
  writeCart(c);
}
/** Met à jour les prix du panier (réponse PRICE_CHANGED de l'API). */
export function updateCartPrices(prices: { productId: string; priceCents: number }[]) {
  const c = readCart();
  const now = new Map(prices.map((p) => [p.productId, p.priceCents]));
  writeCart({ ...c, lines: c.lines.map((l) => ({ ...l, priceCents: now.get(l.productId) ?? l.priceCents })) });
}
export const clearCart = () => writeCart(empty);

export function useCart(): Cart {
  const [cart, setCart] = useState<Cart>(empty);
  useEffect(() => {
    const sync = () => setCart(readCart());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener('storage', sync); };
  }, []);
  return cart;
}

// ---------- Lieu de livraison choisi (ville, quartier, position facultative) ----------
const PLACE_KEY = 'kheddar.place';
const PLACE_EVT = 'kheddar-place';
const PLACE_OPEN_EVT = 'kheddar-place-open';
export const readPlace = () => parsePlace(localStorage.getItem(PLACE_KEY));
function savePlace(p: Place) {
  localStorage.setItem(PLACE_KEY, JSON.stringify(p));
  window.dispatchEvent(new Event(PLACE_EVT));
}
/** Lieu choisi, partagé par toute la page ; null tant que le client n'a pas répondu. */
export function usePlace(): [Place | null, (p: Place) => void] {
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => {
    const sync = () => setPlace(readPlace());
    sync();
    window.addEventListener(PLACE_EVT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(PLACE_EVT, sync); window.removeEventListener('storage', sync); };
  }, []);
  return [place, savePlace];
}
export const DEFAULT_ZONE: Zone = 'RABAT';
/** Ouvre la fenêtre « Où souhaitez-vous être livré ? » de la boutique. */
export const openPlaceDialog = () => window.dispatchEvent(new Event(PLACE_OPEN_EVT));
export function onPlaceDialog(open: () => void) {
  window.addEventListener(PLACE_OPEN_EVT, open);
  return () => window.removeEventListener(PLACE_OPEN_EVT, open);
}
export function fee(zone: Zone, subtotal: number) {
  return subtotal >= FREE_DELIVERY_FROM_CENTS ? 0 : DELIVERY_FEE_CENTS[zone];
}

export function discount(p: Product) {
  const was = n(p.compareAtCents);
  return was > n(p.priceCents) ? Math.round((1 - n(p.priceCents) / was) * 100) : 0;
}
