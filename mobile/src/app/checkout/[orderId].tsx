import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Choice, ItemsBox } from '../../components/pay';
import { Body, Button, Card, ErrorText, Field, Loading, Notice, Plate, Row, Screen, Subtitle, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { getOrder, METHODS, money, payOrderTest, paymentError, type Order, type PayMethod } from '../../lib/payments';
import { formatZimPhone, normalizeZimPhone } from '../../lib/validation';
import { useColors } from '../../theme';

export default function Checkout() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { profile } = useAuth();
  const c = useColors();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [method, setMethod] = useState<PayMethod>('ecocash');
  const [phone, setPhone] = useState(profile ? formatZimPhone(profile.phone) : '');
  const [stage, setStage] = useState<'choose' | 'waiting'>('choose');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOrder(orderId)
      .then((o) => {
        setOrder(o);
        if (o?.status === 'paid') router.replace({ pathname: '/orders/[orderId]', params: { orderId: o.id } });
      })
      .catch(() => setError('We couldn’t load this order. Check your internet and try again.'));
  }, [orderId]);

  if (order === undefined) return error ? <Screen back><ErrorText>{error}</ErrorText></Screen> : <Loading />;
  if (order === null) return <Screen back><Title>Order not found</Title></Screen>;

  const mobileMoney = method !== 'card';

  async function pay() {
    setError(null);
    const e164 = mobileMoney ? normalizeZimPhone(phone) : null;
    if (mobileMoney && !e164) {
      setError('Type the mobile number that will pay, like 077 123 4567.');
      return;
    }
    setStage('waiting');
    try {
      // In test mode there's no real prompt on the phone, so we wait a moment to show what that step will look like.
      await new Promise((r) => setTimeout(r, 1200));
      const paid = await payOrderTest(order!.id, method, e164);
      router.replace({ pathname: '/orders/[orderId]', params: { orderId: paid.id } });
    } catch (e) {
      setError(paymentError(e));
      setStage('choose');
    }
  }

  if (stage === 'waiting') {
    return (
      <Screen>
        <Title>{mobileMoney ? 'Check your phone' : 'Processing your card'}</Title>
        <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
          <ActivityIndicator size="large" color={c.brand} />
          <Body style={{ textAlign: 'center' }}>
            {mobileMoney
              ? `Approve the payment of ${money(order.total)} on ${phone}.`
              : `Paying ${money(order.total)} by card.`}
          </Body>
          <Body muted small style={{ textAlign: 'center' }}>Test mode: no real money moves and no prompt is sent.</Body>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen back>
      <Title>Checkout</Title>
      <Row style={{ alignItems: 'center' }} wrap>
        <Plate plate={order.plate} />
        <Body muted>{order.vehicle}</Body>
      </Row>
      {order.for_other && <Notice>You{'’'}re paying for someone else{'’'}s car. The owner gets the documents by SMS, and you get the receipt.</Notice>}
      <ItemsBox items={order.items} total={order.total} />
      <Subtitle>How do you want to pay?</Subtitle>
      <Choice label="Payment method" testID="method" value={method} onChange={setMethod} options={METHODS.map((m) => ({ value: m.id, label: m.name }))} />
      <Body muted small>{METHODS.find((m) => m.id === method)?.hint}</Body>
      {mobileMoney && (
        <Field testID="pay-phone" label={`${method === 'ecocash' ? 'EcoCash' : 'InnBucks'} number`} keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
      )}
      <ErrorText>{error}</ErrorText>
      <Button testID="pay" label={`Pay ${money(order.total)}`} onPress={pay} />
      <View>
        <Notice tone="warn">Test mode: this is a practice payment. No real money is taken.</Notice>
      </View>
    </Screen>
  );
}
