import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { InsurerBadge, ItemsBox, TermPicker } from '../../../components/pay';
import { Body, Button, Card, ErrorText, Loading, Notice, Plate, Row, Screen, Subtitle, Title } from '../../../components/ui';
import { APP } from '../../../config';
import { COVERS, createOrder, paymentError, useCatalog, type Term } from '../../../lib/payments';
import { statusLine } from '../../../lib/status';
import { useCar } from '../../../lib/useCars';
import { useQuote } from '../../../lib/useQuote';

type Mode = 'licence' | 'renew' | 'both';

const TITLES: Record<Mode, string> = {
  licence: 'Pay ZINARA and radio licence',
  renew: 'Renew your insurance',
  both: 'Licence and insurance together',
};

// Options 1, 2 and 3 on a car's page.
export default function PayForCar() {
  const { id, mode: rawMode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const mode: Mode = rawMode === 'renew' || rawMode === 'both' ? rawMode : 'licence';
  const { car, error: carError } = useCar(id);
  const catalog = useCatalog();
  const [term, setTerm] = useState<Term>(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const withInsurance = mode !== 'licence';
  const canInsure = !!car?.insurer_id && !!car.cover;
  const req =
    car && (!withInsurance || canInsure)
      ? { carId: car.id, months: term, licence: mode !== 'renew', insurer: withInsurance ? car.insurer_id : null, cover: withInsurance ? car.cover : null }
      : null;
  const { quote, loading, error: quoteError } = useQuote(req);

  if (carError) return <Screen back><ErrorText>{carError}</ErrorText></Screen>;
  if (car === undefined) return <Loading />;
  if (car === null) return <Screen back><Title>Car not found</Title></Screen>;

  const insurer = catalog?.insurers.find((i) => i.id === car.insurer_id);

  async function next() {
    if (!req) return;
    setBusy(true);
    setError(null);
    try {
      const order = await createOrder(req);
      router.push({ pathname: '/checkout/[orderId]', params: { orderId: order.id } });
    } catch (e) {
      setError(paymentError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back>
      <Stack.Screen options={{ title: `${TITLES[mode]} · ${APP.name}` }} />
      <Title>{TITLES[mode]}</Title>
      <Row style={{ alignItems: 'center' }}>
        <Plate plate={car.plate} />
        <Body muted>
          {car.make} {car.model}
        </Body>
      </Row>

      {withInsurance && !canInsure ? (
        <Card>
          <Subtitle>Which insurer is this car with?</Subtitle>
          <Body muted>
            To renew, we need to know the car{'’'}s current insurer and type of cover. Add them under Edit car, or compare
            quotes to choose a new insurer.
          </Body>
          <Button label="Edit car" onPress={() => router.push({ pathname: '/cars/[id]/edit', params: { id: car.id } })} />
          <Button kind="ghost" label="Compare quotes" onPress={() => router.replace({ pathname: '/cars/[id]/quotes', params: { id: car.id } })} />
        </Card>
      ) : (
        <>
          {withInsurance && insurer && (
            <Card>
              <Row style={{ alignItems: 'center' }}>
                <InsurerBadge name={insurer.name} color={insurer.color} />
                <View style={{ flex: 1 }}>
                  <Subtitle>{insurer.name}</Subtitle>
                  <Body muted small>
                    {COVERS[car.cover!]} {'·'} {statusLine(car.insurance_expires_on)}
                  </Body>
                </View>
              </Row>
            </Card>
          )}
          <Body style={{ fontWeight: '600' }}>How long for?</Body>
          <TermPicker value={term} onChange={setTerm} />
          <ErrorText>{quoteError}</ErrorText>
          {quote ? <ItemsBox items={quote.items} total={quote.total} loading={loading} /> : <Loading />}
          {mode !== 'renew' && <Body muted small>Sample fees for testing. Real ZINARA and ZBC fees will be confirmed before launch.</Body>}
          <ErrorText>{error}</ErrorText>
          <Button testID="continue-to-payment" label="Continue to payment" onPress={next} busy={busy} disabled={!quote || loading} />
          {mode === 'renew' && (
            <Button kind="link" label="Compare other insurers first" onPress={() => router.replace({ pathname: '/cars/[id]/quotes', params: { id: car.id } })} />
          )}
          <Notice>Test mode: no real money is taken yet.</Notice>
        </>
      )}
    </Screen>
  );
}
