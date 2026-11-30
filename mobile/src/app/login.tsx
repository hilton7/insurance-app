import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View, type TextInputInstance } from 'react-native';
import { Button, Card, ErrorText, Field, Row, Screen, Title } from '../components/ui';
import { APP } from '../config';
import { friendlyError, useAuth } from '../lib/auth';
import { isValidNationalId } from '../lib/validation';
import { fonts, useColors, useIsWide } from '../theme';

export default function Login() {
  const { signIn } = useAuth();
  const wide = useIsWide();
  const [nationalId, setNationalId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    setError(null);
    if (!isValidNationalId(nationalId)) {
      setError('Please type your national ID number, like 63-2214587 F 42.');
      return;
    }
    if (!password) {
      setError('Please type your password.');
      return;
    }
    setBusy(true);
    try {
      await signIn(nationalId, password);
      // The app moves to "My cars" by itself once logged in.
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <Card style={{ gap: 16, padding: wide ? 28 : 16 }}>
      <Title>Log in</Title>
      <Field
        testID="login-id"
        label="National ID number"
        placeholder="e.g. 63-2214587 F 42"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username"
        value={nationalId}
        onChangeText={setNationalId}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        testID="login-password"
        label="Password"
        secureTextEntry
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
      <Button testID="login-submit" label="Log in" onPress={submit} busy={busy} />
      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }} wrap>
        <Button kind="link" label="Forgot password?" onPress={() => router.push('/forgot')} />
        <Button kind="link" label="Create account" onPress={() => router.push('/signup')} />
      </Row>
      <Button kind="link" label="Police or tollgate? Check a document" onPress={() => router.push('/verify')} />
    </Card>
  );

  return (
    <Screen bare width="wide">
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 32 : 16, alignItems: wide ? 'center' : 'stretch', minHeight: wide ? 560 : undefined }}>
        <Welcome wide={wide} />
        <View style={{ flex: wide ? 1 : undefined, maxWidth: wide ? 460 : undefined }}>{form}</View>
      </View>
    </Screen>
  );
}

function Welcome({ wide }: { wide: boolean }) {
  const c = useColors();
  return (
    <View style={{ flex: wide ? 1.2 : undefined, backgroundColor: c.brand, borderRadius: 20, padding: wide ? 40 : 20, gap: 12 }}>
      <Text style={{ color: c.brandInk, opacity: 0.85, fontWeight: '700', fontSize: 13, letterSpacing: 1, textTransform: 'uppercase' }}>
        Motor insurance + ZINARA
      </Text>
      <Text accessibilityRole="header" style={{ color: c.brandInk, fontSize: wide ? 40 : 28, fontWeight: '800', lineHeight: wide ? 46 : 34, fontFamily: fonts.display }}>
        Welcome to {APP.name}
      </Text>
      <Text style={{ color: c.brandInk, fontSize: wide ? 18 : 16, lineHeight: wide ? 26 : 22 }}>{APP.tagline}</Text>
      {wide && (
        <View style={{ gap: 10, marginTop: 12 }}>
          {[
            'Log in with your national ID number',
            'Keep all your cars in one place',
            'Digital copies with a QR code for roadblocks',
            'Compare insurers and renew in minutes',
          ].map((t) => (
            <Text key={t} style={{ color: c.brandInk, fontSize: 16 }}>
              {'✓'}  {t}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
