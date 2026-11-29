import { APP } from '../config';
import { Body, Card, Screen, Subtitle, Title } from './ui';

// Shown when the app hasn't been connected to its database yet.
export function SetupNeeded() {
  return (
    <Screen bare>
      <Title>{APP.name} isn{'’'}t connected to its database yet</Title>
      <Card>
        <Subtitle>What to do</Subtitle>
        <Body>
          Open the file mobile/.env and paste in your Supabase Project URL and Publishable key. Then restart the app.
        </Body>
        <Body muted small>
          The step-by-step guide is in docs/TRY-IT.md.
        </Body>
      </Card>
    </Screen>
  );
}
