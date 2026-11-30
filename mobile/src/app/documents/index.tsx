import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Body, Card, ErrorText, Grid, Loading, Notice, Plate, Row, Screen, StatusPill, Subtitle, Title } from '../../components/ui';
import { listDocuments, type Doc } from '../../lib/payments';
import { formatLongDate, todayIso, validityState } from '../../lib/validation';

// All digital copies, or just one car's (?car=<id>).
export default function Documents() {
  const { car } = useLocalSearchParams<{ car?: string }>();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      listDocuments()
        .then((r) => (setDocs(r.docs), setOffline(r.offline)))
        .catch(() => setError('We couldn’t load your documents. Check your internet and try again.'));
    }, []),
  );

  const shown = (docs ?? []).filter((d) => !car || d.car_id === car);
  const today = todayIso();

  return (
    <Screen back width="wide">
      <Title>{car && shown[0] ? `Documents for ${shown[0].plate.replace(/([A-Z])(?=\d)/, '$1 ')}` : 'My documents'}</Title>
      {offline && <Notice tone="warn">You{'’'}re offline. These are the copies saved on this phone.</Notice>}
      <ErrorText>{error}</ErrorText>
      {docs === null && !error ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <Subtitle>Nothing here yet</Subtitle>
          <Body muted style={{ textAlign: 'center' }}>After you pay, your digital copies and collection codes show up here. They work without internet.</Body>
        </Card>
      ) : (
        <Grid>
          {shown.map((d) => (
            <Card key={d.id} testID={`docs-${d.kind}`} onPress={() => router.push({ pathname: '/documents/[docId]', params: { docId: d.id } })}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Plate plate={d.plate} />
                <StatusPill state={validityState(d.valid_until, today)} />
              </Row>
              <Subtitle>{d.title}</Subtitle>
              <View style={{ gap: 2 }}>
                <Body muted small>{d.detail}</Body>
                <Body muted small>Valid until {formatLongDate(d.valid_until)}</Body>
                <Body muted small>
                  Collection code {d.collection_code} {'·'} {d.collected_at ? 'paper copy collected' : 'paper copy not collected yet'}
                </Body>
              </View>
            </Card>
          ))}
        </Grid>
      )}
    </Screen>
  );
}
