import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Body, Button, Card, Notice, Screen, Title } from '../components/ui';
import { APP } from '../config';

// The four options on a car's page are built in the next stages.
// This page explains what each one will do, so testers know what's coming.
const COMING: Record<string, { title: string; text: string; stage: string }> = {
  licence: {
    title: 'Pay ZINARA and radio licence',
    text: 'Choose 4, 8 or 12 months, see the ZINARA and ZBC fees (and any late penalty), then pay with EcoCash, InnBucks or card.',
    stage: 'Fees come in Stage 2, payment in Stage 3.',
  },
  renew: {
    title: 'Pay my insurance',
    text: 'Renew your current policy at the price your insurer gives, for the term you choose.',
    stage: 'Prices come in Stage 2, payment in Stage 3.',
  },
  both: {
    title: 'Do both at once',
    text: 'Your insurance plus ZINARA and radio licence, in one payment.',
    stage: 'Prices come in Stage 2, payment in Stage 3.',
  },
  quotes: {
    title: 'See other quotes',
    text: 'Compare third party, fire and theft, and comprehensive cover from several insurers, with the excess for each.',
    stage: 'Coming in Stage 2.',
  },
};

export default function ComingSoon() {
  const { what } = useLocalSearchParams<{ what?: string }>();
  const info = COMING[what ?? ''] ?? { title: 'Coming soon', text: '', stage: '' };
  return (
    <Screen back>
      <Stack.Screen options={{ title: `${info.title} · ${APP.name}` }} />
      <Title>{info.title}</Title>
      <Notice tone="warn">Not ready yet. {info.stage}</Notice>
      <Card>
        <Body>{info.text}</Body>
      </Card>
      <Button kind="ghost" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </Screen>
  );
}
