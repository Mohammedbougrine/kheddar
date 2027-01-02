import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api, token } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { Button, ErrorText, Field, T } from '../components/ui';

export default function Login() {
  const { t, s } = useI18n();
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }} keyboardShouldPersistTaps="handled">
        {!sent ? (
          <>
            <Field label={t.phone} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" placeholder="06 12 34 56 78" value={phone} onChangeText={setPhone} />
            <Button title={t.sendCode} busy={busy} disabled={phone.length < 9} onPress={() => run(async () => { const r = await api<{ devCode?: string }>('/auth/otp/request', { body: { phone } }); if (r.devCode) { setDevCode(r.devCode); setCode(r.devCode); } setSent(true); })} />
          </>
        ) : (
          <>
            {devCode ? <T style={{ backgroundColor: '#fffbeb', padding: 12, borderRadius: 10, fontSize: 14 }}>{s.testCode(devCode)}</T> : null}
            <Field label={t.code} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} />
            <Button title={t.verify} busy={busy} disabled={code.length !== 6} onPress={() => run(async () => {
              const r = await api<{ accessToken: string }>('/auth/otp/verify', { body: { phone, code } });
              await token.set(r.accessToken);
              if (next === 'checkout') router.replace('/commande');
              else if (next === 'company') router.replace('/entreprise');
              else if (next === 'MERCHANT' || next === 'COURIER') router.replace({ pathname: '/partner', params: { kind: next } });
              else router.dismissTo(next === 'account' ? '/compte' : '/commandes');
            })} />
          </>
        )}
        <ErrorText error={error} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
