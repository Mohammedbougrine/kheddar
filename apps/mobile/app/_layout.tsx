import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { I18nManager, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../lib/i18n';
import { companyText } from '@kheddar/shared';
import { ShopProvider } from '../lib/shop';

// L'app gère elle-même le sens de lecture selon la langue choisie. Sans cela, un téléphone réglé
// en arabe inverserait les écrans une seconde fois (app.json couvre les versions compilées, ceci Expo Go).
if (Platform.OS !== 'web') I18nManager.allowRTL(false);

// Un écran ouvert directement par un lien garde un retour vers les onglets.
export const unstable_settings = { initialRouteName: '(tabs)' };

function Nav() {
  const { t, s, lang } = useI18n();
  return (
    <Stack screenOptions={{ headerTitleStyle: { fontWeight: '700' }, headerStyle: { backgroundColor: '#033c24' }, headerTintColor: '#fff', headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: '#f2f8f4' } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="rayon/[slug]" options={{ title: '' }} />
      <Stack.Screen name="boutique/[id]" options={{ title: '' }} />
      <Stack.Screen name="produit/[id]" options={{ title: '' }} />
      <Stack.Screen name="recherche" options={{ title: s.search }} />
      <Stack.Screen name="commande" options={{ title: s.checkoutTitle }} />
      <Stack.Screen name="commandes/[id]" options={{ title: s.orderNo }} />
      <Stack.Screen name="login" options={{ title: t.login }} />
      <Stack.Screen name="entreprise" options={{ title: companyText(lang).title }} />
      <Stack.Screen name="partner" options={{ title: t.myApplications }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <ShopProvider>
          <StatusBar style="light" />
          <Nav />
        </ShopProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
