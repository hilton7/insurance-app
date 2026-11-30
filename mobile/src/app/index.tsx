import { router } from 'expo-router';
import { View } from 'react-native';
import { AccountButton } from '../components/AccountButton';
import { Body, Button, Card, ErrorText, Grid, Loading, Plate, Row, Screen, StatusPill, Subtitle, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { worstState } from '../lib/status';
import { useCars } from '../lib/useCars';
import { useIsWide } from '../theme';

export default function MyCars() {
  const { profile } = useAuth();
  const { cars, error } = useCars();
  const wide = useIsWide();
  const first = profile?.full_name.split(' ')[0];

  return (
    <Screen width="wide" right={<AccountButton />}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }} wrap>
        <View style={{ gap: 4 }}>
          {first ? <Body muted>Hello, {first}</Body> : null}
          <Title>My cars</Title>
        </View>
        {wide && (
          <Row>
            <Button kind="ghost" label="My documents" onPress={() => router.push('/documents')} />
            <Button kind="ghost" label="+ Add a car" onPress={() => router.push('/cars/add')} />
            <Button kind="accent" label="Pay for someone else" onPress={() => router.push('/other')} />
          </Row>
        )}
      </Row>

      <ErrorText>{error}</ErrorText>

      {cars === null && !error ? (
        <View style={{ height: 160 }}>
          <Loading />
        </View>
      ) : cars && cars.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
          <Subtitle>No cars yet</Subtitle>
          <Body muted>Add your first car to see its insurance and licence status.</Body>
          <Button testID="add-first-car" label="+ Add a car" onPress={() => router.push('/cars/add')} style={{ marginTop: 8 }} />
        </Card>
      ) : (
        <Grid>
          {(cars ?? []).map((car) => (
            <Card key={car.id} testID={`car-${car.plate}`} onPress={() => router.push({ pathname: '/cars/[id]', params: { id: car.id } })}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <Plate plate={car.plate} />
                <StatusPill state={worstState(car)} />
              </Row>
              <Subtitle>
                {car.make} {car.model}
              </Subtitle>
              <Body muted small>
                {[car.year, car.current_insurer ?? 'No insurer added'].filter(Boolean).join(' · ')}
              </Body>
            </Card>
          ))}
        </Grid>
      )}

      {!wide && (
        <View style={{ gap: 12 }}>
          {cars && cars.length > 0 && <Button kind="ghost" label="+ Add a car" onPress={() => router.push('/cars/add')} />}
          <Button kind="accent" label="Pay for someone else" onPress={() => router.push('/other')} />
          <Button kind="ghost" label="My documents" onPress={() => router.push('/documents')} />
          <Body muted small style={{ textAlign: 'center' }}>
            Paying for a family member{'’'}s or employee{'’'}s car? Use their number plate.
          </Body>
        </View>
      )}
    </Screen>
  );
}
