import { router } from 'expo-router';
import { CarForm } from '../../components/CarForm';
import { Screen, Title } from '../../components/ui';
import { addCar } from '../../lib/cars';

export default function AddCar() {
  return (
    <Screen back>
      <Title>Add a car</Title>
      <CarForm
        submitLabel="Save car"
        onSubmit={async (input) => {
          const car = await addCar(input);
          router.replace({ pathname: '/cars/[id]', params: { id: car.id } });
        }}
      />
    </Screen>
  );
}
