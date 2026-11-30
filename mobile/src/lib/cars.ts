import { supabase } from './supabase';
import { normalizePlate } from './validation';

export type Cover = 'tp' | 'tpft' | 'comp';

export type Car = {
  id: string;
  plate: string;
  make: string;
  model: string;
  year: number | null;
  value_usd: number | null;
  current_insurer: string | null;
  vehicle_class: string;
  insurer_id: string | null;
  cover: Cover | null;
  insurance_expires_on: string | null;
  licence_expires_on: string | null;
  created_at: string;
};

export type CarInput = Omit<Car, 'id' | 'created_at'>;

const COLUMNS =
  'id, plate, make, model, year, value_usd, current_insurer, vehicle_class, insurer_id, cover, insurance_expires_on, licence_expires_on, created_at';

function carError(error: { code?: string; message?: string }): Error {
  if (error.code === '23505') return new Error('You already have a car with this number plate.');
  return Object.assign(new Error(error.message ?? 'Could not save the car.'), error);
}

export async function listCars(): Promise<Car[]> {
  const { data, error } = await supabase.from('cars').select(COLUMNS).order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function getCar(id: string): Promise<Car | null> {
  const { data, error } = await supabase.from('cars').select(COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? fromRow(data) : null;
}

export async function addCar(input: CarInput): Promise<Car> {
  const { data, error } = await supabase
    .from('cars')
    .insert({ ...input, plate: normalizePlate(input.plate) })
    .select(COLUMNS)
    .single();
  if (error) throw carError(error);
  return fromRow(data);
}

export async function updateCar(id: string, input: CarInput): Promise<Car> {
  const { data, error } = await supabase
    .from('cars')
    .update({ ...input, plate: normalizePlate(input.plate) })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw carError(error);
  return fromRow(data);
}

export async function removeCar(id: string): Promise<void> {
  const { error } = await supabase.from('cars').delete().eq('id', id);
  if (error) throw error;
}

// Money comes back from the database as text; turn it into a number.
function fromRow(row: Record<string, unknown>): Car {
  return {
    ...(row as unknown as Car),
    value_usd: row.value_usd == null ? null : Number(row.value_usd),
  };
}
