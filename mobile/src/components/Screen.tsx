import React from 'react';
import { View, Text, Pressable, StyleSheet, type ViewStyle, type TextInputProps, TextInput, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = { bg: '#10252a', panel: '#19343a', card: '#214148', border: '#33545a', text: '#ecf5f1',
  muted: '#a4bcb8', accent: '#62d5bd', dark: '#10252a', danger: '#ff9a94', mine: '#17695f' };
export function Screen({ children }: { children: React.ReactNode }) {
  return <SafeAreaView style={styles.screen}>{children}</SafeAreaView>;
}
export function Label({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  return <Text style={[styles.text, muted && styles.muted]}>{children}</Text>;
}
export function Button({ title, onPress, disabled = false, busy = false, danger = false, secondary = false }: {
  title: string; onPress: () => void; disabled?: boolean; busy?: boolean; danger?: boolean; secondary?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }}
    disabled={disabled || busy} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, danger && styles.danger, (pressed || disabled) && { opacity: .65 }]}>
    {busy ? <ActivityIndicator color={colors.dark}/> : <Text style={[styles.buttonText, secondary && { color: colors.text }]}>{title}</Text>}
  </Pressable>;
}
export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={colors.muted} {...props} style={[styles.field, props.style]}/>;
}
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card,style]}>{children}</View>;
}
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  text: { color: colors.text, fontSize: 16 },
  muted: { color: colors.muted, fontSize: 14 },
  button: { backgroundColor: colors.accent, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  secondary: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: '#ffaaa2' },
  buttonText: { color: colors.dark, fontWeight: '700', fontSize: 15 },
  field: { color: colors.text, backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 13, fontSize: 16 },
  card: { backgroundColor: colors.panel, borderColor: colors.border, borderWidth: 1, borderRadius: 18, padding: 16, gap: 12 },
  page: { flexGrow: 1, padding: 20, gap: 16 },
  title: { color: colors.text, fontSize: 29, fontWeight: '700', letterSpacing: -.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { color: colors.danger, fontSize: 14 },
});
