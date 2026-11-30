import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { QrCode } from '../../components/pay';
import { Body, Card, ErrorText, Loading, Notice, Plate, Row, Screen, StatusPill, Subtitle, Title } from '../../components/ui';
import { APP } from '../../config';
import { COVERS, listDocuments, verifyUrl, type Doc } from '../../lib/payments';
import { formatLongDate, todayIso, validityState } from '../../lib/validation';
import { useColors } from '../../theme';

// One digital copy, with its QR code, for roadblocks and tollgates.
export default function DigitalCopy() {
  const { docId } = useLocalSearchParams<{ docId: string }>();
  const c = useColors();
  const [doc, setDoc] = useState<Doc | null | undefined>(undefined);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listDocuments()
      .then((r) => (setDoc(r.docs.find((d) => d.id === docId) ?? null), setOffline(r.offline)))
      .catch(() => setError('We couldn’t open this document. Check your internet and try again.'));
  }, [docId]);

  if (doc === undefined) return error ? <Screen back><ErrorText>{error}</ErrorText></Screen> : <Loading />;
  if (doc === null) return <Screen back><Title>Document not found</Title></Screen>;

  const state = validityState(doc.valid_until, todayIso());

  return (
    <Screen back>
      <Stack.Screen options={{ title: `${doc.title} · ${APP.name}` }} />
      {offline && <Notice tone="warn">You{'’'}re offline. This is the copy saved on this phone.</Notice>}
      {doc.test_mode !== false && (
        <Notice tone="warn">TEST COPY. Made with a test payment, so it is not real insurance or a real licence.</Notice>
      )}
      <Card style={{ alignItems: 'center', gap: 14, borderColor: c.brand }}>
        <Body muted small style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 }}>Digital copy</Body>
        <Title style={{ textAlign: 'center' }}>{doc.title}</Title>
        <Plate plate={doc.plate} big />
        <Body muted>{doc.vehicle}</Body>
        <StatusPill state={state} />
        <QrCode value={verifyUrl(doc.verify_code)} size={240} />
        <Body muted small style={{ textAlign: 'center' }}>
          Scan to check it{'’'}s real. Check code: <Body small style={{ fontWeight: '800' }}>{doc.verify_code}</Body>
        </Body>
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }} wrap>
          <View style={{ gap: 2 }}>
            <Body muted small>Valid from</Body>
            <Body style={{ fontWeight: '700' }}>{formatLongDate(doc.valid_from)}</Body>
          </View>
          <View style={{ gap: 2 }}>
            <Body muted small>Valid until</Body>
            <Body style={{ fontWeight: '700' }}>{formatLongDate(doc.valid_until)}</Body>
          </View>
        </Row>
        <Body muted small>{doc.detail}</Body>
        {doc.cover && <Body muted small>Cover: {COVERS[doc.cover]}</Body>}
      </Card>
      <Card>
        <Subtitle>Paper copy</Subtitle>
        <Body>
          Collection code <Body style={{ fontWeight: '800' }}>{doc.collection_code}</Body>
        </Body>
        <Body muted small>
          {doc.collected_at
            ? `Collected on ${formatLongDate(doc.collected_at.slice(0, 10))}.`
            : 'Show this code at any branch of your insurer to collect the paper copy.'}
        </Body>
      </Card>
      <Body muted small>
        Until ZINARA and the police confirm they accept digital copies, please carry the paper copy too.
      </Body>
    </Screen>
  );
}
