import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../lib/i18n';

function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <Pressable onPress={() => setLang(lang === 'ar' ? 'fr' : 'ar')} hitSlop={12} accessibilityRole="button" style={{ paddingHorizontal: 12 }}>
      <Text style={{ fontSize: 15, textDecorationLine: 'underline' }}>{lang === 'ar' ? 'Français' : 'العربية'}</Text>
    </Pressable>
  );
}

function Nav() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerRight: () => <LangSwitch />, headerTitleStyle: { fontWeight: '700' } }}>
      <Stack.Screen name="index" options={{ title: 'KHEddAR' }} />
      <Stack.Screen name="login" options={{ title: t.login }} />
      <Stack.Screen name="partner" options={{ title: t.myApplications }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <StatusBar style="dark" />
        <Nav />
      </I18nProvider>
    </SafeAreaProvider>
  );
}
