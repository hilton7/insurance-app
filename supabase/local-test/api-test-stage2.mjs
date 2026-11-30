// Stage 2 checks: prices, orders, test payments, documents, plate lookup, QR check.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import pg from 'pg';
const KEY = readFileSync(new URL('./anon.txt', import.meta.url), 'utf8').trim();
const URL_ = process.env.SUPA_URL || 'http://127.0.0.1:54321';
const mk = () => createClient(URL_, KEY, { auth: { persistSession: false } });
const db = new pg.Pool({ host: '127.0.0.1', port: 54322, user: 'postgres', database: 'app' });
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok', m); };
const email = (id) => `id-${id.toLowerCase()}@users.insurance-app.internal`;
await db.query('delete from public.orders'); await db.query('delete from auth.users'); await db.query('delete from public.sms_outbox');

async function user(id, name, phone) {
  const c = mk();
  const r = await c.auth.signUp({ email: email(id), password: 'demo1234', options: { data: { national_id: id, full_name: name, phone } } });
  if (r.error) throw r.error;
  return c;
}
const a = await user('632214587F42', 'Tendai Moyo', '+263771234567');
const b = await user('081234567A12', 'Rudo Banda', '+263782345678');

let r = await a.from('insurers').select('id, name').order('sort');
ok(r.data?.length === 5, 'insurers readable');
r = await mk().from('vehicle_classes').select('id');
ok(r.data?.length === 4, 'vehicle classes readable without login');

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const past = iso(new Date(today.getFullYear(), today.getMonth() - 2, 10));
const future = iso(new Date(today.getFullYear(), today.getMonth() + 1, 20));
r = await a.from('cars').insert({ plate: 'AEX4321', make: 'Honda', model: 'Fit', year: 2012, value_usd: 6000, vehicle_class: 'light',
  insurer_id: 'msasa', cover: 'tp', insurance_expires_on: future, licence_expires_on: past }).select('*').single();
ok(!r.error, 'car with insurer and class ' + (r.error?.message ?? ''));
const car = r.data;

// Licence quote: 4 months light = 20 + penalty 10 + radio 10 = 40
r = await a.rpc('get_quote', { p_car_id: car.id, p_months: 4, p_licence: true });
ok(Number(r.data?.total) === 40, 'licence 4m with penalty = 40: ' + JSON.stringify(r.data?.total ?? r.error));
ok(r.data.items.some((i) => i.kind === 'penalty'), 'late penalty listed');
// Licence 12m
r = await a.rpc('get_quote', { p_car_id: car.id, p_months: 12, p_licence: true });
ok(Number(r.data.total) === 60 + 10 + 30, 'licence 12m = 100');
// Insurance renew TP 8m msasa = 30
r = await a.rpc('get_quote', { p_car_id: car.id, p_months: 8, p_licence: false, p_insurer: 'msasa', p_cover: 'tp' });
ok(Number(r.data.total) === 30, 'msasa TP 8m = 30');
const insUntil = r.data.items[0].until;
const expectUntil = iso(new Date(Date.UTC(new Date(future).getFullYear(), new Date(future).getMonth() + 1 + 8, 0)));
ok(insUntil === expectUntil, `renewal continues after current policy (${insUntil} vs ${expectUntil})`);
// Comprehensive 12m msasa: max(6000*.045=270, 45*2.5=112.5)=270
r = await a.rpc('get_quote', { p_car_id: car.id, p_months: 12, p_licence: false, p_insurer: 'msasa', p_cover: 'comp' });
ok(Number(r.data.total) === 270, 'comprehensive 12m = 270');
r = await a.rpc('get_quote', { p_car_id: car.id, p_months: 5, p_licence: true });
ok(r.error, 'bad term refused');
// Compare
r = await a.rpc('compare_quotes', { p_car_id: car.id, p_months: 4, p_cover: 'tp' });
ok(r.data?.length === 5 && r.data[0].insurer_id === 'baobab' && Number(r.data[0].price) === 14, 'compare: cheapest first');
ok(r.data.find((x) => x.insurer_id === 'msasa').is_current, 'compare marks current insurer');
r = await b.rpc('compare_quotes', { p_car_id: car.id, p_months: 4, p_cover: 'tp' });
ok(r.error, 'cannot compare for someone else\'s car');

// Order + pay (own car, both)
r = await a.rpc('create_order', { p_car_id: car.id, p_months: 4, p_licence: true, p_insurer: 'kopje', p_cover: 'tpft' });
ok(!r.error && Number(r.data.total) === Math.round(16 * 1.8 * 100) / 100 + 40, 'order made with server prices: ' + (r.data?.total ?? r.error?.message));
const order = r.data;
r = await b.rpc('pay_order_test', { p_order_id: order.id, p_method: 'card' });
ok(r.error, 'someone else cannot pay my order');
r = await a.rpc('pay_order_test', { p_order_id: order.id, p_method: 'ecocash', p_phone: '12' });
ok(r.error?.message === 'BAD_PHONE', 'EcoCash needs a phone');
r = await a.rpc('pay_order_test', { p_order_id: order.id, p_method: 'ecocash', p_phone: '+263771234567' });
ok(r.data?.status === 'paid' && /^CHG-[A-Z0-9]{4}-\d{2}$/.test(r.data.collection_code), 'paid with collection code ' + r.data?.collection_code);
const code = r.data.collection_code;
r = await a.rpc('pay_order_test', { p_order_id: order.id, p_method: 'ecocash', p_phone: '+263771234567' });
ok(r.data?.collection_code === code, 'paying twice does nothing new');
r = await a.from('documents').select('*').eq('order_id', order.id);
ok(r.data?.length === 3, 'three documents (insurance, ZINARA, radio)');
const doc = r.data.find((d) => d.kind === 'insurance');
r = await a.from('cars').select('*').eq('id', car.id).single();
ok(r.data.insurer_id === 'kopje' && r.data.cover === 'tpft' && r.data.current_insurer === 'Kopje Assurance', 'car switched to new insurer');
ok(r.data.licence_expires_on > iso(today), 'licence date moved forward');
r = await b.from('documents').select('*');
ok(r.data.length === 0, 'others cannot see my documents');
const sms = await db.query("select body from sms_outbox where purpose = 'documents' order by id desc limit 1");
ok(sms.rows[0]?.body.includes(code), 'owner SMS has collection code');

// QR check, no login
r = await mk().rpc('verify_document', { p_code: doc.verify_code.toLowerCase() });
ok(r.data?.plate === 'AEX4321' && r.data.valid === true && r.data.insurer === 'Kopje Assurance', 'QR check works without login');
ok(!JSON.stringify(r.data).includes('Tendai'), 'QR check shows no owner name');
r = await mk().rpc('verify_document', { p_code: 'NOPE' });
ok(r.data === null, 'unknown QR code');

// Pay for someone else
r = await b.rpc('lookup_plate', { p_plate: 'aex 4321' });
ok(r.data?.car_id === car.id && r.data.make === 'Honda' && r.data.is_mine === false, 'plate lookup finds car');
ok(!JSON.stringify(r.data).includes('Tendai') && !JSON.stringify(r.data).includes('771234567'), 'lookup hides owner');
r = await mk().rpc('lookup_plate', { p_plate: 'AEX4321' });
ok(r.error || r.data === null, 'lookup needs login');
r = await b.rpc('lookup_plate', { p_plate: 'ZZZ9999' });
ok(r.data === null, 'unknown plate');
r = await b.rpc('create_order', { p_car_id: car.id, p_months: 4, p_licence: false, p_insurer: 'baobab', p_cover: 'tp' });
ok(r.error?.message === 'OTHER_SAME_INSURER', 'payer cannot switch owner\'s insurer');
r = await b.rpc('create_order', { p_car_id: car.id, p_months: 8, p_licence: true, p_insurer: 'kopje', p_cover: 'tpft' });
ok(r.data?.for_other === true, 'order for someone else');
const o2 = r.data;
r = await a.from('orders').select('id').eq('id', o2.id);
ok(r.data.length === 0, 'owner does not see unpaid order by someone else');
r = await b.rpc('pay_order_test', { p_order_id: o2.id, p_method: 'card' });
ok(r.data?.status === 'paid', 'payer paid by card');
r = await a.from('documents').select('id').eq('order_id', o2.id);
ok(r.data.length === 3, 'owner gets the documents');
r = await b.from('documents').select('id');
ok(r.data.length === 0, 'payer gets no documents');
r = await a.from('orders').select('id, for_other').eq('id', o2.id);
ok(r.data.length === 1, 'owner sees the paid order');
const rc = await db.query("select count(*) from sms_outbox where purpose = 'receipt'");
ok(Number(rc.rows[0].count) === 1, 'payer receipt SMS queued');
r = await b.rpc('invite_owner', { p_plate: 'ZZZ 9999', p_phone: '+263773333333' });
ok(!r.error, 'invite owner by SMS');
r = await a.from('orders').insert({ ref: 'x', car_id: car.id, owner_id: 'x', payer_id: 'x', items: [], total: 1 });
ok(r.error, 'cannot write orders directly');
r = await mk().rpc('create_order', { p_car_id: car.id, p_months: 4, p_licence: true });
ok(r.error, 'anon cannot make orders');
// Removing a car keeps its documents
r = await a.from('cars').delete().eq('id', car.id);
ok(!r.error, 'car with orders can be removed: ' + (r.error?.message ?? ''));
r = await a.from('documents').select('id');
ok(r.data.length === 6, 'documents kept after removing car');
await db.end();
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exitCode = fails ? 1 : 0;
