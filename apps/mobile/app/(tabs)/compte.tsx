import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { session, token } from '../../lib/api';
import { useI18n, type Lang } from '../../lib/i18n';
import { Card, Title } from '../../components/shop';
import { PlaceBar } from '../../components/place';
import { Button, Chips, T } from '../../components/ui';

/** Compte : connexion, langue, ville, dossiers commerçant et livreur. */
export default function Account() {
  const { t, s, lang, setLang } = useI18n();
  const router = useRouter();
  const [phone, setPhone] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { session().then((x) => setPhone(x?.phone ?? null)); }, []));
  const partner = (kind: 'MERCHANT' | 'COURIER') => {
    if (phone) router.push({ pathname: '/partner', params: { kind } });
    else router.push({ pathname: '/login', params: { next: kind } });
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card>
        {phone ? (
          <>
            <T>{s.connectedAs} <T style={{ fontWeight: '700' }}>{`\u200e${phone}`}</T></T>
            <Button title={t.logout} variant="secondary" onPress={async () => { await token.clear(); setPhone(null); }} />
          </>
        ) : <Button title={t.login} onPress={() => router.push({ pathname: '/login', params: { next: 'account' } })} />}
      </Card>
      <Card>
        <Title>{s.language}</Title>
        <Chips value={lang} onChange={(l) => setLang(l as Lang)} options={[{ value: 'fr', label: 'Français' }, { value: 'ar', label: 'العربية' }]} />
        <Title>{s.deliverTo}</Title>
        <PlaceBar />
      </Card>
      <Card>
        <Title>{s.partnerTitle}</Title>
        <T muted style={{ fontSize: 14 }}>{s.partnerSub}</T>
        <Button title={t.newMerchant} variant="accent" onPress={() => partner('MERCHANT')} />
        <Button title={t.newCourier} variant="secondary" onPress={() => partner('COURIER')} />
        {phone && <Button title={t.myApplications} variant="secondary" onPress={() => router.push('/partner')} />}
      </Card>
    </ScrollView>
  );
}
