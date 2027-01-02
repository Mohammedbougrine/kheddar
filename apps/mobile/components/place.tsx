import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OTHER_QUARTER, ZONES, ZONE_LABELS, placeFromPoint, placeLabel, quartersOf, withQuarter, type Place, type Zone } from '@kheddar/shared';
import { useI18n } from '../lib/i18n';
import { useShop } from '../lib/shop';
import { Icon } from './icons';
import { Button, Chips, Row, T, colors } from './ui';

const Ctx = createContext<() => void>(() => {});
const TIMEOUT_MS = 15000;

/** Position actuelle, demandée seulement quand le client appuie sur le bouton. */
async function currentPoint() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('denied');
  const { coords } = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
  ]);
  return { lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy ?? 9999) };
}

/** Fenêtre « Où souhaitez-vous être livré ? », ouverte depuis n'importe quel écran. */
export function PlaceProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        {open && <PlaceSheet onClose={() => setOpen(false)} />}
      </Modal>
    </Ctx.Provider>
  );
}

function PlaceSheet({ onClose }: { onClose: () => void }) {
  const { s, lang } = useI18n();
  const { place, setPlace } = useShop();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Place | null>(place);
  const [city, setCity] = useState<Zone | undefined>(place?.zone);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function locate() {
    setBusy(true);
    setMessage(null);
    try {
      const found = placeFromPoint(await currentPoint());
      if (!found) { setMessage(s.positionOutside); return; }
      if (!found.point) setMessage(s.positionApprox(placeLabel(found, lang)));
      setDraft(found);
      setCity(found.zone);
    } catch {
      setMessage(s.positionDenied);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(2,42,25,0.6)' }}>
      <View accessibilityViewIsModal style={{ maxHeight: '92%', width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
          <Row style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <T style={{ fontSize: 22, fontWeight: '800' }}>{s.placeTitle}</T>
              <T muted style={{ fontSize: 15 }}>{s.placeSub}</T>
            </View>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={s.close} hitSlop={10} style={{ padding: 6 }}>
              <Text style={{ fontSize: 20, color: colors.muted }}>✕</Text>
            </Pressable>
          </Row>
          <Pressable onPress={locate} disabled={busy} accessibilityRole="button"
            style={{ minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}>
            <Row><Icon name="pin" size={20} color={colors.primary} /><T style={{ color: colors.primary, fontWeight: '700' }}>{busy ? s.locating : s.useMyPosition}</T></Row>
          </Pressable>
          {message && <T muted style={{ fontSize: 14 }}>{message}</T>}
          {draft?.point && (
            <Row style={{ flexWrap: 'wrap' }}>
              <Icon name="check" size={16} color={colors.primary} />
              <T style={{ fontSize: 14, color: colors.primary }}>{s.positionSaved}</T>
              <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setDraft({ zone: draft.zone, quarter: draft.quarter })}><T style={{ fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' }}>{s.remove}</T></Pressable>
            </Row>
          )}
          <T style={{ fontWeight: '700' }}>{s.chooseQuarter}</T>
          <Chips value={city} onChange={(z) => { setCity(z as Zone); if (draft?.zone !== z) setDraft(null); }} options={ZONES.map((z) => ({ value: z, label: ZONE_LABELS[z][lang] }))} />
          {city && (
            <View style={{ borderTopWidth: 1, borderTopColor: '#e2ebe5', paddingTop: 14 }}>
              <Chips value={draft?.quarter} onChange={(x) => { setMessage(null); setDraft(withQuarter(draft, city, x)); }}
                options={[...quartersOf(city).map((x) => ({ value: x.id, label: x[lang] })), { value: OTHER_QUARTER, label: s.otherQuarter }]} />
            </View>
          )}
        </ScrollView>
        <View style={{ padding: 20, paddingTop: 12, paddingBottom: 16 + insets.bottom, gap: 8, borderTopWidth: 1, borderTopColor: '#e2ebe5' }}>
          <Button title={s.continueShopping} variant="accent" disabled={!draft} onPress={() => { if (draft) { setPlace(draft); onClose(); } }} />
          <T muted style={{ fontSize: 13 }}>{s.placeNote}</T>
        </View>
      </View>
    </View>
  );
}

/** Lieu choisi, avec accès à la fenêtre de choix. */
export function PlaceBar() {
  const { s, lang } = useI18n();
  const { place } = useShop();
  const open = useContext(Ctx);
  return (
    <Pressable testID="place-bar" accessibilityRole="button" onPress={open} style={({ pressed }) => ({ borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', borderRadius: 14, minHeight: 50, paddingHorizontal: 14, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <Row>
        <Icon name="pin" size={20} color={colors.primary} />
        <T style={{ flex: 1, fontSize: 15, fontWeight: place ? '600' : '400' }}>{place ? placeLabel(place, lang) : s.selectQuarter}</T>
        {place && <T style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>{s.change}</T>}
      </Row>
    </Pressable>
  );
}

let asked = false;
/** Propose la fenêtre une fois par ouverture de l'app, tant que le client n'a pas choisi. */
export function useAskPlaceOnce() {
  const { ready, place } = useShop();
  const open = useContext(Ctx);
  useEffect(() => {
    if (!ready || asked) return;
    asked = true;
    if (!place) open();
  }, [ready, place, open]);
}
