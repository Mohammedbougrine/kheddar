import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { ZONES } from '@kheddar/shared';
import { api, token, uploadDocument } from '../lib/api';
import { useI18n, type Dict } from '../lib/i18n';
import { DOC_LABELS, DOC_TYPES, FIELDS, ZONE_LABELS, type Kind } from '../lib/forms';
import { Badge, Button, ErrorText, Field, Row, T, colors } from '../components/ui';

type Doc = { id: string; type: string; sizeBytes: number };
type App = { id: string; kind: Kind; status: string; payload: Record<string, string>; reviewerNote?: string | null; documents?: Doc[] };
const EDITABLE = ['DRAFT', 'NEEDS_CORRECTION'];
const label = (t: Dict, key: string) => (t as Record<string, string>)[key] ?? key;

/** Choix sous forme de pastilles (zone, type de pièce). */
function Chips({ options, value, onChange, disabled }: { options: { value: string; label: string }[]; value?: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <Row style={{ flexWrap: 'wrap' }}>
      {options.map((o) => (
        <Pressable key={o.value} disabled={disabled} onPress={() => onChange(o.value)} accessibilityRole="radio" accessibilityState={{ selected: value === o.value }}
          style={{ borderWidth: 1, borderColor: value === o.value ? colors.accent : colors.border, backgroundColor: value === o.value ? '#fff8d6' : '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, opacity: disabled ? 0.6 : 1 }}>
          <T style={{ fontSize: 14 }}>{o.label}</T>
        </Pressable>
      ))}
    </Row>
  );
}

function Editor({ app, onChange }: { app: App; onChange: () => void }) {
  const { t, lang } = useI18n();
  const [payload, setPayload] = useState<Record<string, string>>(app.payload ?? {});
  const [docType, setDocType] = useState(DOC_TYPES[app.kind][0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = EDITABLE.includes(app.status);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChange();
    } catch (e: any) {
      const missing: string[] | undefined = e?.body?.missing;
      setError(missing ? `${t.missing} : ${missing.map((k) => label(t, `f.${k}`)).join(', ')}` : e.message);
    } finally {
      setBusy(false);
    }
  }
  const save = () => api(`/partner-applications/${app.id}`, { method: 'PATCH', body: { payload } });

  async function pick() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true });
    if (r.canceled) return;
    const f = r.assets[0];
    run(async () => {
      await save();
      await uploadDocument(app.id, docType, { uri: f.uri, mimeType: f.mimeType ?? 'application/octet-stream', size: f.size ?? 0 });
    });
  }

  return (
    <View style={{ gap: 16 }}>
      <Row>
        <T style={{ fontWeight: '600' }}>{label(t, `k.${app.kind}`)}</T>
        <Badge status={app.status} label={label(t, `st.${app.status}`)} />
      </Row>
      {app.reviewerNote ? (
        <View style={{ backgroundColor: '#fff8d6', borderLeftWidth: 4, borderLeftColor: colors.accent, padding: 12, borderRadius: 10 }}>
          <T style={{ fontSize: 14 }}>{t.reviewerNote} : {app.reviewerNote}</T>
        </View>
      ) : null}

      {FIELDS[app.kind].map((f) => (
        <Field key={f.key} label={`${label(t, `f.${f.key}`)}${f.required ? ' *' : ''}`} editable={editable}
          value={payload[f.key] ?? ''} onChangeText={(v) => setPayload({ ...payload, [f.key]: v })} />
      ))}
      <View style={{ gap: 6 }}>
        <T style={{ fontSize: 14 }} muted>{t['f.zone']} *</T>
        <Chips disabled={!editable} value={payload.zone} onChange={(zone) => setPayload({ ...payload, zone })}
          options={ZONES.map((z) => ({ value: z, label: ZONE_LABELS[z][lang] }))} />
      </View>

      <View style={{ gap: 8 }}>
        <T style={{ fontWeight: '600' }}>{t.documents}</T>
        {(app.documents ?? []).map((d) => (
          <Row key={d.id} style={{ justifyContent: 'space-between', backgroundColor: '#f8fafc', padding: 10, borderRadius: 8 }}>
            <T style={{ fontSize: 14 }}>{DOC_LABELS[d.type]?.[lang] ?? d.type} · {Math.ceil(d.sizeBytes / 1024)} Ko</T>
            {editable && (
              <Pressable onPress={() => run(() => api(`/partner-applications/${app.id}/documents/${d.id}`, { method: 'DELETE' }))}>
                <T style={{ color: colors.danger, fontSize: 14 }}>{t.remove}</T>
              </Pressable>
            )}
          </Row>
        ))}
        {editable && (
          <>
            <Chips value={docType} onChange={setDocType} options={DOC_TYPES[app.kind].map((d) => ({ value: d, label: DOC_LABELS[d][lang] }))} />
            <Button title={t.addDocument} variant="secondary" busy={busy} onPress={pick} />
          </>
        )}
      </View>

      <ErrorText error={error} />
      {editable && (
        <View style={{ gap: 10 }}>
          <Button title={t.submit} busy={busy} onPress={() => run(async () => { await save(); await api(`/partner-applications/${app.id}/transition`, { body: { to: 'SUBMITTED' } }); })} />
          <Button title={t.save} variant="secondary" disabled={busy} onPress={() => run(save)} />
          <Button title={t.close} variant="danger" disabled={busy} onPress={() =>
            Alert.alert(t.close, '', [{ text: t.back, style: 'cancel' }, { text: t.close, style: 'destructive', onPress: () => run(() => api(`/partner-applications/${app.id}/transition`, { body: { to: 'CLOSED' } })) }])} />
        </View>
      )}
    </View>
  );
}

export default function Partner() {
  const { t } = useI18n();
  const router = useRouter();
  const { kind } = useLocalSearchParams<{ kind?: Kind }>();
  const [apps, setApps] = useState<App[] | null>(null);
  const [selected, setSelected] = useState<App | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (selectId?: string) => {
    try {
      const list = await api<App[]>('/partner-applications/mine');
      setApps(list);
      const id = selectId ?? list.find((a) => !['CLOSED', 'REJECTED'].includes(a.status) && (!kind || a.kind === kind))?.id;
      setSelected(id ? await api<App>(`/partner-applications/${id}`) : null);
    } catch (e: any) {
      if (e?.status === 401) {
        await token.clear();
        router.replace({ pathname: '/login', params: kind ? { next: kind } : {} });
      } else setError(e.message);
    }
  }, [kind, router]);

  useEffect(() => { load(); }, [load]);

  const openKinds = new Set((apps ?? []).filter((a) => !['CLOSED', 'REJECTED'].includes(a.status)).map((a) => a.kind));
  const kinds: Kind[] = kind ? [kind] : ['COURIER', 'MERCHANT'];

  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
      {apps && apps.length > 1 && (
        <Row style={{ flexWrap: 'wrap' }}>
          {apps.map((a) => (
            <Pressable key={a.id} onPress={() => load(a.id)}
              style={{ borderWidth: 1, borderColor: selected?.id === a.id ? colors.primary : colors.border, borderRadius: 10, padding: 10 }}>
              <Row><T style={{ fontSize: 14 }}>{label(t, `k.${a.kind}`)}</T><Badge status={a.status} label={label(t, `st.${a.status}`)} /></Row>
            </Pressable>
          ))}
        </Row>
      )}
      {apps?.length === 0 && <T muted>{t.noApplication}</T>}
      {apps && kinds.filter((k) => !openKinds.has(k)).map((k) => (
        <Button key={k} title={k === 'MERCHANT' ? t.newMerchant : t.newCourier} variant="secondary"
          onPress={async () => {
            try {
              const a = await api<App>('/partner-applications', { body: { kind: k, payload: {} } });
              await load(a.id);
            } catch (e) { setError((e as Error).message); }
          }} />
      ))}
      {selected && <Editor key={`${selected.id}-${selected.status}-${selected.documents?.length}`} app={selected} onChange={() => load(selected.id)} />}
      <ErrorText error={error} />
      <Button title={t.logout} variant="secondary" onPress={async () => { await token.clear(); router.replace('/'); }} />
    </ScrollView>
  );
}
