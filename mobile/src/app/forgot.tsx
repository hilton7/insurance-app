import { router } from 'expo-router';
import { useState } from 'react';
import { Body, Button, Card, ErrorText, Field, Screen, Title } from '../components/ui';
import { friendlyError, requestPasswordReset } from '../lib/auth';
import { isValidNationalId, normalizeNationalId } from '../lib/validation';

export default function Forgot() {
  const [nationalId, setNationalId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    if (!isValidNationalId(nationalId)) {
      setError('Please type your national ID number, like 63-2214587 F 42.');
      return;
    }
    setBusy(true);
    try {
      const phone = await requestPasswordReset(nationalId);
      router.push({ pathname: '/reset', params: { id: normalizeNationalId(nationalId), phone } });
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back>
      <Title>Reset your password</Title>
      <Body muted>Type your ID number. We{'’'}ll send a 6-digit code by SMS to the phone number on your account.</Body>
      <Card style={{ gap: 16 }}>
        <Field
          testID="forgot-id"
          label="National ID number"
          placeholder="e.g. 63-2214587 F 42"
          autoCapitalize="characters"
          autoCorrect={false}
          value={nationalId}
          onChangeText={setNationalId}
          onSubmitEditing={submit}
        />
        <ErrorText>{error}</ErrorText>
        <Button testID="forgot-submit" label="Send code" onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}
