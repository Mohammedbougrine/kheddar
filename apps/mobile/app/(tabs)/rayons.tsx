import { RefreshControl, ScrollView } from 'react-native';
import type { Category } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { CategoryTile, ErrorBox, Loading, useGrid } from '../../components/shop';
import { Row, colors } from '../../components/ui';

export default function Categories() {
  const { cardWidth } = useGrid();
  const { data, error, loading, reload } = useLoad<Category[]>('/categories');
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload} tintColor={colors.primary} />}>
      {error ? <ErrorBox error={error} onRetry={reload} /> : !data ? <Loading /> : (
        <Row style={{ flexWrap: 'wrap', gap: 12, alignItems: 'stretch' }}>
          {data.map((c) => <CategoryTile key={c.slug} c={c} width={cardWidth} height={150} />)}
        </Row>
      )}
    </ScrollView>
  );
}
