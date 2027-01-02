import { useCallback, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ORDER_TRACKING_STEPS, addressLabel } from '@kheddar/shared';
import { ApiError, api, token } from '../../lib/api';
import { confirm } from '../../lib/confirm';
import { useI18n } from '../../lib/i18n';
import { errorMessage, formatDate, mad, pick, type OrderView } from '../../lib/shop';
import { ORDER_STATUS, PAYMENT_STATUS } from '../../lib/shop-i18n';
import { Icon } from '../../components/icons';
import { Card, ErrorBox, Loading, OrderBadge, Title, Totals } from '../../components/shop';
import { Button, ErrorText, Row, T, colors } from '../../components/ui';

const FAILED = ['REJECTED', 'CANCELLED', 'UNDELIVERED'];
const DONE = ['DELIVERED', ...FAILED];

function Timeline({ order }: { order: OrderView }) {
  const { lang } = useI18n();
  const failed = FAILED.includes(order.status);
  const at = (step: string) => order.events.find((e) => e.toStatus === step)?.createdAt;
  // Commande arrêtée : seules les étapes réellement franchies ont un sens.
  const steps = ORDER_TRACKING_STEPS.filter((x) => !failed || at(x));
  return (
    <View style={{ gap: 12 }}>
      {steps.map((x) => {
        const time = at(x);
        return (
          <Row key={x} style={{ gap: 12 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: time ? colors.primary : '#fff', borderWidth: time ? 0 : 2, borderColor: colors.border }}>{time ? <Icon name="check" size={14} color="#fff" /> : null}</View>
            <View style={{ flex: 1 }}>
              <T muted={!time} style={{ fontWeight: time ? '600' : '400', fontSize: 15 }}>{ORDER_STATUS[x][lang]}</T>
              {time && <T muted style={{ fontSize: 12 }}>{formatDate(time)}</T>}
            </View>
          </Row>
        );
      })}
      {failed && (
        <Row style={{ gap: 12 }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger }}><Text style={{ color: '#fff', fontWeight: '700' }}>✕</Text></View>
          <View style={{ flex: 1 }}>
            <T style={{ color: colors.danger, fontWeight: '600', fontSize: 15 }}>{ORDER_STATUS[order.status][lang]}</T>
            {order.cancelReason && <T style={{ color: colors.danger, fontSize: 13 }}>{order.cancelReason}</T>}
          </View>
        </Row>
      )}
    </View>
  );
}

export default function OrderPage() {
  const { t, s, lang } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, nouvelle } = useLocalSearchParams<{ id: string; nouvelle?: string }>();
  const [o, setO] = useState<OrderView | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setO(await api<OrderView>(`/orders/${encodeURIComponent(id)}`));
      setError(null);
      setSignedOut(false);
    } catch (e) {
      setError(e);
      if (e instanceof ApiError && e.status === 401) { await token.clear(); setSignedOut(true); }
    }
  }, [id]);
  const stop = signedOut || (!!o && DONE.includes(o.status));
  // Actualisation toutes les 20 s tant que la commande est en cours et l'écran affiché.
  useFocusEffect(useCallback(() => {
    load();
    if (stop) return;
    const i = setInterval(load, 20000);
    return () => clearInterval(i);
  }, [load, stop]));

  if (signedOut) {
    return <View style={{ padding: 16 }}><Card><T>{s.sessionExpired}</T><Button title={t.login} onPress={() => router.replace({ pathname: '/login', params: { next: 'orders' } })} /></Card></View>;
  }
  if (!o) return <View style={{ padding: 16 }}>{error ? <ErrorBox error={error} onRetry={load} /> : <Loading />}</View>;

  async function cancel() {
    if (!(await confirm({ title: s.cancelConfirm, yes: s.yes, no: s.no, destructive: true }))) return;
    setBusy(true);
    setActionError(null);
    try {
      setO(await api<OrderView>(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'POST' }));
    } catch (e) {
      setActionError(errorMessage(e, s));
      load(); // le commerçant l'a peut-être déjà acceptée
    } finally {
      setBusy(false);
    }
  }

  const info = (label: string, value: string) => <View><T muted style={{ fontSize: 13 }}>{label}</T><T style={{ fontWeight: '600', fontSize: 15 }}>{value}</T></View>;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 16 + insets.bottom, gap: 14 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      {nouvelle && o.status === 'PENDING' && <T style={{ backgroundColor: colors.primary, color: '#fff', fontWeight: '600', padding: 14, borderRadius: 14, overflow: 'hidden' }}>{s.orderPlaced}</T>}
      <Card>
        <T style={{ fontSize: 21, fontWeight: '800' }}>{o.number}</T>
        <T muted style={{ fontSize: 13 }}>{s.placedOn} {formatDate(o.createdAt)}</T>
        <Row><OrderBadge status={o.status} /></Row>
      </Card>
      <Card>
        <Title>{s.tracking}</Title>
        <Timeline order={o} />
        {o.courier && o.status === 'OUT_FOR_DELIVERY' && (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`tel:${o.courier!.user.phone}`)} style={{ backgroundColor: '#fff8d6', borderRadius: 12, padding: 12 }}>
            <T style={{ fontSize: 14 }}>{s.courier} : {o.courier.user.fullName}</T>
            <T style={{ fontSize: 15, fontWeight: '700', color: colors.primary }}>{`\u200e${o.courier.user.phone}`}</T>
          </Pressable>
        )}
      </Card>
      <Card>
        <Title>{s.details}</Title>
        {o.items.map((i) => (
          <Row key={i.id} style={{ justifyContent: 'space-between' }}>
            <T style={{ fontSize: 14, flex: 1 }}>{i.quantity} × {i.nameSnapshot} ({i.product.unit})</T>
            <T style={{ fontSize: 14 }}>{mad(Number(i.unitPriceCents) * i.quantity, lang)}</T>
          </Row>
        ))}
        <Totals subtotal={Number(o.subtotalCents)} delivery={Number(o.deliveryFeeCents)} />
        <T style={{ backgroundColor: colors.soft, padding: 12, borderRadius: 12, fontSize: 14, fontWeight: '600' }}>{PAYMENT_STATUS[o.paymentStatus]?.[lang] ?? o.paymentStatus}</T>
      </Card>
      <Card>
        {info(s.soldBy, pick(lang, o.merchant.displayNameFr, o.merchant.displayNameAr))}
        {info(s.address, addressLabel(o.deliveryAddress, lang))}
        {o.deliveryAddress.location && <T style={{ color: colors.primary, fontSize: 14 }}>{s.positionSaved}</T>}
        {o.deliverySlot && info(s.slot, `\u200e${o.deliverySlot}`)}
        {o.note && info(s.note, o.note)}
      </Card>
      <ErrorText error={actionError} />
      {o.status === 'PENDING' && <Button title={s.cancelOrder} variant="secondary" busy={busy} onPress={cancel} />}
    </ScrollView>
  );
}
