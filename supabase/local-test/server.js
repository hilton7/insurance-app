// Tiny local stand-in for Supabase's gateway, for testing only.
// /auth/v1/* -> real GoTrue on :9999. /rest/v1/* -> a minimal PostgREST subset run
// against Postgres with the caller's role and JWT claims, so RLS is really applied.
const http = require('http');
const crypto = require('crypto');
const { Pool, types } = require('pg');
types.setTypeParser(1082, (v) => v);

const SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long';
const pool = new Pool({ host: '127.0.0.1', port: 54322, user: 'postgres', database: 'app' });

function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function sign(payload) {
  const h = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64url(JSON.stringify(payload));
  const s = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${s}`;
}
function verify(token) {
  const [h, p, s] = token.split('.');
  const want = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url');
  if (want !== s) throw new Error('bad jwt');
  const claims = JSON.parse(Buffer.from(p, 'base64url').toString());
  if (claims.exp && claims.exp * 1000 < Date.now()) throw new Error('jwt expired');
  return claims;
}
if (process.argv[2] === 'anon') { console.log(sign({ role: 'anon', iss: 'supabase', exp: 4102444800 })); process.exit(0); }

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,PUT,OPTIONS',
  'Access-Control-Expose-Headers': '*',
};
const ident = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error('bad ident ' + s); return `"${s}"`; };

function parseQuery(url) {
  const filters = []; let select = '*'; let order = null;
  for (const [k, v] of url.searchParams) {
    if (k === 'select') select = v;
    else if (k === 'order') order = v;
    else if (k === 'limit' || k === 'offset' || k === 'columns') {}
    else { const m = v.match(/^(eq|neq|gt|lt|gte|lte)\.(.*)$/); if (!m) throw new Error('unsupported filter ' + v); filters.push([k, m[1], m[2]]); }
  }
  return { filters, select, order };
}
const OPS = { eq: '=', neq: '<>', gt: '>', lt: '<', gte: '>=', lte: '<=' };

async function rest(req, res, body) {
  const url = new URL(req.url, 'http://x');
  const auth = (req.headers.authorization || '').replace(/^Bearer /, '');
  let claims;
  try { claims = verify(auth || req.headers.apikey); } catch (e) { return send(res, 401, { message: e.message }); }
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await client.query(`set local role ${ident(claims.role)}`);
    const path = url.pathname.replace(/^\/rest\/v1\//, '');
    let result;
    if (path.startsWith('rpc/')) {
      const fn = ident(path.slice(4));
      const args = JSON.parse(body || '{}');
      const keys = Object.keys(args);
      const meta = (await client.query(`select p.proretset, t.typtype from pg_proc p join pg_type t on t.oid = p.prorettype where p.proname = $1 and p.pronamespace = 'public'::regnamespace limit 1`, [path.slice(4)])).rows[0];
      const call = `public.${fn}(${keys.map((k, i) => `${ident(k)} => $${i + 1}`).join(', ')})`;
      const vals = keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k]));
      if (meta && (meta.proretset || meta.typtype === 'c')) {
        const r = await client.query(`select * from ${call}`, vals);
        result = meta.proretset ? r.rows : (r.rows[0] && Object.values(r.rows[0]).some((v) => v !== null) ? r.rows[0] : null);
      } else {
        const r = await client.query(`select ${call} as r`, vals);
        result = r.rows[0].r;
      }
      await client.query('commit');
      return send(res, 200, result);
    }
    const table = 'public.' + ident(path);
    const { filters, select, order } = parseQuery(url);
    const params = [];
    const where = filters.map(([col, op, val]) => { params.push(val); return `${ident(col)} ${OPS[op]} $${params.length}`; });
    const cols = select === '*' ? '*' : select.split(',').map((c) => ident(c.trim())).join(', ');
    const whereSql = where.length ? ' where ' + where.join(' and ') : '';
    const returning = (req.headers.prefer || '').includes('return=representation') ? ` returning ${cols}` : '';
    let sql;
    if (req.method === 'GET') {
      let orderSql = '';
      if (order) { const [c, dir] = order.split('.'); orderSql = ` order by ${ident(c)} ${dir === 'desc' ? 'desc' : 'asc'}`; }
      sql = `select ${cols} from ${table}${whereSql}${orderSql}`;
    } else if (req.method === 'POST') {
      const row = JSON.parse(body);
      const rows = Array.isArray(row) ? row : [row];
      const keys = Object.keys(rows[0]);
      const vals = rows.map((r) => '(' + keys.map((k) => { params.push(r[k]); return `$${params.length}`; }).join(', ') + ')');
      sql = `insert into ${table} (${keys.map(ident).join(', ')}) values ${vals.join(', ')}${returning}`;
    } else if (req.method === 'PATCH') {
      const row = JSON.parse(body);
      const sets = Object.keys(row).map((k) => { params.push(row[k]); return `${ident(k)} = $${params.length}`; });
      // filters were numbered first; renumber by rebuilding
      const p2 = []; const w2 = filters.map(([col, op, val]) => { p2.push(val); return `${ident(col)} ${OPS[op]} $${p2.length}`; });
      const s2 = Object.keys(row).map((k) => { p2.push(row[k]); return `${ident(k)} = $${p2.length}`; });
      params.length = 0; params.push(...p2);
      sql = `update ${table} set ${s2.join(', ')}${w2.length ? ' where ' + w2.join(' and ') : ''}${returning}`;
      void sets;
    } else if (req.method === 'DELETE') {
      sql = `delete from ${table}${whereSql}${returning}`;
    } else throw new Error('method');
    const r = await client.query(sql, params);
    await client.query('commit');
    const single = (req.headers.accept || '').includes('vnd.pgrst.object');
    if (single) {
      if (r.rows.length !== 1) return send(res, 406, { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned', details: `The result contains ${r.rows.length} rows`, hint: null });
      return send(res, req.method === 'POST' ? 201 : 200, r.rows[0]);
    }
    if (req.method !== 'GET' && !returning) return send(res, 204, null);
    return send(res, req.method === 'POST' ? 201 : 200, r.rows);
  } catch (e) {
    await client.query('rollback').catch(() => {});
    const status = e.code === '23505' ? 409 : e.code === '42501' ? 403 : 400;
    return send(res, status, { code: e.code || 'X', message: e.message, details: e.detail || null, hint: e.hint || null });
  } finally {
    client.release();
  }
}

function send(res, status, obj) {
  res.writeHead(status, { ...cors, 'Content-Type': 'application/json' });
  res.end(obj === null ? '' : JSON.stringify(obj));
}

http.createServer((req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    if (req.url.startsWith('/auth/v1/')) {
      const p = http.request({ host: '127.0.0.1', port: 9999, path: req.url.slice('/auth/v1'.length), method: req.method, headers: { ...req.headers, host: '127.0.0.1:9999' } }, (pr) => {
        const h = Object.fromEntries(Object.entries(pr.headers).filter(([k]) => !k.startsWith('access-control'))); res.writeHead(pr.statusCode, { ...h, ...cors });
        pr.pipe(res);
      });
      p.on('error', (e) => send(res, 502, { message: e.message }));
      p.end(body);
      return;
    }
    if (req.url.startsWith('/rest/v1/')) return rest(req, res, body).catch((e) => send(res, 500, { message: e.message }));
    send(res, 404, { message: 'not found' });
  });
}).listen(54321, () => console.log('shim on 54321'));
