import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { COMPANY_FIELDS, companyText, iceKeyOk, isIce, normalizeIce, type CompanyField, type CompanyStatus } from '@kheddar/shared';
import { api, ApiError, token } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useLoad } from '../lib/use-load';
import { Card, Title } from '../components/shop';
import { Badge, Button, ErrorText, Field, Row, T } from '../components/ui';

type Company = Record<CompanyField, string | null> & { status: CompanyStatus; reviewNote: string | null };
type Mine = { company: Company | null };
type Form = Record<CompanyField, string>;

const KEYBOARD: Partial<Record<CompanyField, 'number-pad' | 'email-address'>> = { ice: 'number-pad', email: 'email-address' };

function CompanyForm({ company, onSaved, onCancel }: { company: Company | null; onSaved: (m: Mine) => void; onCancel?: () => void }) {
  const { lang } = useI18n();
  const t = companyText(lang);
  const [form, setForm] = useState<Form>(() => Object.fromEntries(COMPANY_FIELDS.map(({ key }) => [key, company?.[key] ?? ''])) as Form);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ice = normalizeIce(form.ice);
  const complete = COMPANY_FIELDS.every(({ key, required }) => !required || form[key].trim());

  async function submit() {
    if (!isIce(ice)) { setError(t.iceLength); return; }
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<Mine>('/companies/mine', { method: 'PUT', body: form }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Card>
      {COMPANY_FIELDS.map(({ key, required, max }) => (
        <View key={key} style={{ gap: 4 }}>
          <Field label={`${t[key]}${required ? ' *' : ''}`} value={form[key]} maxLength={max} keyboardType={KEYBOARD[key]}
            autoCapitalize={key === 'email' ? 'none' : undefined} autoCorrect={false} onChangeText={(v) => setForm({ ...form, [key]: v })} />
          {key === 'ice' && isIce(ice) && !iceKeyOk(ice) ? <T style={{ color: '#92400e', fontSize: 14 }}>{t.iceKey}</T> : null}
        </View>
      ))}
      <T muted style={{ fontSize: 14 }}>{t.required}</T>
      {company ? <T muted style={{ fontSize: 14 }}>{t.editWarning}</T> : null}
      <ErrorText error={error} />
      <Button title={company ? t.save : t.submit} busy={busy} disabled={!complete} onPress={submit} />
      {onCancel ? <Button title={t.cancel} variant="secondary" disabled={busy} onPress={onCancel} /> : null}
    </Card>
  );
}

/** Inscription d'une entreprise cliente, puis suivi de sa vérification. */
export default function CompanyScreen() {
  const { lang } = useI18n();
  const t = companyText(lang);
  const router = useRouter();
  const { data, setData, error } = useLoad<Mine>('/companies/mine');
  const [editing, setEditing] = useState(false);
  const expired = error instanceof ApiError && error.status === 401;
  useEffect(() => {
    if (expired) token.clear().then(() => router.replace({ pathname: '/login', params: { next: 'company' } }));
  }, [expired, router]);
  const company = data?.company;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        {error && !expired ? <ErrorText error={(error as Error).message} /> : null}
        {data && !company ? <><T>{t.intro}</T><T muted style={{ fontSize: 14 }}>{t.introSteps}</T></> : null}
        {company && !editing ? (
          <Card>
            <Title>{company.legalName}</Title>
            <Row><Badge status={company.status} label={t[company.status]} /></Row>
            <T style={{ fontSize: 14 }}>
              {company.status === 'NEEDS_CORRECTION' ? `${t.correctionHelp} ${company.reviewNote ?? ''}` : company.status === 'VERIFIED' ? t.verifiedHelp : t.pendingHelp}
            </T>
            {COMPANY_FIELDS.filter(({ key }) => key !== 'legalName' && company[key]).map(({ key }) => (
              <View key={key}><T muted style={{ fontSize: 14 }}>{t[key]}</T><T>{company[key]}</T></View>
            ))}
            <Button title={t.edit} variant={company.status === 'NEEDS_CORRECTION' ? 'primary' : 'secondary'} onPress={() => setEditing(true)} />
          </Card>
        ) : null}
        {data && (!company || editing) ? (
          <CompanyForm company={company ?? null} onSaved={(m) => { setData(m); setEditing(false); }} onCancel={company ? () => setEditing(false) : undefined} />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
