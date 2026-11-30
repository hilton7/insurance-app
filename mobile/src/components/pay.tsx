import QRCode from 'qrcode/lib/core/qrcode';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { money, TERMS, type Item, type Term } from '../lib/payments';
import { formatLongDate } from '../lib/validation';
import { radius, useColors } from '../theme';
import { Body, Card } from './ui';

// ---------- A row of choices (like radio buttons) ----------

export function Choice<T extends string | number>({
  options,
  value,
  onChange,
  label,
  testID,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
  testID?: string;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            testID={testID ? `${testID}-${o.value}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={({ pressed }) => ({
              paddingHorizontal: 14,
              minHeight: 44,
              justifyContent: 'center',
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: on ? c.brand : c.line,
              backgroundColor: on ? c.brand : pressed ? c.brandSoft : c.surface,
              flexGrow: 1,
            })}
          >
            <Text style={{ color: on ? c.brandInk : c.fg, fontWeight: '700', textAlign: 'center' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TermPicker({ value, onChange }: { value: Term; onChange: (t: Term) => void }) {
  return (
    <Choice
      label="How long for"
      testID="term"
      value={value}
      onChange={onChange}
      options={TERMS.map((t) => ({ value: t, label: `${t} months` }))}
    />
  );
}

// ---------- A tick box ----------

export function Check({ checked, onChange, title, text, testID }: { checked: boolean; onChange: (v: boolean) => void; title: string; text?: string; testID?: string }) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: checked ? c.brand : c.line, backgroundColor: c.surface }}
    >
      <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: checked ? c.brand : c.muted, backgroundColor: checked ? c.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
        {checked && <Text style={{ color: c.brandInk, fontWeight: '900', fontSize: 14 }}>{'✓'}</Text>}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.fg, fontWeight: '700', fontSize: 15 }}>{title}</Text>
        {text ? <Text style={{ color: c.muted, fontSize: 13 }}>{text}</Text> : null}
      </View>
    </Pressable>
  );
}

// ---------- The list of things being paid for, with the total ----------

export function ItemsBox({ items, total, loading }: { items: Item[]; total: number; loading?: boolean }) {
  const c = useColors();
  return (
    <Card style={{ opacity: loading ? 0.5 : 1 }}>
      {items.map((i, idx) => (
        <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: c.line }}>
          <View style={{ flex: 1 }}>
            <Body style={{ fontWeight: '600' }}>{i.label}</Body>
            <Body muted small>
              {i.detail}
              {i.until ? ` · until ${formatLongDate(i.until)}` : ''}
            </Body>
          </View>
          <Body style={{ fontWeight: '700' }}>{money(i.amount)}</Body>
        </View>
      ))}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Body style={{ fontWeight: '800', fontSize: 17 }}>Total</Body>
        <Text testID="total" style={{ color: c.fg, fontWeight: '800', fontSize: 20 }}>
          {money(total)}
        </Text>
      </View>
    </Card>
  );
}

// ---------- Insurer badge ----------

export function InsurerBadge({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: size * 0.45 }}>{name[0]}</Text>
    </View>
  );
}

// ---------- QR code ----------
// Drawn with plain boxes, so it works the same on Android, iPhone and the web
// with nothing extra to install. Dark runs in each row are merged into one box.

export function QrCode({ value, size = 220 }: { value: string; size?: number }) {
  const rows = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const n: number = qr.modules.size;
    const data: Uint8Array = qr.modules.data;
    const out: { y: number; runs: [number, number][] }[] = [];
    for (let y = 0; y < n; y++) {
      const runs: [number, number][] = [];
      let x = 0;
      while (x < n) {
        if (data[y * n + x]) {
          const start = x;
          while (x < n && data[y * n + x]) x++;
          runs.push([start, x - start]);
        } else x++;
      }
      out.push({ y, runs });
    }
    return { n, out };
  }, [value]);
  const quiet = 4;
  const cell = Math.floor(size / (rows.n + quiet * 2));
  const inner = cell * rows.n;
  const pad = cell * quiet;
  return (
    <View
      accessible
      accessibilityLabel="QR code to check this document"
      style={{ width: inner + pad * 2, height: inner + pad * 2, backgroundColor: '#FFFFFF', padding: pad, borderRadius: 8 }}
    >
      <View style={{ width: inner, height: inner }}>
        {rows.out.map(({ y, runs }) =>
          runs.map(([x, w]) => (
            <View key={`${y}-${x}`} style={{ position: 'absolute', left: x * cell, top: y * cell, width: w * cell, height: cell, backgroundColor: '#0B1020' }} />
          )),
        )}
      </View>
    </View>
  );
}
