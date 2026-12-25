import { Stack, useLocalSearchParams } from 'expo-router';
import { useI18n } from '../../lib/i18n';
import { pick, type Category, type Product } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { ProductList } from '../../components/shop';

export default function CategoryPage() {
  const { lang } = useI18n();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, loading, reload } = useLoad<Product[]>(`/products?category=${encodeURIComponent(slug)}`);
  const cat = useLoad<Category[]>('/categories').data?.find((c) => c.slug === slug);
  return (
    <>
      <Stack.Screen options={{ title: cat ? pick(lang, cat.nameFr, cat.nameAr) : '' }} />
      <ProductList products={data} error={error} loading={loading} onReload={reload} />
    </>
  );
}
