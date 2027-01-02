import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { COD_MAX_CENTS, MIN_ORDER_CENTS, deliveryFeeCents } from '@kheddar/shared';
import { token } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { cartSubtotal, mad, pick, useShop } from '../../lib/shop';
import { Icon } from '../../components/icons';
import { Card, CartTotals, FreeDeliveryBar, ProductImage, QtyStepper } from '../../components/shop';
import { PlaceBar } from '../../components/place';
import { Button, Row, T, colors } from '../../components/ui';

export default function CartPage() {
  const { s, lang } = useI18n();
  const { ready, cart, zone, setQty, refresh } = useShop();
  const router = useRouter();
  const [changed, setChanged] = useState(false);
  // Prix et disponibilités relus à chaque ouverture ; hors ligne, on garde les derniers connus.
  useFocusEffect(useCallback(() => {
    setChanged(false);
    if (ready) refresh().then((c) => { if (c) setChanged(true); }).catch(() => {});
  }, [ready, refresh]));

  if (!cart.lines.length) {
    return (
      <View style={{ padding: 16 }}>
        <Card style={{ alignItems: 'stretch' }}>
          <View style={{ alignItems: 'center' }}><Icon name="cart" size={52} color={colors.primary} /></View>
          <T style={{ textAlign: 'center' }}>{s.emptyCart}</T>
          <Button title={s.continueShopping} variant="accent" onPress={() => router.navigate('/')} />
        </Card>
      </View>
    );
  }
  const sub = cartSubtotal(cart);
  const problem = cart.lines.some((l) => l.unavailable) ? s.removeUnavailable
    : sub < MIN_ORDER_CENTS ? s.minOrder(mad(MIN_ORDER_CENTS, lang))
    : sub + deliveryFeeCents(zone, sub) > COD_MAX_CENTS ? s.codMax(mad(COD_MAX_CENTS, lang)) : null;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      {changed && <T style={{ backgroundColor: '#fff8d6', padding: 12, borderRadius: 12, fontSize: 14 }}>{s.pricesChanged}</T>}
      <Card>
        <T muted style={{ fontSize: 14 }}>{s.soldBy} {cart.merchant && pick(lang, cart.merchant.displayNameFr, cart.merchant.displayNameAr)}</T>
        {cart.lines.map((l) => (
          <Row key={l.productId} style={{ gap: 10, borderTopWidth: 1, borderTopColor: '#eef4f0', paddingTop: 12 }}>
            <Pressable accessibilityRole="link" accessibilityLabel={pick(lang, l.name, l.nameAr)} onPress={() => router.push(`/produit/${l.productId}`)} style={{ width: 54 }}><ProductImage p={l} height={54} radius={12} /></Pressable>
            <View testID="cart-line" style={{ flex: 1, gap: 2 }}>
              <T style={{ fontWeight: '600', fontSize: 15 }}>{pick(lang, l.name, l.nameAr)}</T>
              {l.unavailable ? <T style={{ color: colors.danger, fontSize: 13 }}>{s.unavailable}</T> : <T muted style={{ fontSize: 13 }}>{mad(l.priceCents, lang)} / {l.unit}</T>}
              {!l.unavailable && <T style={{ fontWeight: '700', fontSize: 14 }}>{mad(l.priceCents * l.quantity, lang)}</T>}
            </View>
            {!l.unavailable && <QtyStepper qty={l.quantity} onChange={(q) => setQty(l.productId, q)} />}
            <Pressable onPress={() => setQty(l.productId, 0)} accessibilityRole="button" accessibilityLabel={`${s.remove} : ${pick(lang, l.name, l.nameAr)}`} hitSlop={8} style={{ padding: 4 }}>
              <Icon name="trash" size={20} color={colors.muted} />
            </Pressable>
          </Row>
        ))}
      </Card>
      <Card>
        <T style={{ fontWeight: '600' }}>{s.deliverTo}</T>
        <PlaceBar />
        <FreeDeliveryBar />
        <CartTotals />
        {problem && <T style={{ color: colors.danger, fontSize: 14 }}>{problem}</T>}
        <Button title={s.checkout} variant="accent" disabled={!!problem}
          onPress={async () => { if (await token.get()) router.push('/commande'); else router.push({ pathname: '/login', params: { next: 'checkout' } }); }} />
        <T muted style={{ fontSize: 13, textAlign: 'center' }}>{s.perkCod}</T>
      </Card>
    </ScrollView>
  );
}
