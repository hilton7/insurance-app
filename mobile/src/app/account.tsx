import { useState } from 'react';
import { Body, Button, Card, ErrorText, Field, Notice, Screen, Subtitle, Title } from '../components/ui';
import { APP } from '../config';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { formatNationalId, formatZimPhone, normalizeZimPhone } from '../lib/validation';

export default function Account() {
  const { profile, signOut, refreshProfile } = useAuth();
  const [phone, setPhone] = useState(profile ? formatZimPhone(profile.phone) : '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function savePhone() {
    setSaved(false);
    setError(null);
    const e164 = normalizeZimPhone(phone);
    if (!e164) {
      setError('Type a Zimbabwe mobile number, like 077 123 4567.');
      return;
    }
    if (!profile) return;
    setBusy(true);
    const { error: err } = await supabase.from('profiles').update({ phone: e164 }).eq('id', profile.id);
    setBusy(false);
    if (err) {
      setError('We couldn’t save your number. Please try again.');
      return;
    }
    await refreshProfile();
    setPhone(formatZimPhone(e164));
    setSaved(true);
  }

  return (
    <Screen back>
      <Title>My account</Title>
      <Card>
        <Body muted small>Name</Body>
        <Subtitle>{profile?.full_name ?? ''}</Subtitle>
        <Body muted small>National ID number</Body>
        <Subtitle>{profile ? formatNationalId(profile.national_id) : ''}</Subtitle>
      </Card>
      <Card style={{ gap: 14 }}>
        <Field
          testID="account-phone"
          label="Mobile number"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          hint="We send password reset codes and reminders to this number."
        />
        <ErrorText>{error}</ErrorText>
        {saved && <Notice tone="ok">Saved.</Notice>}
        <Button kind="ghost" label="Save number" onPress={savePhone} busy={busy} />
      </Card>
      <Card>
        <Subtitle>Need help?</Subtitle>
        <Body>WhatsApp {APP.helpWhatsApp}</Body>
        <Body>Call {APP.helpPhone}</Body>
      </Card>
      <Button testID="logout" kind="danger" label="Log out" onPress={signOut} />
    </Screen>
  );
}
