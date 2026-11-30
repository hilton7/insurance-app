import { router } from 'expo-router';
import { forwardRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { APP } from '../config';
import { formatPlate, type ValidityState } from '../lib/validation';
import { fonts, radius, useColors } from '../theme';

// ---------- Page layout ----------

type ScreenProps = {
  children: ReactNode;
  /** "narrow" for forms, "wide" for lists that can spread out on a PC. */
  width?: 'narrow' | 'wide';
  /** Show a back arrow in the top bar. */
  back?: boolean;
  /** Things on the right of the top bar (e.g. the account menu). */
  right?: ReactNode;
  /** Hide the top bar completely (used by the login page). */
  bare?: boolean;
};

export function Screen({ children, width = 'narrow', back, right, bare }: ScreenProps) {
  const c = useColors();
  const maxWidth = width === 'wide' ? 1120 : 560;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      {!bare && <TopBar back={back} right={right} />}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 20, paddingBottom: 48 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ width: '100%', maxWidth, alignSelf: 'center', gap: 16 }}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function TopBar({ back, right }: { back?: boolean; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.topBar, { backgroundColor: c.surface, borderBottomColor: c.line }]}>
      <View style={styles.topBarInner}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
          {back && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={({ pressed }) => [styles.backBtn, { backgroundColor: pressed ? c.brandSoft : 'transparent' }]}
              hitSlop={8}
            >
              <Text style={{ fontSize: 22, color: c.fg }}>{'←'}</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="link" onPress={() => router.replace('/')}>
            <Text style={[styles.brand, { color: c.brand, fontFamily: fonts.display }]}>{APP.name}</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View>
      </View>
    </View>
  );
}

// ---------- Text ----------

export function Title({ children, style, testID }: { children: ReactNode; style?: StyleProp<TextStyle>; testID?: string }) {
  const c = useColors();
  return (
    <Text testID={testID} accessibilityRole="header" style={[styles.title, { color: c.fg, fontFamily: fonts.display }, style]}>
      {children}
    </Text>
  );
}

export function Subtitle({ children }: { children: ReactNode }) {
  const c = useColors();
  return <Text style={[styles.h3, { color: c.fg, fontFamily: fonts.display }]}>{children}</Text>;
}

export function Body({ children, muted, small, style, testID }: { children: ReactNode; muted?: boolean; small?: boolean; style?: StyleProp<TextStyle>; testID?: string }) {
  const c = useColors();
  return (
    <Text testID={testID} style={[{ color: muted ? c.muted : c.fg, fontSize: small ? 13 : 15, lineHeight: small ? 18 : 22, fontFamily: fonts.body }, style]}>
      {children}
    </Text>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  const c = useColors();
  if (!children) return null;
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: c.badSoft, borderColor: c.bad }]}>
      <Text style={{ color: c.bad, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'ok' | 'warn' }) {
  const c = useColors();
  const bg = tone === 'ok' ? c.okSoft : tone === 'warn' ? c.warnSoft : c.brandSoft;
  const fg = tone === 'ok' ? c.ok : tone === 'warn' ? c.warn : c.fg;
  return (
    <View style={[styles.notice, { backgroundColor: bg, borderColor: 'transparent' }]}>
      <Text style={{ color: fg, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

// ---------- Buttons ----------

type ButtonProps = {
  label: string;
  onPress?: () => void;
  kind?: 'primary' | 'ghost' | 'accent' | 'link' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({ label, onPress, kind = 'primary', busy, disabled, style, testID }: ButtonProps) {
  const c = useColors();
  const off = disabled || busy;
  const bg =
    kind === 'primary' ? c.brand : kind === 'accent' ? c.coral : kind === 'danger' ? c.bad : 'transparent';
  const fg =
    kind === 'primary' ? c.brandInk : kind === 'accent' ? c.coralInk : kind === 'danger' ? '#FFFFFF' : c.brand;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      onPress={off ? undefined : onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        kind === 'link' ? styles.linkBtn : styles.btn,
        {
          backgroundColor: bg,
          borderColor: kind === 'ghost' ? c.line : 'transparent',
          opacity: off ? 0.55 : pressed ? 0.8 : hovered ? 0.92 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={{ color: fg, fontWeight: '700', fontSize: 16, textAlign: 'center' }}>{label}</Text>
      )}
    </Pressable>
  );
}

// ---------- Form fields ----------

type FieldProps = TextInputProps & { label: string; hint?: string; error?: string | null };

export const Field = forwardRef<TextInputInstance, FieldProps>(function Field({ label, hint, error, style, ...input }, ref) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 0 }}>
      <Text style={{ color: c.fg, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        {...input}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          styles.input,
          { color: c.fg, backgroundColor: c.surface, borderColor: error ? c.bad : focused ? c.brand : c.line },
          style,
        ]}
      />
      {error ? (
        <Text style={{ color: c.bad, fontSize: 13 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ color: c.muted, fontSize: 13 }}>{hint}</Text>
      ) : null}
    </View>
  );
});

export function Row({ children, gap = 12, wrap, style }: { children: ReactNode; gap?: number; wrap?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', gap, flexWrap: wrap ? 'wrap' : 'nowrap', alignItems: 'flex-start' }, style]}>{children}</View>;
}

// ---------- Cards and badges ----------

export function Card({ children, style, onPress, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; testID?: string }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.surface, borderColor: c.line }, style];
  if (!onPress) return <View testID={testID} style={base}>{children}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        base,
        { borderColor: hovered || pressed ? c.brand : c.line, transform: [{ scale: pressed ? 0.99 : 1 }] },
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Plate({ plate, big }: { plate: string; big?: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.plate, { backgroundColor: c.plate }, big && { paddingHorizontal: 14, paddingVertical: 6 }]}>
      <Text style={{ color: c.plateInk, fontWeight: '800', letterSpacing: 1.5, fontSize: big ? 22 : 15 }}>
        {formatPlate(plate)}
      </Text>
    </View>
  );
}

const PILL_TEXT: Record<ValidityState, string> = {
  valid: 'Valid',
  soon: 'Due soon',
  expired: 'Expired',
  unknown: 'Not known',
};

export function StatusPill({ state }: { state: ValidityState }) {
  const c = useColors();
  const colors: Record<ValidityState, [string, string]> = {
    valid: [c.okSoft, c.ok],
    soon: [c.warnSoft, c.warn],
    expired: [c.badSoft, c.bad],
    unknown: [c.brandSoft, c.muted],
  };
  const [bg, fg] = colors[state];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontWeight: '700', fontSize: 12 }}>{PILL_TEXT[state]}</Text>
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg, padding: 32 }}>
      <ActivityIndicator size="large" color={c.brand} />
    </View>
  );
}

/** Lays cards out in 1, 2 or 3 columns depending on screen width. */
export function Grid({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const columns = width >= 1100 ? 3 : width >= 700 ? 2 : 1;
  const items = Array.isArray(children) ? children : [children];
  if (columns === 1) return <View style={{ gap: 16 }}>{items}</View>;
  const basis = columns === 3 ? '31.5%' : '48.5%';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
      {items.map((child, i) => (
        <View key={i} style={{ flexBasis: basis, flexGrow: 0, flexShrink: 0 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { borderBottomWidth: StyleSheet.hairlineWidth },
  topBarInner: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: 16,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4, lineHeight: 32 },
  h3: { fontSize: 18, fontWeight: '700', lineHeight: 24 },
  notice: { padding: 12, borderRadius: radius.md, borderWidth: 1 },
  btn: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  linkBtn: { minHeight: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  input: {
    minHeight: 50,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    fontSize: 16,
  },
  card: {
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: 16,
    gap: 10,
    shadowColor: '#121A33',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  plate: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1.5,
    borderColor: '#111111',
  },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
});
