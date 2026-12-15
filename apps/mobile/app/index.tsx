import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../lib/i18n';
import { token } from '../lib/api';
import { Button, T, colors } from '../components/ui';
import { LogoMark, Wordmark } from '../components/logo';

/** Accueil (écran vert de la maquette) : livreur, commerçant ; le catalogue client arrive au lot 2. */
export default function Home() {
  const { t, lang, setLang } = useI18n();
  const router = useRouter();
  const go = async (kind: 'MERCHANT' | 'COURIER') => {
    if (await token.get()) router.push({ pathname: '/partner', params: { kind } });
    else router.push({ pathname: '/login', params: { next: kind } });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.brand }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24 }}>
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable onPress={() => setLang(lang === 'ar' ? 'fr' : 'ar')} accessibilityRole="button"
            style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
            <Text style={{ color: '#fff' }}>{lang === 'ar' ? 'Français' : 'العربية'}</Text>
          </Pressable>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 40 }}>
          <LogoMark size={112} />
          <Wordmark size={40} />
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 15 }}>{t.slogan}</Text>
        </View>
        <View style={{ gap: 6, marginBottom: 20 }}>
          <T style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>{t.heroTitle}</T>
          <T style={{ color: 'rgba(255,255,255,0.8)' }}>{t.tagline}</T>
          <T style={{ color: colors.accent, fontSize: 14 }}>{t.zones} · {t.cod}</T>
        </View>
        <View style={{ gap: 12 }}>
          <Button title={t.newCourier} variant="accent" onPress={() => go('COURIER')} />
          <Button title={t.newMerchant} variant="secondary" onPress={() => go('MERCHANT')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
