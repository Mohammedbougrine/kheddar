import { Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { pick, useShop, type Product } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { Card, ErrorBox, Loading, Price, ProductImage, ProductWrap, QtyStepper, Title } from '../../components/shop';
import { Button, Row, T, colors } from '../../components/ui';

export default function ProductPage() {
  const { s, lang } = useI18n();
  const { cart, add, setQty } = useShop();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: p, error, reload } = useLoad<Product>(`/products/${encodeURIComponent(id)}`);
  const related = useLoad<Product[]>(p?.category ? `/products?category=${encodeURIComponent(p.category.slug)}&take=5` : null).data?.filter((x) => x.id !== id).slice(0, 4);
  const line = cart.lines.find((l) => l.productId === id);

  if (!p) {
    const gone = error instanceof ApiError && error.status === 404;
    return <View style={{ padding: 16 }}>{gone ? <Card><T>{s.noProducts}</T></Card> : error ? <ErrorBox error={error} onRetry={reload} /> : <Loading />}</View>;
  }
  const description = pick(lang, p.descriptionFr ?? '', p.descriptionAr);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20 }}>
        <Card>
          <ProductImage p={{ ...p, imageUrl: p.imageUrl?.replace('w=640&h=480', 'w=1200&h=900') ?? null }} height={260} />
          <T style={{ fontSize: 25, fontWeight: '800' }}>{pick(lang, p.nameFr, p.nameAr)}</T>
          <T muted style={{ fontSize: 14 }}>{p.unit}</T>
          <Price p={p} size={25} />
          {description ? <T>{description}</T> : null}
          <Pressable accessibilityRole="link" onPress={() => router.push(`/boutique/${p.merchant.id}`)}>
            <T style={{ fontSize: 14 }}>{s.soldBy} <T style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>{pick(lang, p.merchant.displayNameFr, p.merchant.displayNameAr)}</T></T>
          </Pressable>
          <T muted style={{ fontSize: 13 }}>{[s.perkCod, s.perkFree, s.perkSlots].join(' · ')}</T>
        </Card>
        {!!related?.length && <View style={{ gap: 10 }}><Title>{s.sameCategory}</Title><ProductWrap products={related} /></View>}
      </ScrollView>
      <View style={{ backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#dbe9e0', padding: 12, paddingBottom: 12 + insets.bottom }}>
        {line ? (
          <Row style={{ justifyContent: 'space-between', gap: 12 }}>
            <QtyStepper qty={line.quantity} onChange={(q) => setQty(p.id, q)} />
            <View style={{ flex: 1 }}><Button title={s.seeCart} variant="accent" onPress={() => router.dismissTo('/panier')} /></View>
          </Row>
        ) : <Button title={p.available ? s.addToCart : s.unavailable} disabled={!p.available} onPress={() => add(p)} />}
      </View>
    </View>
  );
}
