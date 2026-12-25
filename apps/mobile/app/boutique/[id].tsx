import { Stack, useLocalSearchParams } from 'expo-router';
import { ZONE_LABELS } from '@kheddar/shared';
import { useI18n } from '../../lib/i18n';
import { pick, type MerchantRef, type Product } from '../../lib/shop';
import { useLoad } from '../../lib/use-load';
import { ProductList } from '../../components/shop';
import { T } from '../../components/ui';

export default function MerchantPage() {
  const { s, lang } = useI18n();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, loading, reload } = useLoad<Product[]>(`/products?merchant=${encodeURIComponent(id)}`);
  const m = useLoad<MerchantRef[]>('/merchants').data?.find((x) => x.id === id);
  return (
    <>
      <Stack.Screen options={{ title: m ? pick(lang, m.displayNameFr, m.displayNameAr) : '' }} />
      <ProductList products={data} error={error} loading={loading} onReload={reload}
        header={m && data ? <T muted>{ZONE_LABELS[m.zone][lang]} · {data.length} {s.products}</T> : undefined} />
    </>
  );
}
