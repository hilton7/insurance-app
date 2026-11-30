import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Body, Button, Card, ErrorText, Loading, Plate, Screen, Subtitle, Title } from '../../components/ui';
import { COVERS, verifyDocument, type Verification } from '../../lib/payments';
import { formatLongDate } from '../../lib/validation';
import { useColors } from '../../theme';

// What a police officer or tollgate sees after scanning a QR code.
// Open to anyone, no login. Shows nothing about the owner.
export default function VerifyResult() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const c = useColors();
  const [result, setResult] = useState<Verification | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    verifyDocument(code ?? '')
      .then(setResult)
      .catch(() => setError('We couldn’t check this code. Check your internet and try again.'));
  }, [code]);

  if (result === undefined) return error ? <Screen back><ErrorText>{error}</ErrorText></Screen> : <Loading />;

  if (result === null) {
    return (
      <Screen back>
        <Card style={{ backgroundColor: c.badSoft, borderColor: c.bad }}>
          <Title testID="verify-result" style={{ color: c.bad }}>Not found</Title>
          <Body>No document has the check code {code}. It may be typed wrong, or the copy may not be genuine.</Body>
        </Card>
        <Button kind="ghost" label="Check another" onPress={() => router.replace('/verify')} />
      </Screen>
    );
  }

  if (result.test) {
    return (
      <Screen back>
        <Card style={{ backgroundColor: c.badSoft, borderColor: c.bad, alignItems: 'center' }}>
          <Title testID="verify-result" style={{ color: c.bad }}>TEST COPY: not valid</Title>
          <Body>
            This was made while the app was being tested, with no real payment. It is not real insurance or a real
            licence.
          </Body>
        </Card>
        <Card>
          <Plate plate={result.plate} big />
          <Subtitle>{result.vehicle}</Subtitle>
          <Body muted small>{result.title}</Body>
        </Card>
        <Button kind="ghost" label="Check another" onPress={() => router.replace('/verify')} />
      </Screen>
    );
  }

  const good = result.valid;
  return (
    <Screen back>
      <Card style={{ backgroundColor: good ? c.okSoft : c.badSoft, borderColor: good ? c.ok : c.bad, alignItems: 'center' }}>
        <Title testID="verify-result" style={{ color: good ? c.ok : c.bad }}>
          {good
            ? '\u2713 Genuine and valid'
            : result.starts_later
              ? `Genuine, but only starts on ${formatLongDate(result.valid_from)}`
              : 'Genuine but EXPIRED'}
        </Title>
        <Body>{result.title}</Body>
      </Card>
      <Card>
        <Plate plate={result.plate} big />
        <Subtitle>{result.vehicle}</Subtitle>
        <Body>
          Valid {formatLongDate(result.valid_from)} to {formatLongDate(result.valid_until)}
        </Body>
        {result.insurer && (
          <Body>
            {result.insurer}
            {result.cover ? ` · ${COVERS[result.cover]}` : ''}
          </Body>
        )}
        <Body muted small>{result.detail}</Body>
      </Card>
      <Button kind="ghost" label="Check another" onPress={() => router.replace('/verify')} />
    </Screen>
  );
}
