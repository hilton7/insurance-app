import { useState } from 'react';
import { Body, Button, Card, ErrorText, Field, Screen, Title } from '../components/ui';
import { friendlyError, useAuth } from '../lib/auth';
import { PASSWORD_RULE, isValidNationalId, normalizeZimPhone, passwordProblem } from '../lib/validation';

type Errors = Partial<Record<'id' | 'name' | 'phone' | 'pw' | 'pw2', string>>;

export default function SignUp() {
  const { signUp } = useAuth();
  const [nationalId, setNationalId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    const next: Errors = {};
    if (!isValidNationalId(nationalId)) next.id = 'Type your ID number as it is on your ID, like 63-2214587 F 42.';
    if (fullName.trim().length < 2) next.name = 'Please type your full name.';
    if (!normalizeZimPhone(phone)) next.phone = 'Type a Zimbabwe mobile number, like 077 123 4567.';
    const pwProblem = passwordProblem(password);
    if (pwProblem) next.pw = pwProblem;
    else if (password !== password2) next.pw2 = 'The two passwords are not the same.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      await signUp({ nationalId, fullName, phone, password });
      // Logged in: the app moves to "My cars" by itself.
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back>
      <Title>Create your account</Title>
      <Body muted>
        Your national ID number is your username. We use your phone number to send reminders and a code if you
        forget your password.
      </Body>
      <Card style={{ gap: 16 }}>
        <Field
          testID="signup-id"
          label="National ID number"
          placeholder="e.g. 63-2214587 F 42"
          autoCapitalize="characters"
          autoCorrect={false}
          value={nationalId}
          onChangeText={setNationalId}
          error={errors.id}
        />
        <Field
          testID="signup-name"
          label="Full name"
          placeholder="As on your ID"
          autoCapitalize="words"
          autoComplete="name"
          value={fullName}
          onChangeText={setFullName}
          error={errors.name}
        />
        <Field
          testID="signup-phone"
          label="Mobile number"
          placeholder="e.g. 077 123 4567"
          keyboardType="phone-pad"
          autoComplete="tel"
          value={phone}
          onChangeText={setPhone}
          error={errors.phone}
        />
        <Field
          testID="signup-password"
          label="Choose a password"
          secureTextEntry
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          hint={PASSWORD_RULE}
          error={errors.pw}
        />
        <Field
          testID="signup-password2"
          label="Type the password again"
          secureTextEntry
          autoComplete="new-password"
          value={password2}
          onChangeText={setPassword2}
          error={errors.pw2}
          onSubmitEditing={submit}
        />
        <ErrorText>{error}</ErrorText>
        <Button testID="signup-submit" label="Create account" onPress={submit} busy={busy} />
      </Card>
    </Screen>
  );
}
