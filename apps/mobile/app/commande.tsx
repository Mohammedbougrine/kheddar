import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DELIVERY_SLOTS, orderPlace } from '@kheddar/shared';
import { ApiError, api, session, token } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { errorMessage, mad, pick, useShop, type OrderView } from '../lib/shop';
import { Card, CartTotals, Title } from '../components/shop';
import { PlaceBar } from '../components/place';
import { Button, Chips, ErrorText, Field, Row, T, colors } from '../components/ui';

const CUSTOMER_KEY = 'kheddar.customer';

export default function Checkout() {
  const { s, lang } = useI18n();
  const { ready, cart, place, clear, refresh } = useShop();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState('');
  const [form, setForm] = useState({ customerName: '', addressLine: '', deliverySlot: DELIVERY_SLOTS[3] as string, note: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);

  useEffect(() => {
    session().then((x) => { if (x) setPhone(x.phone); else router.replace({ pathname: '/login', params: { next: 'checkout' } }); });
    AsyncStorage.getItem(CUSTOMER_KEY).then((v) => { if (v) setForm((f) => ({ ...f, ...JSON.parse(v) })); }).catch(() => {});
  }, [router]);
  useEffect(() => { if (ready && !cart.lines.length && !sending.current) router.dismissTo('/panier'); }, [ready, cart.lines.length, router]);

  async function submit() {
    if (sending.current || !place) return; // double appui
    sending.current = true;
    setBusy(true);
    setError(null);
    let posting = false;
    let placed = false;
    try {
      // Le client confirme toujours le montant qui sera réellement encaissé.
      if (await refresh()) { setError(s.pricesChanged); return; }
      posting = true;
      const { customerName, addressLine, deliverySlot, note } = form;
      const o = await api<OrderView>('/orders', { body: {
        customerName: customerName.trim(), addressLine: addressLine.trim(), deliverySlot, note: note.trim() || undefined, ...orderPlace(place),
        items: cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPriceCents: l.priceCents })),
      } });
      placed = true;
      AsyncStorage.setItem(CUSTOMER_KEY, JSON.stringify({ customerName, addressLine })).catch(() => {});
      clear();
      router.replace({ pathname: '/commandes/[id]', params: { id: o.id, nouvelle: '1' } });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        await token.clear();
        router.replace({ pathname: '/login', params: { next: 'checkout' } });
      } else if (e instanceof ApiError && e.body?.code === 'PRICE_CHANGED') {
        await refresh().catch(() => {});
        setError(s.pricesChanged);
      } else setError(posting && !(e instanceof ApiError) ? s.orderUncertain : errorMessage(e, s));
    } finally {
      if (!placed) { sending.current = false; setBusy(false); }
    }
  }

  const valid = !!place && form.customerName.trim().length >= 2 && form.addressLine.trim().length >= 5 && cart.lines.length > 0 && !cart.lines.some((l) => l.unavailable);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 16 + insets.bottom, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Title>{s.yourDetails}</Title>
          <Field label={s.fullName} value={form.customerName} onChangeText={(customerName) => setForm({ ...form, customerName })} maxLength={80} autoComplete="name" textContentType="name" />
          <Field label={s.phone} value={phone} editable={false} />
          <View style={{ gap: 6 }}><T muted style={{ fontSize: 14 }}>{s.deliverTo}</T><PlaceBar /></View>
          <Field label={s.address} value={form.addressLine} onChangeText={(addressLine) => setForm({ ...form, addressLine })} maxLength={300} autoComplete="street-address" textContentType="fullStreetAddress" />
        </Card>
        <Card>
          <Title>{s.slot}</Title>
          <Chips value={form.deliverySlot} onChange={(deliverySlot) => setForm({ ...form, deliverySlot })} options={DELIVERY_SLOTS.map((x) => ({ value: x, label: `\u200e${x}` }))} />
          <Field label={s.note} value={form.note} onChangeText={(note) => setForm({ ...form, note })} maxLength={500} multiline />
        </Card>
        <Card>
          <Title>{s.payment}</Title>
          <View style={{ borderWidth: 2, borderColor: colors.primary, backgroundColor: colors.soft, borderRadius: 14, padding: 12, gap: 2 }}>
            <T style={{ fontWeight: '700' }}>{s.codTitle}</T>
            <T style={{ fontSize: 14 }}>{s.codDesc}</T>
          </View>
        </Card>
        <Card>
          <Title>{s.summary}</Title>
          {cart.lines.map((l) => (
            <Row key={l.productId} style={{ justifyContent: 'space-between' }}>
              <T style={{ fontSize: 14, flex: 1 }}>{l.quantity} × {pick(lang, l.name, l.nameAr)}</T>
              <T style={{ fontSize: 14 }}>{l.unavailable ? s.unavailable : mad(l.priceCents * l.quantity, lang)}</T>
            </Row>
          ))}
          <CartTotals />
          <ErrorText error={error} />
          <Button title={s.confirmOrder} variant="accent" busy={busy} disabled={!valid} onPress={submit} />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
