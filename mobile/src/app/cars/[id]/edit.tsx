import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { CarForm } from '../../../components/CarForm';
import { Body, Button, Card, ErrorText, Loading, Screen, Subtitle, Title } from '../../../components/ui';
import { removeCar, updateCar } from '../../../lib/cars';
import { formatPlate } from '../../../lib/validation';
import { useCar } from '../../../lib/useCars';

export default function EditCar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { car, error } = useCar(id);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (error) return <Screen back><ErrorText>{error}</ErrorText></Screen>;
  if (car === undefined) return <Loading />;
  if (car === null) return <Screen back><Title>Car not found</Title></Screen>;

  async function remove() {
    setBusy(true);
    setRemoveError(null);
    try {
      await removeCar(car!.id);
      router.dismissTo('/');
    } catch {
      setRemoveError('We couldn’t remove the car. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Screen back>
      <Title>Edit {formatPlate(car.plate)}</Title>
      <CarForm
        initial={car}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await updateCar(car.id, input);
          router.back();
        }}
      />
      <Card>
        <Subtitle>Remove this car</Subtitle>
        <Body muted small>It will disappear from your list. You can add it again later.</Body>
        {confirming ? (
          <>
            <Body>Are you sure you want to remove {formatPlate(car.plate)}?</Body>
            <Button testID="remove-confirm" kind="danger" label="Yes, remove it" onPress={remove} busy={busy} />
            <Button kind="ghost" label="No, keep it" onPress={() => setConfirming(false)} />
          </>
        ) : (
          <Button testID="remove-car" kind="ghost" label="Remove car" onPress={() => setConfirming(true)} />
        )}
        <ErrorText>{removeError}</ErrorText>
      </Card>
    </Screen>
  );
}
