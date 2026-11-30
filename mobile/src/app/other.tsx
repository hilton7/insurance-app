import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Check, ItemsBox, TermPicker } from '../components/pay';
import { Body, Button, Card, ErrorText, Field, Loading, Notice, Plate, Row, Screen, StatusPill, Subtitle, Title } from '../components/ui';
import { COVERS, createOrder, inviteOwner, lookupPlate, paymentError, type FoundCar, type Term } from '../lib/payments';
import { statusLine } from '../lib/status';
import { useQuote } from '../lib/useQuote';
import { formatPlate, isValidPlate, normalizeZimPhone, todayIso, validityState } from '../lib/validation';

// "Pay for someone else": type a number plate, see what's due, pay.
export default function PayForSomeoneElse() {
  const [plate, setPlate] = useState('');
  const [found, setFound] = useState<FoundCar | null | undefined>(undefined);
  const [searched, setSearched] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function find() {
    setError(null);
    if (!isValidPlate(plate)) {
      setError('Type the number plate, like AEX 4321.');
      return;
    }
    setBusy(true);
    try {
      setFound(await lookupPlate(plate));
      setSearched(formatPlate(plate));
    } catch (e) {
      setError(paymentError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen back>
      <Title>Pay for someone else{'’'}s car</Title>
      <Body muted>Type the number plate. We{'’'}ll find the car and show what{'’'}s due. The owner{'’'}s details stay private.</Body>
      <Card style={{ gap: 14 }}>
        <Field
          testID="other-plate"
          label="Number plate"
          placeholder="e.g. AFG 2468"
          autoCapitalize="characters"
          autoCorrect={false}
          value={plate}
          onChangeText={(t) => (setPlate(t), setFound(undefined))}
          onSubmitEditing={find}
        />
        <ErrorText>{error}</ErrorText>
        <Button testID="other-find" label="Find car" onPress={find} busy={busy} />
      </Card>
      {found === null && <NotFound plate={searched} />}
      {found && <Found car={found} />}
    </Screen>
  );
}

function Found({ car }: { car: FoundCar }) {
  const hasInsurer = !!car.insurer_id && !!car.cover;
  const [licence, setLicence] = useState(true);
  const [insurance, setInsurance] = useState(hasInsurer);
  const [term, setTerm] = useState<Term>(4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayIso();
  const req =
    licence || insurance
      ? { carId: car.car_id, months: term, licence, insurer: insurance ? car.insurer_id : null, cover: insurance ? car.cover : null }
      : null;
  const { quote, loading, error: quoteError } = useQuote(req);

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
    <>
      <Card testID="other-found">
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Plate plate={car.plate} big />
          <Notice tone="ok">Car found</Notice>
        </Row>
        <Subtitle>
          {car.make} {car.model} {car.year ? `· ${car.year}` : ''}
        </Subtitle>
        <Body muted small>Check this is the right car. The owner{'’'}s name and number are kept private.</Body>
        {car.is_mine && <Body small>This is one of your own cars.</Body>}
      </Card>
      <Row wrap>
        <Card style={{ flexGrow: 1, flexBasis: 220 }}>
          <Body muted small style={{ fontWeight: '700' }}>INSURANCE</Body>
          <StatusPill state={validityState(car.insurance_expires_on, today)} />
          <Body style={{ fontWeight: '700' }}>{statusLine(car.insurance_expires_on, today)}</Body>
          <Body muted small>{car.insurer_name ?? 'No insurer on file'}</Body>
        </Card>
        <Card style={{ flexGrow: 1, flexBasis: 220 }}>
          <Body muted small style={{ fontWeight: '700' }}>ZINARA + RADIO</Body>
          <StatusPill state={validityState(car.licence_expires_on, today)} />
          <Body style={{ fontWeight: '700' }}>{statusLine(car.licence_expires_on, today)}</Body>
        </Card>
      </Row>
      <Subtitle>What do you want to pay?</Subtitle>
      <Check testID="other-licence" checked={licence} onChange={setLicence} title="ZINARA and radio licence" />
      {hasInsurer ? (
        <Check
          testID="other-insurance"
          checked={insurance}
          onChange={setInsurance}
          title={`Insurance with ${car.insurer_name}`}
          text={`${COVERS[car.cover!]}, same as their current policy`}
        />
      ) : (
        <Body muted small>Insurance can{'’'}t be paid for this car because the owner hasn{'’'}t added their insurer.</Body>
      )}
      <Subtitle>How long for?</Subtitle>
      <TermPicker value={term} onChange={setTerm} />
      <ErrorText>{quoteError}</ErrorText>
      {!req ? <ErrorText>Choose at least one thing to pay.</ErrorText> : quote ? <ItemsBox items={quote.items} total={quote.total} loading={loading} /> : <Loading />}
      <Notice>The owner gets the digital copies and collection code by SMS. You get the receipt.</Notice>
      <ErrorText>{error}</ErrorText>
      <Button testID="other-continue" label="Continue to payment" onPress={next} busy={busy} disabled={!req || !quote || loading} />
    </>
  );
}

function NotFound({ plate }: { plate: string }) {
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function invite() {
    setError(null);
    const e164 = normalizeZimPhone(phone);
    if (!e164) {
      setError('Type the owner’s mobile number, like 077 123 4567.');
      return;
    }
    setBusy(true);
    try {
      await inviteOwner(plate, e164);
      setSent(true);
    } catch (e) {
      setError(paymentError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card testID="other-not-found">
      <Subtitle>We couldn{'’'}t find {plate}</Subtitle>
      <Body>
        The owner hasn{'’'}t added this car to the app yet. Send them an SMS invite. Once they add it, you can pay for it here.
      </Body>
      {sent ? (
        <Notice tone="ok">Invite sent to {phone}.</Notice>
      ) : (
        <View style={{ gap: 12 }}>
          <Field testID="invite-phone" label="Owner's mobile number" keyboardType="phone-pad" placeholder="e.g. 077 123 4567" value={phone} onChangeText={setPhone} />
          <ErrorText>{error}</ErrorText>
          <Button testID="invite-send" kind="ghost" label="Send invite" onPress={invite} busy={busy} />
        </View>
      )}
    </Card>
  );
}
