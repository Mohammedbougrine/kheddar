import { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useI18n } from '../lib/i18n';
import type { Product } from '../lib/shop';
import { useLoad } from '../lib/use-load';
import { ProductList } from '../components/shop';
import { colors } from '../components/ui';

export default function Search() {
  const { s, rtl } = useI18n();
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  // Recherche pendant la frappe, après une courte pause.
  useEffect(() => { const i = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(i); }, [text]);
  const { data, error, loading, reload } = useLoad<Product[]>(q.length >= 2 ? `/products?q=${encodeURIComponent(q)}` : null);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <TextInput autoFocus value={text} onChangeText={setText} onSubmitEditing={() => setQ(text.trim())} returnKeyType="search" autoCorrect={false}
          placeholder={s.searchHint} placeholderTextColor={colors.muted} accessibilityLabel={s.search}
          style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border, borderRadius: 14, minHeight: 48, paddingHorizontal: 14, fontSize: 16, textAlign: rtl ? 'right' : 'left' }} />
      </View>
      {q.length >= 2 && <ProductList products={data} error={error} loading={loading} onReload={reload} />}
    </View>
  );
}
