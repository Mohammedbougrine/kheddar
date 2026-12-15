import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../lib/i18n';

function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <Pressable onPress={() => setLang(lang === 'ar' ? 'fr' : 'ar')} hitSlop={12} accessibilityRole="button" style={{ paddingHorizontal: 12 }}>
      <Text style={{ fontSize: 14, color: '#fff', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>{lang === 'ar' ? 'Français' : 'العربية'}</Text>
    </Pressable>
  );
}

function Nav() {
  const { t } = useI18n();
  return (
    <Stack screenOptions={{ headerRight: () => <LangSwitch />, headerTitleStyle: { fontWeight: '700' }, headerStyle: { backgroundColor: '#033c24' }, headerTintColor: '#fff', contentStyle: { backgroundColor: '#f2f8f4' } }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: t.login }} />
      <Stack.Screen name="partner" options={{ title: t.myApplications }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <StatusBar style="light" />
        <Nav />
      </I18nProvider>
    </SafeAreaProvider>
  );
}
