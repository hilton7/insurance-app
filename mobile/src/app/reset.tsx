import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Body, Button, Card, ErrorText, Field, Notice, Screen, Title } from '../components/ui';
import { friendlyError, resetPasswordWithCode } from '../lib/auth';
import { PASSWORD_RULE, passwordProblem } from '../lib/validation';

export default function Reset() {
  const { id, phone } = useLocalSearchParams<{ id?: string; phone?: string }>();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Type the 6-digit code from the SMS.');
      return;
    }
    const problem = passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await resetPasswordWithCode(id ?? '', code, password);
      setDone(true);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  if (!id) {
    return (
      <Screen back>
        <Title>Reset your password</Title>
        <Button label="Start again" onPress={() => router.replace('/forgot')} />
      </Screen>
    );
  }

  if (done) {
    return (
      <Screen>
        <Notice tone="ok">Your password has been changed.</Notice>
        <Title>Password changed</Title>
        <Body muted>You can now log in with your new password.</Body>
        <Button testID="reset-done" label="Back to log in" onPress={() => router.dismissTo('/login')} />
      </Screen>
    );
  }

  return (
    <Screen back>
      <Title>Enter the code</Title>
      <Body muted>
        We sent a 6-digit code to {phone ? phone : 'the phone number on your account'}. It works for 15 minutes.
      </Body>
      <Card style={{ gap: 16 }}>
        <Field
          testID="reset-code"
          label="6-digit code"
          keyboardType="number-pad"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChangeText={setCode}
        />
        <Field
          testID="reset-password"
          label="New password"
          secureTextEntry
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          hint={PASSWORD_RULE}
          onSubmitEditing={submit}
        />
        <ErrorText>{error}</ErrorText>
        <Button testID="reset-submit" label="Save new password" onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}
