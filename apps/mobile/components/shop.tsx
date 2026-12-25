import { useState, type ReactElement, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATEGORY_PHOTOS, FREE_DELIVERY_FROM_CENTS, ZONES, ZONE_LABELS, deliveryFeeCents, photo, type Zone } from '@kheddar/shared';
import { useI18n } from '../lib/i18n';
import { ORDER_STATUS } from '../lib/shop-i18n';
import { cartSubtotal, discount, errorMessage, mad, pick, useShop, type Category, type Product } from '../lib/shop';
import { Icon } from './icons';
import { Button, Chips, Row, T, colors } from './ui';

const GAP = 12;
const PAD = 16;

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[{ backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 12 }, style]}>{children}</View>;
}

export function Title({ children, style }: { children: ReactNode; style?: object }) {
  return <T style={{ fontSize: 19, fontWeight: '800', ...style }}>{children}</T>;
}

export function Loading() {
  return <ActivityIndicator color={colors.primary} size="large" style={{ padding: 32 }} />;
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { s } = useI18n();
  return (
    <Card>
      <T>{errorMessage(error, s)}</T>
      <Button title={s.retry} variant="secondary" onPress={onRetry} />
    </Card>
  );
}

/** Photo du produit, ou pictogramme neutre si elle manque ou ne se charge pas. */
export function ProductImage({ p, height, radius = 14 }: { p: { imageUrl: string | null }; height: number; radius?: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (p.imageUrl && broken !== p.imageUrl) {
    return <Image source={{ uri: p.imageUrl }} onError={() => setBroken(p.imageUrl)} resizeMode="cover" accessible={false} style={{ width: '100%', height, borderRadius: radius, backgroundColor: '#e2ebe5' }} />;
  }
  return (
    <View style={{ width: '100%', height, borderRadius: radius, backgroundColor: '#e8f3ec', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="cart" size={Math.min(56, height * 0.4)} color="#8fb8a0" />
    </View>
  );
}

/** Rayon : photo pleine tuile, nom en blanc sur un dégradé vert (comme sur le site). */
export function CategoryTile({ c, width, height }: { c: Category; width: number; height: number }) {
  const { s, lang } = useI18n();
  const router = useRouter();
  const id = CATEGORY_PHOTOS[c.slug];
  const shade = `ombre-${c.slug}-${height}`;
  return (
    <Pressable testID="category-tile" accessibilityRole="link" onPress={() => router.push(`/rayon/${c.slug}`)}
      style={({ pressed }) => ({ width, height, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.brand, justifyContent: 'flex-end', opacity: pressed ? 0.85 : 1 })}>
      {id && <Image source={{ uri: photo(id, 800, 600) }} resizeMode="cover" accessible={false} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />}
      <Svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0 }}>
        <Defs>
          <LinearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.25" stopColor="#022a19" stopOpacity={0} />
            <Stop offset="1" stopColor="#022a19" stopOpacity={0.92} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${shade})`} />
      </Svg>
      <View style={{ padding: 12 }}>
        <T style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{pick(lang, c.nameFr, c.nameAr)}</T>
        <T style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12 }}>{c._count?.products ?? 0} {s.products}</T>
      </View>
    </Pressable>
  );
}

export function QtyStepper({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  const { s } = useI18n();
  const step = (d: number, name: 'plus' | 'minus', label: string) => (
    <Pressable onPress={() => onChange(qty + d)} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ padding: 9 }}>
      <Icon name={name} size={18} color={colors.primary} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#b5d5c3', backgroundColor: colors.soft, borderRadius: 12 }}>
      {step(-1, 'minus', s.less)}
      <Text testID="qty" style={{ minWidth: 22, textAlign: 'center', fontWeight: '700', color: colors.text }}>{qty}</Text>
      {step(1, 'plus', s.more)}
    </View>
  );
}

export function Price({ p, size = 17 }: { p: Product; size?: number }) {
  const { lang } = useI18n();
  return (
    <View>
      <T style={{ fontSize: size, fontWeight: '800', color: colors.primary }}>{mad(p.priceCents, lang)}</T>
      {discount(p) > 0 && <T muted style={{ fontSize: 12, textDecorationLine: 'line-through' }}>{mad(p.compareAtCents, lang)}</T>}
    </View>
  );
}

export function ProductCard({ p, width }: { p: Product; width: number }) {
  const { s, lang, rtl } = useI18n();
  const { cart, add, setQty } = useShop();
  const router = useRouter();
  const line = cart.lines.find((l) => l.productId === p.id);
  const off = discount(p);
  return (
    <View testID="product-card" style={{ width, backgroundColor: '#fff', borderRadius: 18, padding: 10, gap: 8 }}>
      <Pressable accessibilityRole="link" onPress={() => router.push(`/produit/${p.id}`)} style={{ gap: 6, flexGrow: 1 }}>
        <ProductImage p={p} height={130} />
        {off > 0 && <Text style={{ position: 'absolute', top: 6, [rtl ? 'right' : 'left']: 6, backgroundColor: '#dc2626', color: '#fff', fontSize: 12, fontWeight: '700', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' }}>-{off}%</Text>}
        <T style={{ fontWeight: '600', fontSize: 15 }}>{pick(lang, p.nameFr, p.nameAr)}</T>
        <T muted style={{ fontSize: 12 }}>{p.unit} · {pick(lang, p.merchant.displayNameFr, p.merchant.displayNameAr)}</T>
        <Price p={p} />
      </Pressable>
      <View style={{ minHeight: 40, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
        {line ? <QtyStepper qty={line.quantity} onChange={(q) => setQty(p.id, q)} /> : (
          <Pressable accessibilityRole="button" accessibilityLabel={`${s.addToCart} : ${pick(lang, p.nameFr, p.nameAr)}`} onPress={() => add(p)}
            style={({ pressed }) => ({ alignSelf: 'stretch', minHeight: 40, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{s.add}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Deux colonnes sur téléphone, davantage sur tablette. */
export function useGrid() {
  const { width } = useWindowDimensions();
  const columns = Math.max(2, Math.floor((width - PAD * 2 + GAP) / (190 + GAP)));
  return { columns, cardWidth: Math.floor((width - PAD * 2 - GAP * (columns - 1)) / columns) };
}

/** Grille courte, à placer dans une page qui défile déjà. */
export function ProductWrap({ products }: { products: Product[] }) {
  const { cardWidth } = useGrid();
  return <Row style={{ flexWrap: 'wrap', gap: GAP, alignItems: 'stretch' }}>{products.map((p) => <ProductCard key={p.id} p={p} width={cardWidth} />)}</Row>;
}

/** Liste complète (rayon, boutique, recherche) : seules les cartes visibles sont affichées. */
export function ProductList({ products, loading, error, onReload, header }: { products: Product[] | null; loading: boolean; error: unknown; onReload: () => void; header?: ReactElement }) {
  const { s, rtl } = useI18n();
  const { columns, cardWidth } = useGrid();
  const insets = useSafeAreaInsets();
  return (
    <FlatList
      key={columns}
      data={products ?? []}
      keyExtractor={(p) => p.id}
      numColumns={columns}
      columnWrapperStyle={{ gap: GAP, flexDirection: rtl ? 'row-reverse' : 'row' }}
      contentContainerStyle={{ padding: PAD, paddingBottom: PAD + insets.bottom, gap: GAP }}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <ProductCard p={item} width={cardWidth} />}
      ListHeaderComponent={header}
      ListEmptyComponent={error ? <ErrorBox error={error} onRetry={onReload} /> : products ? <Card><T>{s.noProducts}</T></Card> : <Loading />}
      refreshControl={<RefreshControl refreshing={loading && !!products} onRefresh={onReload} tintColor={colors.primary} />}
    />
  );
}

export function ZonePicker() {
  const { lang } = useI18n();
  const { zone, setZone } = useShop();
  return <Chips value={zone} onChange={(z) => setZone(z as Zone)} options={ZONES.map((z) => ({ value: z, label: ZONE_LABELS[z][lang] }))} />;
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const style = strong ? { fontSize: 18, fontWeight: '800' } : { fontSize: 15 };
  return <Row style={{ justifyContent: 'space-between' }}><T style={style}>{label}</T><T style={style}>{value}</T></Row>;
}

export function Totals({ subtotal, delivery }: { subtotal: number; delivery: number }) {
  const { s, lang } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      <Line label={s.subtotal} value={mad(subtotal, lang)} />
      <Line label={s.deliveryFee} value={delivery ? mad(delivery, lang) : s.free} />
      <Line label={s.total} value={mad(subtotal + delivery, lang)} strong />
    </View>
  );
}

export function CartTotals() {
  const { cart, zone } = useShop();
  const sub = cartSubtotal(cart);
  return <Totals subtotal={sub} delivery={deliveryFeeCents(zone, sub)} />;
}

export function FreeDeliveryBar() {
  const { s, lang, rtl } = useI18n();
  const { cart } = useShop();
  const sub = cartSubtotal(cart);
  const left = FREE_DELIVERY_FROM_CENTS - sub;
  return (
    <View style={{ gap: 6 }}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: '#dbe9e0', overflow: 'hidden', alignItems: rtl ? 'flex-end' : 'flex-start' }}>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.primary, width: `${Math.min(100, (sub / FREE_DELIVERY_FROM_CENTS) * 100)}%` }} />
      </View>
      <T style={{ fontSize: 14 }}>{left > 0 ? s.freeIn(mad(left, lang)) : s.freeReached}</T>
    </View>
  );
}

export function OrderBadge({ status }: { status: string }) {
  const { lang } = useI18n();
  const o = ORDER_STATUS[status];
  return <Text style={{ backgroundColor: o?.bg, color: o?.fg, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 11, fontSize: 12, fontWeight: '600', overflow: 'hidden' }}>{o?.[lang] ?? status}</Text>;
}
