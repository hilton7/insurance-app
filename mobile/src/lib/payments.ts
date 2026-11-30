import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import type { Cover } from './cars';
import { APP } from '../config';
import { supabase } from './supabase';
import { normalizePlate } from './validation';

// ---------- Price lists (sample until real agreements) ----------

export type Insurer = {
  id: string;
  name: string;
  color: string;
  rating: number | null;
  excess_tp: string;
  excess_comp: string;
  perks: string[];
};

export type VehicleClass = { id: string; name: string };

export const COVERS: Record<Cover, string> = {
  tp: 'Third party',
  tpft: 'Third party, fire & theft',
  comp: 'Comprehensive',
};

export const COVER_SHORT: Record<Cover, string> = {
  tp: 'Third party',
  tpft: 'Fire & theft',
  comp: 'Comprehensive',
};

export const COVER_EXPLAIN: Record<Cover, string> = {
  tp: 'The legal minimum. It pays for damage you cause to other people and their property, not your own car.',
  tpft: 'Third party cover, plus your own car if it’s stolen or catches fire.',
  comp: 'Covers other people and your own car, including accidents. Priced on your car’s value.',
};

export const TERMS = [4, 8, 12] as const;
export type Term = (typeof TERMS)[number];

type Catalog = { insurers: Insurer[]; classes: VehicleClass[] };
let catalogCache: Catalog | null = null;
const CATALOG_KEY = 'catalog-v1';

/** Insurers and vehicle types. Loaded once, and kept on the phone for offline use. */
export function useCatalog(): Catalog | null {
  const [catalog, setCatalog] = useState<Catalog | null>(catalogCache);
  useEffect(() => {
    if (catalogCache) return;
    let alive = true;
    (async () => {
      const [ins, cls] = await Promise.all([
        supabase.from('insurers').select('id, name, color, rating, excess_tp, excess_comp, perks').eq('active', true).order('sort'),
        supabase.from('vehicle_classes').select('id, name').order('sort'),
      ]);
      if (!ins.error && !cls.error) {
        catalogCache = { insurers: (ins.data ?? []) as Insurer[], classes: (cls.data ?? []) as VehicleClass[] };
        AsyncStorage.setItem(CATALOG_KEY, JSON.stringify(catalogCache)).catch(() => {});
      } else {
        const saved = await AsyncStorage.getItem(CATALOG_KEY).catch(() => null);
        if (saved) catalogCache = JSON.parse(saved);
      }
      if (alive && catalogCache) setCatalog(catalogCache);
    })();
    return () => {
      alive = false;
    };
  }, []);
  return catalog;
}

// ---------- Quotes ----------

export type Item = {
  kind: 'insurance' | 'zinara' | 'radio' | 'penalty';
  label: string;
  detail: string;
  amount: number;
  months: number | null;
  until: string | null;
  insurer_id?: string;
  cover?: Cover;
};

export type Quote = { items: Item[]; total: number };

export type QuoteRequest = { carId: string; months: Term; licence: boolean; insurer?: string | null; cover?: Cover | null };

function args(q: QuoteRequest) {
  return {
    p_car_id: q.carId,
    p_months: q.months,
    p_licence: q.licence,
    p_insurer: q.insurer ?? null,
    p_cover: q.insurer ? (q.cover ?? 'tp') : null,
  };
}

export async function getQuote(q: QuoteRequest): Promise<Quote> {
  const { data, error } = await supabase.rpc('get_quote', args(q));
  if (error) throw error;
  return { items: (data.items as Item[]).map((i) => ({ ...i, amount: Number(i.amount) })), total: Number(data.total) };
}

export type CompareRow = {
  insurer_id: string;
  name: string;
  color: string;
  rating: number | null;
  excess: string;
  perks: string[];
  price: number;
  is_current: boolean;
};

export async function compareQuotes(carId: string, months: Term, cover: Cover): Promise<CompareRow[]> {
  const { data, error } = await supabase.rpc('compare_quotes', { p_car_id: carId, p_months: months, p_cover: cover });
  if (error) throw error;
  return (data as CompareRow[]).map((r) => ({ ...r, price: Number(r.price) }));
}

// ---------- Orders and payment ----------

export type PayMethod = 'ecocash' | 'innbucks' | 'card';

export const METHODS: { id: PayMethod; name: string; hint: string }[] = [
  { id: 'ecocash', name: 'EcoCash', hint: 'You’ll get a prompt on your phone to enter your PIN.' },
  { id: 'innbucks', name: 'InnBucks', hint: 'You’ll get a prompt on your phone to approve.' },
  { id: 'card', name: 'Visa or Mastercard', hint: 'Pay with a bank card.' },
];

export type Order = {
  id: string;
  ref: string;
  plate: string;
  vehicle: string;
  car_id: string | null;
  for_other: boolean;
  items: Item[];
  total: number;
  status: 'pending' | 'paid' | 'cancelled';
  method: PayMethod | null;
  payment_ref: string | null;
  test_mode: boolean;
  collection_code: string | null;
  paid_at: string | null;
  created_at: string;
};

function toOrder(row: Record<string, unknown>): Order {
  const o = row as unknown as Order;
  return { ...o, total: Number(o.total), items: (o.items ?? []).map((i) => ({ ...i, amount: Number(i.amount) })) };
}

export async function createOrder(q: QuoteRequest): Promise<Order> {
  const { data, error } = await supabase.rpc('create_order', args(q));
  if (error) throw error;
  return toOrder(data);
}

/** TEST MODE: marks the order as paid without moving any money. */
export async function payOrderTest(orderId: string, method: PayMethod, phone: string | null): Promise<Order> {
  const { data, error } = await supabase.rpc('pay_order_test', { p_order_id: orderId, p_method: method, p_phone: phone });
  if (error) throw error;
  return toOrder(data);
}

export async function getOrder(id: string): Promise<Order | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('id, ref, plate, vehicle, car_id, for_other, items, total, status, method, payment_ref, test_mode, collection_code, paid_at, created_at')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? toOrder(data) : null;
}

// ---------- Documents (digital copies) ----------

export type Doc = {
  id: string;
  order_id: string;
  car_id: string | null;
  kind: 'insurance' | 'zinara' | 'radio';
  title: string;
  detail: string;
  plate: string;
  vehicle: string;
  insurer_id: string | null;
  cover: Cover | null;
  valid_from: string;
  valid_until: string;
  verify_code: string;
  collection_code: string;
  collected_at: string | null;
  created_at: string;
  test_mode: boolean;
};

const DOCS_KEY = 'documents-v1';
const DOC_COLUMNS =
  'id, order_id, car_id, kind, title, detail, plate, vehicle, insurer_id, cover, valid_from, valid_until, verify_code, collection_code, collected_at, created_at, test_mode';

/** The saved copy belongs to one account, so another login never sees it. */
async function docsKey(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  return userId ? `${DOCS_KEY}:${userId}` : null;
}

/**
 * All the customer's documents, newest first. A copy is kept on the phone so
 * they still open with no internet (for example at a roadblock).
 */
export async function listDocuments(): Promise<{ docs: Doc[]; offline: boolean }> {
  const key = await docsKey();
  const { data, error } = await supabase.from('documents').select(DOC_COLUMNS).order('created_at', { ascending: false });
  if (!error && data) {
    if (key) AsyncStorage.setItem(key, JSON.stringify(data)).catch(() => {});
    return { docs: data as Doc[], offline: false };
  }
  const saved = key ? await AsyncStorage.getItem(key).catch(() => null) : null;
  if (saved) return { docs: JSON.parse(saved) as Doc[], offline: true };
  throw error ?? new Error('Could not load documents');
}

export async function clearSavedDocuments(): Promise<void> {
  const key = await docsKey();
  await AsyncStorage.multiRemove(key ? [DOCS_KEY, key] : [DOCS_KEY]).catch(() => {});
}

export type Verification = {
  title: string;
  detail: string;
  plate: string;
  vehicle: string;
  insurer: string | null;
  cover: Cover | null;
  valid_from: string;
  valid_until: string;
  valid: boolean;
  starts_later: boolean;
  collected: boolean;
  /** Made with a test payment (no real money): not a real document. */
  test?: boolean;
};

export async function verifyDocument(code: string): Promise<Verification | null> {
  const { data, error } = await supabase.rpc('verify_document', { p_code: code });
  if (error) throw error;
  return (data as Verification | null) ?? null;
}

// ---------- Pay for someone else ----------

export type FoundCar = {
  car_id: string;
  plate: string;
  make: string;
  model: string;
  year: number | null;
  vehicle_class: string;
  insurer_id: string | null;
  insurer_name: string | null;
  cover: Cover | null;
  insurance_expires_on: string | null;
  licence_expires_on: string | null;
  is_mine: boolean;
};

export async function lookupPlate(plate: string): Promise<FoundCar | null> {
  const { data, error } = await supabase.rpc('lookup_plate', { p_plate: normalizePlate(plate) });
  if (error) throw error;
  return (data as FoundCar | null) ?? null;
}

export async function inviteOwner(plate: string, phoneE164: string): Promise<void> {
  const { error } = await supabase.rpc('invite_owner', { p_plate: normalizePlate(plate), p_phone: phoneE164 });
  if (error) throw error;
}

// ---------- Words for errors from the payment steps ----------

export function paymentError(err: unknown): string {
  const e = err as { message?: string; hint?: string } | null;
  const m = e?.message ?? '';
  if (e?.hint) return e.hint;
  if (m === 'BAD_PHONE') return 'Type the mobile number that will pay, like 077 123 4567.';
  if (m === 'NO_CAR') return 'We couldn’t find this car. It may have been removed.';
  if (m === 'NOTHING_TO_PAY') return 'Choose at least one thing to pay for.';
  if (m === 'ORDER_CLOSED') return 'This order can no longer be paid. Please start again.';
  if (/fetch|network/i.test(m)) return 'We couldn’t reach the internet. Check your data or Wi-Fi and try again.';
  return 'Something went wrong. Please try again.';
}

/** "12.5" -> "US$12.50" */
export function money(n: number): string {
  return `US$${n.toFixed(2)}`;
}

/** The web address a QR code points to. Opens the public check page. */
export function verifyUrl(code: string): string {
  return `${APP.websiteUrl}/verify/${code}`;
}
