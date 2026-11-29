import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import pg from 'pg';
const KEY = readFileSync('anon.txt', 'utf8').trim();
const mk = () => createClient('http://127.0.0.1:54321', KEY, { auth: { persistSession: false } });
const db = new pg.Pool({ host: '127.0.0.1', port: 54322, user: 'postgres', database: 'app' });
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };
const email = (id) => `id-${id.toLowerCase()}@users.insurance-app.internal`;
await db.query("delete from auth.users");

const a = mk();
let r = await a.auth.signUp({ email: email('632214587F42'), password: 'demo1234', options: { data: { national_id: '632214587F42', full_name: 'Tendai Moyo', phone: '+263771234567' } } });
ok(!r.error && r.data.session, 'sign up gives a session ' + (r.error?.message ?? ''));
const uid = r.data.user.id;
r = await a.from('profiles').select('id, national_id, full_name, phone').eq('id', uid).maybeSingle();
ok(r.data?.national_id === '632214587F42', 'profile created by trigger');

// mismatched id vs email is refused
r = await mk().auth.signUp({ email: email('111111111A11'), password: 'demo1234', options: { data: { national_id: '222222222B22', full_name: 'X Y', phone: '+263771234567' } } });
ok(r.error, 'mismatched ID refused: ' + r.error?.message);
// bad phone refused
r = await mk().auth.signUp({ email: email('333333333C33'), password: 'demo1234', options: { data: { national_id: '333333333C33', full_name: 'X Y', phone: '12' } } });
ok(r.error, 'bad phone refused: ' + r.error?.message);
// duplicate
r = await mk().auth.signUp({ email: email('632214587F42'), password: 'other1234', options: { data: { national_id: '632214587F42', full_name: 'Imposter', phone: '+263771111111' } } });
ok(r.error, 'duplicate refused: ' + r.error?.code + ' ' + r.error?.message);

// cannot change own national id
r = await a.from('profiles').update({ national_id: '999999999Z99' }).eq('id', uid);
ok(r.error, 'cannot change national id: ' + r.error?.message);
r = await a.from('profiles').update({ phone: '+263772222222' }).eq('id', uid);
ok(!r.error, 'can change phone');
await a.from('profiles').update({ phone: '+263771234567' }).eq('id', uid);

// cars
r = await a.from('cars').insert({ plate: 'AEX4321', make: 'Honda', model: 'Fit', year: 2012, value_usd: 5500 }).select('*').single();
ok(!r.error && r.data.owner_id === uid, 'add car ' + (r.error?.message ?? ''));
const carId = r.data.id;
r = await a.from('cars').insert({ plate: 'AEX4321', make: 'Honda', model: 'Fit' }).select('*').single();
ok(r.error?.code === '23505', 'duplicate plate refused');

// second user cannot see/edit first user's cars
const b = mk();
r = await b.auth.signUp({ email: email('081234567A12'), password: 'pass1234', options: { data: { national_id: '081234567A12', full_name: 'Rudo B', phone: '+263782345678' } } });
ok(r.data.session, 'second user signed up');
r = await b.from('cars').select('*');
ok(r.data.length === 0, 'other user sees no cars');
r = await b.from('cars').update({ make: 'Hacked' }).eq('id', carId).select('*');
ok(r.data.length === 0, 'other user cannot edit car');
r = await b.from('cars').insert({ plate: 'ZZZ1111', make: 'x', model: 'y', owner_id: uid }).select('*');
ok(r.error, 'cannot add car for someone else: ' + r.error?.message);
r = await b.from('profiles').select('*');
ok(r.data.length === 1, 'other user only sees own profile');
const anonC = mk();
r = await anonC.from('cars').select('*');
ok(r.error || r.data.length === 0, 'anon sees no cars');
r = await anonC.from('sms_outbox').select('*');
ok(r.error, 'anon cannot read sms outbox: ' + r.error?.message);
r = await b.from('password_reset_codes').select('*');
ok(r.error, 'user cannot read reset codes');

// sign in
r = await mk().auth.signInWithPassword({ email: email('632214587F42'), password: 'wrong999' });
ok(r.error?.code === 'invalid_credentials', 'wrong password: ' + r.error?.code);
r = await mk().auth.signInWithPassword({ email: email('632214587F42'), password: 'demo1234' });
ok(r.data.session, 'right password logs in');

// reset
r = await anonC.rpc('request_password_reset', { p_national_id: '000000000A00' });
ok(r.error?.message === 'NO_ACCOUNT', 'unknown id: ' + JSON.stringify(r.error));
r = await anonC.rpc('request_password_reset', { p_national_id: '632214587F42' });
ok(r.data === '+263 77 *** 4567', 'reset requested: ' + JSON.stringify(r));
r = await anonC.rpc('request_password_reset', { p_national_id: '632214587F42' });
ok(r.error?.message === 'TOO_SOON', 'second request too soon');
const sms = (await db.query("select body from sms_outbox order by id desc limit 1")).rows[0].body;
const code = sms.match(/\d{6}/)[0];
for (let i = 0; i < 5; i++) {
  r = await anonC.rpc('reset_password_with_code', { p_national_id: '632214587F42', p_code: code === '000000' ? '111111' : '000000', p_new_password: 'newpass99' });
}
ok(r.data === 'WRONG_CODE', 'wrong codes counted');
r = await anonC.rpc('reset_password_with_code', { p_national_id: '632214587F42', p_code: code, p_new_password: 'newpass99' });
ok(r.data === 'CODE_LOCKED', 'locked after 5 wrong tries: ' + r.data);
// new code after 1 minute: fake time by moving old row back
await db.query("update password_reset_codes set created_at = created_at - interval '2 minutes'");
r = await anonC.rpc('request_password_reset', { p_national_id: '63-2214587 f 42' });
ok(r.data, 'new code requested');
const code2 = (await db.query("select body from sms_outbox order by id desc limit 1")).rows[0].body.match(/\d{6}/)[0];
r = await anonC.rpc('reset_password_with_code', { p_national_id: '632214587F42', p_code: code2, p_new_password: 'short' });
ok(r.data === 'WEAK_PASSWORD', 'weak password refused');
r = await anonC.rpc('reset_password_with_code', { p_national_id: '632214587F42', p_code: code2, p_new_password: 'newpass99' });
ok(r.data === 'OK', 'reset OK: ' + JSON.stringify(r));
r = await anonC.rpc('reset_password_with_code', { p_national_id: '632214587F42', p_code: code2, p_new_password: 'again1234' });
ok(r.data === 'CODE_EXPIRED', 'code cannot be reused');
r = await mk().auth.signInWithPassword({ email: email('632214587F42'), password: 'demo1234' });
ok(r.error, 'old password no longer works');
r = await mk().auth.signInWithPassword({ email: email('632214587F42'), password: 'newpass99' });
ok(r.data.session, 'new password works');
// old session's refresh fails (sessions deleted)
r = await a.auth.refreshSession();
ok(r.error, 'old session logged out: ' + r.error?.message);
await db.end();
