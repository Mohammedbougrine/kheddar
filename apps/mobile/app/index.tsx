import { useRouter } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useI18n } from '../lib/i18n';
import { token } from '../lib/api';
import { Button, T } from '../components/ui';

/** Accueil : client (catalogue au lot 2), livreur, commerçant. */
export default function Home() {
  const { t } = useI18n();
  const router = useRouter();
  const go = async (kind: 'MERCHANT' | 'COURIER') => {
    const target = { pathname: '/partner' as const, params: { kind } };
    if (await token.get()) router.push(target);
    else router.push({ pathname: '/login', params: { next: kind } });
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
      <T style={{ fontSize: 30, fontWeight: '700' }}>KHEddAR</T>
      <T style={{ fontSize: 18 }}>{t.tagline}</T>
      <T muted>{t.zones}</T>
      <View style={{ gap: 12, marginTop: 16 }}>
        <Button title={t.newCourier} onPress={() => go('COURIER')} />
        <Button title={t.newMerchant} variant="secondary" onPress={() => go('MERCHANT')} />
      </View>
    </ScrollView>
  );
}
