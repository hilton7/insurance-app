import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Check, Choice, InsurerBadge, TermPicker } from '../../../components/pay';
import { Body, Button, Card, ErrorText, Grid, Loading, Plate, Row, Screen, Subtitle, Title } from '../../../components/ui';
import { APP } from '../../../config';
import type { Cover } from '../../../lib/cars';
import { COVER_EXPLAIN, COVER_SHORT, compareQuotes, createOrder, money, paymentError, type CompareRow, type Term } from '../../../lib/payments';
import { useCar } from '../../../lib/useCars';
import { useColors } from '../../../theme';

// Option 4: compare insurers for this car and pick one.
export default function Quotes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { car, error: carError } = useCar(id);
  const c = useColors();
  const [cover, setCover] = useState<Cover>('tp');
  const [term, setTerm] = useState<Term>(4);
  const [addLicence, setAddLicence] = useState(true);
  const [rows, setRows] = useState<CompareRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (car?.cover) setCover(car.cover);
  }, [car?.cover]);

  useEffect(() => {
    if (!car) return;
    let alive = true;
    compareQuotes(car.id, term, cover)
      .then((r) => alive && (setRows(r), setError(null)))
      .catch((e) => alive && setError(paymentError(e)));
    return () => {
      alive = false;
    };
  }, [car, term, cover]);

  if (carError) return <Screen back><ErrorText>{carError}</ErrorText></Screen>;
  if (car === undefined) return <Loading />;
  if (car === null) return <Screen back><Title>Car not found</Title></Screen>;

  async function choose(insurerId: string) {
    setBusyId(insurerId);
    setError(null);
    try {
      const order = await createOrder({ carId: car!.id, months: term, licence: addLicence, insurer: insurerId, cover });
      router.push({ pathname: '/checkout/[orderId]', params: { orderId: order.id } });
    } catch (e) {
      setError(paymentError(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen back width="wide">
      <Stack.Screen options={{ title: `Compare quotes · ${APP.name}` }} />
      <Title>
        Quotes for your {car.make} {car.model}
      </Title>
      <Row style={{ alignItems: 'center' }}>
        <Plate plate={car.plate} />
        {car.value_usd ? <Body muted>Value US${car.value_usd.toLocaleString()}</Body> : null}
      </Row>
      <View style={{ gap: 12, maxWidth: 720 }}>
        <Body style={{ fontWeight: '600' }}>Type of cover</Body>
        <Choice label="Type of cover" testID="cover" value={cover} onChange={setCover} options={(Object.keys(COVER_SHORT) as Cover[]).map((k) => ({ value: k, label: COVER_SHORT[k] }))} />
        <Body muted small>{COVER_EXPLAIN[cover]}</Body>
        {cover === 'comp' && !car.value_usd && (
          <Body small style={{ color: c.warn }}>Add your car{'’'}s value under Edit car for an accurate comprehensive price.</Body>
        )}
        <Body style={{ fontWeight: '600' }}>How long for?</Body>
        <TermPicker value={term} onChange={setTerm} />
        <Check testID="add-licence" checked={addLicence} onChange={setAddLicence} title="Add ZINARA and radio licence" text="Pay everything in one go" />
      </View>
      <ErrorText>{error}</ErrorText>
      {!rows ? (
        <Loading />
      ) : (
        <Grid>
          {rows.map((r, idx) => (
            <Card key={r.insurer_id} testID={`quote-${r.insurer_id}`}>
              <Row style={{ alignItems: 'center', justifyContent: 'space-between' }}>
                <Row style={{ alignItems: 'center', flexShrink: 1 }}>
                  <InsurerBadge name={r.name} color={r.color} />
                  <View style={{ flexShrink: 1 }}>
                    <Subtitle>{r.name}</Subtitle>
                    <Body muted small>
                      {r.rating ? `★ ${r.rating} · ` : ''}
                      {r.is_current ? 'Your current insurer' : `Excess ${r.excess}`}
                    </Body>
                  </View>
                </Row>
                {idx === 0 && (
                  <View style={{ backgroundColor: c.okSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
                    <Body small style={{ color: c.ok, fontWeight: '700' }}>Cheapest</Body>
                  </View>
                )}
              </Row>
              <Row style={{ alignItems: 'baseline' }}>
                <Body style={{ fontSize: 26, fontWeight: '800' }}>{money(r.price)}</Body>
                <Body muted small>insurance for {term} months</Body>
              </Row>
              {r.perks.map((p) => (
                <Body key={p} small>{'•'} {p}</Body>
              ))}
              <Button
                testID={`choose-${r.insurer_id}`}
                kind={idx === 0 ? 'primary' : 'ghost'}
                label={`Choose ${r.name}`}
                onPress={() => choose(r.insurer_id)}
                busy={busyId === r.insurer_id}
                disabled={!!busyId}
              />
            </Card>
          ))}
        </Grid>
      )}
      <Body muted small>Sample insurers and prices for testing. Real ones will come from insurer agreements.</Body>
    </Screen>
  );
}
