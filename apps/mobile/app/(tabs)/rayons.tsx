import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useI18n } from '../../lib/i18n';
import { pick, type Category } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { ErrorBox, Loading, useGrid } from '../../components/shop';
import { Row, T, colors } from '../../components/ui';

export default function Categories() {
  const { s, lang } = useI18n();
  const router = useRouter();
  const { cardWidth } = useGrid();
  const { data, error, loading, reload } = useLoad<Category[]>('/categories');
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor={colors.primary} />}>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Loading /> : (
        <Row style={{ flexWrap: 'wrap', gap: 12, alignItems: 'stretch' }}>
          {data.map((c) => (
            <Pressable key={c.slug} accessibilityRole="link" onPress={() => router.push(`/rayon/${c.slug}`)} style={{ width: cardWidth, backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 8 }}>
              <T style={{ fontSize: 36 }}>{c.emoji ?? '🛒'}</T>
              <View>
                <T style={{ fontWeight: '700' }}>{pick(lang, c.nameFr, c.nameAr)}</T>
                <T muted style={{ fontSize: 13 }}>{c._count?.products ?? 0} {s.products}</T>
              </View>
            </Pressable>
          ))}
        </Row>
      )}
    </ScrollView>
  );
}
