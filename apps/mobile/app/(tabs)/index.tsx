import { Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZONE_LABELS, photo } from '@kheddar/shared';
import { useI18n } from '../../lib/i18n';
import { pick, type Category, type MerchantRef, type Product } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { Icon } from '../../components/icons';
import { Logo } from '../../components/logo';
import { Card, CategoryTile, ErrorBox, Loading, ProductWrap, Title, useGrid } from '../../components/shop';
import { PlaceBar, useAskPlaceOnce } from '../../components/place';
import { Row, T, colors } from '../../components/ui';

const HERO_PHOTO = '1635774855717-0aec182f92cc'; // panier de légumes

export default function Home() {
  const { cardWidth } = useGrid();
  const { s, lang, setLang } = useI18n();
  const router = useRouter();
  useAskPlaceOnce();
  const cats = useLoad<Category[]>('/categories');
  const featured = useLoad<Product[]>('/products?featured=true&take=6');
  const promos = useLoad<Product[]>('/products?promo=true&take=6');
  const merchants = useLoad<(MerchantRef & { _count: { products: number } })[]>('/merchants');
  const all = [cats, featured, promos, merchants];
  const failed = all.find((x) => x.error)?.error;
  const reload = () => all.forEach((x) => x.reload());

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.brand }}>
      <View style={{ backgroundColor: colors.brand, paddingHorizontal: 16, paddingBottom: 14, paddingTop: 6, gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Logo size={36} />
          <Pressable onPress={() => setLang(lang === 'ar' ? 'fr' : 'ar')} accessibilityRole="button" hitSlop={10}
            style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 }}>
            <Text style={{ color: '#fff' }}>{lang === 'ar' ? 'Français' : 'العربية'}</Text>
          </Pressable>
        </Row>
        <Pressable onPress={() => router.push('/recherche')} accessibilityRole="search">
          <Row style={{ backgroundColor: '#fff', borderRadius: 14, minHeight: 46, paddingHorizontal: 14 }}>
            <Icon name="search" size={20} color={colors.muted} />
            <T muted>{s.search}</T>
          </Row>
        </Pressable>
      </View>
      <ScrollView style={{ backgroundColor: colors.soft }} contentContainerStyle={{ padding: 16, gap: 22 }}
        refreshControl={<RefreshControl refreshing={all.some((x) => x.loading && x.data)} onRefresh={reload} tintColor={colors.primary} />}>
        <View style={{ backgroundColor: colors.brand, borderRadius: 20, overflow: 'hidden', padding: 18, paddingVertical: 26, gap: 8 }}>
          <Image source={{ uri: photo(HERO_PHOTO, 1200, 700) }} resizeMode="cover" accessible={false} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', opacity: 0.38 }} />
          <T style={{ color: '#fff', fontSize: 23, fontWeight: '800' }}>{s.heroTitle}</T>
          <T style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14 }}>{s.heroSub}</T>
          <T style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{s.perkFree} · {s.perkCod}</T>
        </View>

        <View style={{ gap: 8 }}>
          <T style={{ fontWeight: '600' }}>{s.deliverTo}</T>
          <PlaceBar />
        </View>

        {failed ? <ErrorBox error={failed} onRetry={reload} /> : null}

        {!!cats.data?.length && (
          <View style={{ gap: 10 }}>
            <Title>{s.ourCategories}</Title>
            <Row style={{ flexWrap: 'wrap', gap: 12 }}>
              {cats.data.map((c) => <CategoryTile key={c.slug} c={c} width={cardWidth} height={104} />)}
            </Row>
          </View>
        )}

        {featured.loading && !featured.data ? <Loading /> : null}
        {!!featured.data?.length && <View style={{ gap: 10 }}><Title>{s.seasonal}</Title><ProductWrap products={featured.data} /></View>}
        {!!promos.data?.length && <View style={{ gap: 10 }}><Title>{s.promos}</Title><ProductWrap products={promos.data} /></View>}

        {!!merchants.data?.length && (
          <View style={{ gap: 10 }}>
            <Title>{s.ourMerchants}</Title>
            {merchants.data.map((m) => (
              <Pressable key={m.id} accessibilityRole="link" onPress={() => router.push(`/boutique/${m.id}`)}>
                <Card>
                  <Row style={{ gap: 12 }}>
                    <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: colors.accent, fontSize: 20, fontWeight: '800' }}>{m.displayNameFr[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '700' }}>{pick(lang, m.displayNameFr, m.displayNameAr)}</T>
                      <T muted style={{ fontSize: 13 }}>{ZONE_LABELS[m.zone][lang]} · {m._count.products} {s.products}</T>
                    </View>
                  </Row>
                </Card>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
