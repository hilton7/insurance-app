import { router } from 'expo-router';
import { useState } from 'react';
import { Body, Button, Card, Field, Screen, Title } from '../../components/ui';

// For police, tollgate staff or anyone checking a digital copy by typing its code.
export default function VerifyStart() {
  const [code, setCode] = useState('');
  return (
    <Screen back>
      <Title>Check a document</Title>
      <Body muted>Scan the QR code on a digital copy, or type the check code printed under it.</Body>
      <Card style={{ gap: 14 }}>
        <Field testID="verify-code" label="Check code" autoCapitalize="characters" autoCorrect={false} value={code} onChangeText={setCode} />
        <Button
          testID="verify-submit"
          label="Check"
          disabled={code.trim().length < 6}
          onPress={() => router.push({ pathname: '/verify/[code]', params: { code: code.trim().toUpperCase() } })}
        />
      </Card>
    </Screen>
  );
}
