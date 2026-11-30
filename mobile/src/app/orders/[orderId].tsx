import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ItemsBox } from '../../components/pay';
import { Body, Button, Card, ErrorText, Loading, Notice, Plate, Row, Screen, Subtitle, Title } from '../../components/ui';
import { getOrder, listDocuments, METHODS, money, type Doc, type Order } from '../../lib/payments';
import { formatLongDate } from '../../lib/validation';
import { useColors } from '../../theme';

// Shown after paying: the receipt, the collection code and the digital copies.
export default function OrderDone() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const c = useColors();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getOrder(orderId)
      .then(async (o) => {
        setOrder(o);
        if (o && !o.for_other) {
          const { docs: all } = await listDocuments();
          setDocs(all.filter((d) => d.order_id === o.id));
        }
      })
      .catch(() => setError('We couldn’t load this receipt. Check your internet and try again.'));
  }, [orderId]);

  if (order === undefined) return error ? <Screen back><ErrorText>{error}</ErrorText></Screen> : <Loading />;
  if (order === null || order.status !== 'paid') return <Screen back><Title>Receipt not found</Title></Screen>;

  return (
    <Screen>
      <Notice tone="ok">Payment received</Notice>
      <Title testID="paid-title">{money(order.total)} paid</Title>
      <Row style={{ alignItems: 'center' }} wrap>
        <Plate plate={order.plate} />
        <Body muted>{order.vehicle}</Body>
      </Row>

      {order.for_other ? (
        <Card>
          <Subtitle>The owner has their documents</Subtitle>
          <Body>We{'’'}ve sent the digital copies and the collection code to the car{'’'}s owner by SMS. Your receipt is below.</Body>
        </Card>
      ) : (
        <>
          <Card style={{ alignItems: 'center', backgroundColor: c.brandSoft, borderColor: c.brand }}>
            <Body muted small style={{ fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 }}>Collection code</Body>
            <Body testID="collection-code" style={{ fontSize: 30, fontWeight: '800', letterSpacing: 2 }}>{order.collection_code}</Body>
            <Body small style={{ textAlign: 'center' }}>Show this at any branch of your insurer to collect the paper certificate and licence disc. It works once.</Body>
          </Card>
          <Subtitle>Your digital copies</Subtitle>
          <Body muted small>Show these at roadblocks and tollgates. They open even without internet.</Body>
          {docs.map((d) => (
            <Card key={d.id} testID={`doc-${d.kind}`} onPress={() => router.push({ pathname: '/documents/[docId]', params: { docId: d.id } })}>
              <Body style={{ fontWeight: '700' }}>{d.title}</Body>
              <Body muted small>Valid until {formatLongDate(d.valid_until)} {'·'} tap to open</Body>
            </Card>
          ))}
        </>
      )}

      <Subtitle>Receipt</Subtitle>
      <ItemsBox items={order.items} total={order.total} />
      <View style={{ gap: 4 }}>
        <Body muted small>Order {order.ref}</Body>
        <Body muted small>
          Paid with {METHODS.find((m) => m.id === order.method)?.name ?? order.method} {'·'} reference {order.payment_ref}
          {order.test_mode ? ' (test mode, no real money)' : ''}
        </Body>
      </View>
      <Button
        testID="done"
        label="Done"
        onPress={() =>
          order.car_id && !order.for_other
            ? router.dismissTo({ pathname: '/cars/[id]', params: { id: order.car_id } })
            : router.dismissTo('/')
        }
      />
    </Screen>
  );
}
