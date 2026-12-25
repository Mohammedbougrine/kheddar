import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '../../components/icons';
import { colors } from '../../components/ui';
import { useI18n } from '../../lib/i18n';
import { cartCount, useShop } from '../../lib/shop';

// En arabe l'ordre des onglets est inversé : l'accueil reste l'écran de départ.
export const unstable_settings = { initialRouteName: 'index' };

export default function TabsLayout() {
  const { s, rtl } = useI18n();
  const { cart } = useShop();
  const insets = useSafeAreaInsets();
  const count = cartCount(cart);
  const icon = (name: IconName) => ({ color }: { color: unknown }) => <Icon name={name} color={color as string} />;
  const tabs = [
    <Tabs.Screen key="index" name="index" options={{ title: s.home, headerShown: false, tabBarIcon: icon('home') }} />,
    <Tabs.Screen key="rayons" name="rayons" options={{ title: s.categories, tabBarIcon: icon('grid') }} />,
    <Tabs.Screen key="panier" name="panier" options={{ title: s.cart, tabBarIcon: icon('cart'), tabBarBadge: count || undefined, tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.text } }} />,
    <Tabs.Screen key="commandes" name="commandes" options={{ title: s.orders, tabBarIcon: icon('orders') }} />,
    <Tabs.Screen key="compte" name="compte" options={{ title: s.account, tabBarIcon: icon('user') }} />,
  ];
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: colors.brand }, headerTintColor: '#fff', headerTitleStyle: { fontWeight: '700' }, headerTitleAlign: 'center', sceneStyle: { backgroundColor: colors.soft }, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted, tabBarStyle: { height: 60 + insets.bottom }, tabBarLabelStyle: { fontSize: 11, lineHeight: 15 } }}>
      {rtl ? tabs.reverse() : tabs}
    </Tabs>
  );
}
