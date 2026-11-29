import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { getCar, listCars, type Car } from './cars';

/** Loads the customer's cars each time the page is shown. */
export function useCars() {
  const [cars, setCars] = useState<Car[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    let alive = true;
    listCars()
      .then((list) => alive && (setCars(list), setError(null)))
      .catch(() => alive && setError('We couldn’t load your cars. Check your internet and try again.'));
    return () => {
      alive = false;
    };
  }, []);
  useFocusEffect(load);
  return { cars, error, reload: load };
}

/** Loads one car each time the page is shown. `undefined` while loading, `null` if not found. */
export function useCar(id: string | undefined) {
  const [car, setCar] = useState<Car | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      if (!id) {
        setCar(null);
        return;
      }
      getCar(id)
        .then((c) => alive && setCar(c))
        .catch(() => alive && setError('We couldn’t load this car. Check your internet and try again.'));
      return () => {
        alive = false;
      };
    }, [id]),
  );
  return { car, error };
}
