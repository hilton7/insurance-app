import { router } from 'expo-router';
import { Pressable, Text } from 'react-native';
import { useAuth } from '../lib/auth';
import { useColors, useIsWide } from '../theme';

/** Top-right button showing who is logged in. Opens "My account". */
export function AccountButton() {
  const c = useColors();
  const wide = useIsWide();
  const { profile } = useAuth();
  const first = profile?.full_name.split(' ')[0] ?? '';
  const initial = (first[0] ?? '?').toUpperCase();
  return (
    <Pressable
      testID="account-button"
      accessibilityRole="button"
      accessibilityLabel="My account"
      onPress={() => router.push('/account')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 6,
        paddingHorizontal: 8,
        borderRadius: 999,
        backgroundColor: pressed ? c.brandSoft : 'transparent',
      })}
    >
      {wide && first ? <Text style={{ color: c.fg, fontWeight: '600' }}>{first}</Text> : null}
      <Text
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: c.brandSoft,
          color: c.brand,
          textAlign: 'center',
          lineHeight: 34,
          fontWeight: '800',
          overflow: 'hidden',
        }}
      >
        {initial}
      </Text>
    </Pressable>
  );
}
