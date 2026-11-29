import { router } from 'expo-router';
import { Body, Button, Card, Notice, Screen, Title } from '../components/ui';

export default function PayForSomeoneElse() {
  return (
    <Screen back>
      <Title>Pay for someone else{'’'}s car</Title>
      <Notice tone="warn">Not ready yet. This comes in Stage 4.</Notice>
      <Card>
        <Body>
          You{'’'}ll type just the number plate. We{'’'}ll show the car{'’'}s make and model so you know it{'’'}s the
          right one, what{'’'}s due, and the term options. You pay, the owner gets their documents by SMS, and you get a
          receipt. The owner{'’'}s personal details stay hidden.
        </Body>
      </Card>
      <Button kind="ghost" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
