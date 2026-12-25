import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { ApiError, api, token } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { formatDate, mad, pick, type OrderView } from '../../lib/shop';
import { Card, ErrorBox, Loading, OrderBadge } from '../../components/shop';
import { Button, Row, T, colors } from '../../components/ui';

export default function Orders() {
  const { t, s, lang } = useI18n();
  const router = useRouter();
  const [logged, setLogged] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const ok = !!(await token.get());
    setLogged(ok);
    if (!ok) { setOrders(null); setError(null); return; }
    try {
      setOrders(await api<OrderView[]>('/orders/mine'));
      setError(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { await token.clear(); setLogged(false); setOrders(null); } else setError(e);
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
      {logged === false ? (
        <Card><T>{s.loginForOrders}</T><Button title={t.login} onPress={() => router.push({ pathname: '/login', params: { next: 'orders' } })} /></Card>
      ) : error ? <ErrorBox error={error} onRetry={load} /> : !orders ? <Loading /> : !orders.length ? (
        <Card><T>{s.noOrders}</T><Button title={s.continueShopping} variant="accent" onPress={() => router.navigate('/')} /></Card>
      ) : orders.map((o) => (
        <Pressable key={o.id} accessibilityRole="link" onPress={() => router.push(`/commandes/${o.id}`)}>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ fontWeight: '700' }}>{o.number}</T>
              <T style={{ fontWeight: '700' }}>{mad(o.totalCents, lang)}</T>
            </Row>
            <T muted style={{ fontSize: 13 }}>{pick(lang, o.merchant.displayNameFr, o.merchant.displayNameAr)} · {formatDate(o.createdAt)}</T>
            <Row><OrderBadge status={o.status} /></Row>
          </Card>
        </Pressable>
      ))}
    </ScrollView>
  );
}
