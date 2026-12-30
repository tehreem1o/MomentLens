import React from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput } from 'react-native';

// Theme from the Schedule, Login and Create account designs: warm cream, dark ink,
// terracotta accent, serif titles and small monospace labels. Edit colours here only.
export const colors = {
  primary: '#A8601F',   // terracotta: main buttons and links
  danger: '#A33B2A',    // errors
  text: '#2B2722',      // ink
  muted: '#6D6963',     // secondary text
  label: '#948F89',     // small uppercase labels
  bg: '#F3EEE6',        // cream screen background
  card: '#FFFFFF',
  border: '#E4DCCE',
  disabled: '#D9C6AE',
};

// Built-in fonts only (no font files to install). Serif for titles, monospace for labels.
export const fonts = {
  serif: Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' }),
  mono: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
};

export function Button({ title, onPress, variant = 'primary', disabled = false }) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : colors.card;
  const fg = variant === 'secondary' ? colors.text : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        { backgroundColor: disabled ? colors.disabled : bg, borderColor: variant === 'secondary' ? colors.border : bg },
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Field(props) {
  return <TextInput placeholderTextColor={colors.label} style={styles.input} {...props} />;
}

export function ErrorText({ children }) {
  return children ? <Text style={styles.error}>{children}</Text> : null;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  container: { padding: 20, gap: 12, backgroundColor: colors.bg, flexGrow: 1 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: colors.border, gap: 8 },
  // Small uppercase monospace label, e.g. "EMAIL" above a field
  label: { fontFamily: fonts.mono, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.label },
  title: { fontFamily: fonts.serif, fontSize: 30, color: colors.text },
  h2: { fontSize: 17, fontWeight: '600', color: colors.text },
  text: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14,
    backgroundColor: colors.card, color: colors.text, fontSize: 16,
  },
  error: { color: colors.danger, fontSize: 14 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  button: { paddingVertical: 15, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', borderWidth: 1 },
  buttonSecondary: { borderWidth: 1 },
  buttonText: { fontWeight: '600', fontSize: 16 },
  chip: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
});
