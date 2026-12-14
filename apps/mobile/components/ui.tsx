import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useI18n } from '../lib/i18n';

export const colors = { primary: '#047857', danger: '#b91c1c', border: '#cbd5e1', muted: '#64748b', text: '#0f172a', bg: '#ffffff' };

export function T({ children, style, muted }: { children: ReactNode; style?: object; muted?: boolean }) {
  const { rtl } = useI18n();
  return <Text style={[{ color: muted ? colors.muted : colors.text, fontSize: 16, textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' }, style]}>{children}</Text>;
}

export function Button({ title, onPress, variant = 'primary', disabled, busy }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; disabled?: boolean; busy?: boolean }) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : '#fff';
  const fg = variant === 'secondary' ? colors.text : '#fff';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled || busy}
      style={({ pressed }) => ({ backgroundColor: bg, borderWidth: variant === 'secondary' ? 1 : 0, borderColor: colors.border, borderRadius: 10, minHeight: 48, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center', opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontSize: 16, fontWeight: '600' }}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  const { rtl } = useI18n();
  return (
    <View style={{ gap: 4 }}>
      <T style={{ fontSize: 14 }} muted>{label}</T>
      <TextInput placeholderTextColor={colors.muted} {...p}
        style={[{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, minHeight: 48, paddingHorizontal: 12, fontSize: 16, textAlign: rtl ? 'right' : 'left', backgroundColor: p.editable === false ? '#f1f5f9' : '#fff' }, p.style]} />
    </View>
  );
}

const BADGE: Record<string, [string, string]> = {
  DRAFT: ['#f1f5f9', '#334155'], SUBMITTED: ['#e0f2fe', '#075985'], UNDER_REVIEW: ['#fef3c7', '#92400e'],
  NEEDS_CORRECTION: ['#ffedd5', '#9a3412'], APPROVED: ['#d1fae5', '#065f46'], REJECTED: ['#fee2e2', '#991b1b'],
  SUSPENDED: ['#fee2e2', '#991b1b'], CLOSED: ['#f1f5f9', '#64748b'],
};

export function Badge({ status, label }: { status: string; label: string }) {
  const [bg, fg] = BADGE[status] ?? BADGE.DRAFT;
  return <Text style={{ backgroundColor: bg, color: fg, paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999, fontSize: 12, overflow: 'hidden' }}>{label}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: object }) {
  const { rtl } = useI18n();
  return <View style={[{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? <T style={{ color: colors.danger, fontSize: 14 }}>{error}</T> : null;
}
