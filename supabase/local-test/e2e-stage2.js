// Stage 2 browser test: options 1-4, checkout (test mode), receipt, documents, QR check, pay for someone else.
const { chromium } = require('playwright');
const pg = require('pg');
const db = new pg.Pool({ host: '127.0.0.1', port: 54322, user: 'postgres', database: 'app' });
const S = process.env.SHOTS_DIR || './shots/';
const BASE = process.env.APP_URL || 'http://localhost:8081';
(async () => {
  await db.query('delete from public.orders'); await db.query('delete from auth.users'); await db.query('delete from public.sms_outbox');
  const browser = await chromium.launch();
  const errors = [];
  const setup = async (viewport, tag) => {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(tag + ': ' + e.message));
    page.on('console', (m) => m.type() === 'error' && !/400 \(Bad Request\)/.test(m.text()) && errors.push(tag + ' console: ' + m.text()));
    const t = (id) => page.getByTestId(id).filter({ visible: true }).first();
    const vis = (x) => page.getByText(x).filter({ visible: true }).first();
    return { ctx, page, t, vis };
  };
  const signup = async ({ page, t }, id, name, phone) => {
    await page.goto(BASE + '/signup');
    await t('signup-id').fill(id); await t('signup-name').fill(name); await t('signup-phone').fill(phone);
    await t('signup-password').fill('demo1234'); await t('signup-password2').fill('demo1234'); await t('signup-submit').click();
    await page.getByText('My cars').filter({ visible: true }).first().waitFor();
  };
  const now = new Date();
  const fmt = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  async function run(tag, viewport, id, plate) {
    const A = await setup(viewport, tag);
    const { page, t, vis } = A;
    await signup(A, id, 'Tendai Moyo', '077 123 4567');
    await page.goto(BASE + '/cars/add');
    await t('car-plate').fill(plate); await t('car-make').fill('Honda'); await t('car-model').fill('Fit');
    await t('car-year').fill('2012'); await t('car-value').fill('6000');
    await t('car-insurer-msasa').click(); await t('car-cover-tp').click();
    await t('car-ins-until').fill(fmt(new Date(now.getFullYear(), now.getMonth() + 2, 15)));
    await t('car-lic-until').fill(fmt(new Date(now.getFullYear(), now.getMonth() - 1, 10)));
    await page.screenshot({ path: S + tag + '-s2-1-add-car.png', fullPage: true });
    await t('car-submit').click();
    await t('option-1').waitFor();
    await page.screenshot({ path: S + tag + '-s2-2-car-home.png' });
    // Option 1: licence, 8 months: 40 + 10 penalty + 20 radio = 70
    await t('option-1').click();
    await t('term-8').click();
    await page.getByTestId('total').filter({ hasText: 'US$70.00' }).first().waitFor();
    await page.screenshot({ path: S + tag + '-s2-3-licence.png', fullPage: true });
    await t('continue-to-payment').click();
    await t('pay').waitFor();
    await t('pay-phone').fill('');
    await t('pay').click();
    await vis('Type the mobile number').waitFor();
    await t('pay-phone').fill('077 123 4567');
    await page.screenshot({ path: S + tag + '-s2-4-checkout.png', fullPage: true });
    await t('pay').click();
    await t('paid-title').waitFor({ timeout: 15000 });
    const code = await t('collection-code').innerText();
    if (!/^CHG-[A-Z0-9]{4}-\d{2}$/.test(code)) throw new Error('bad code ' + code);
    await page.screenshot({ path: S + tag + '-s2-5-receipt.png', fullPage: true });
    await t('doc-zinara').click();
    await vis('Digital copy').waitFor();
    await page.getByLabel('QR code to check this document').first().waitFor();
    await page.screenshot({ path: S + tag + '-s2-6-digital-copy.png', fullPage: true });
    await page.goBack();
    await t('done').click();
    await t('option-4').waitFor();
    if (!(await vis('Valid until').count())) throw new Error('licence status not updated');
    // Option 4: compare quotes, comprehensive, switch insurer
    await t('option-4').click();
    await t('cover-comp').click();
    await t('quote-baobab').waitFor();
    await page.screenshot({ path: S + tag + '-s2-7-quotes.png', fullPage: true });
    await t('add-licence').click(); // licence already paid, untick
    await t('choose-baobab').click();
    await t('method-card').click();
    await t('pay').click();
    await t('paid-title').waitFor({ timeout: 15000 });
    await t('done').click();
    await vis('Renew with Baobab Cover').waitFor();
    // Option 2 renew (now baobab, comprehensive)
    await t('option-2').click();
    await vis('Baobab Cover').waitFor();
    await page.screenshot({ path: S + tag + '-s2-8-renew.png', fullPage: true });
    await page.goBack();
    await t('car-documents').click();
    await t('docs-insurance').waitFor();
    await page.screenshot({ path: S + tag + '-s2-9-documents.png', fullPage: true });

    // Someone else pays for this car
    const B = await setup(viewport, tag + '-B');
    await signup(B, tag === 'phone' ? '081234567A12' : '091234567B12', 'Rudo Banda', '078 234 5678');
    await B.page.goto(BASE + '/other');
    await B.t('other-plate').fill('ZZZ 9999'); await B.t('other-find').click();
    await B.t('other-not-found').waitFor();
    await B.t('invite-phone').fill('077 333 3333'); await B.t('invite-send').click();
    await B.vis('Invite sent').waitFor();
    await B.t('other-plate').fill(plate.toLowerCase()); await B.t('other-find').click();
    await B.t('other-found').waitFor();
    await B.page.screenshot({ path: S + tag + '-s2-10-other-found.png', fullPage: true });
    if (await B.page.getByText('Tendai').count()) throw new Error('owner name leaked');
    await B.t('other-licence').click(); // only insurance
    await B.t('other-continue').click();
    await B.t('method-innbucks').click();
    await B.t('pay').click();
    await B.vis('The owner has their documents').waitFor({ timeout: 15000 });
    await B.page.screenshot({ path: S + tag + '-s2-11-other-paid.png', fullPage: true });

    // QR check, logged out
    const vc = (await db.query("select d.verify_code from documents d join profiles p on p.id = d.owner_id where p.national_id = $1 and d.kind = 'insurance' order by d.valid_from asc limit 1", [id.replace(/[^0-9A-Z]/g, '')])).rows[0].verify_code;
    const V = await setup(viewport, tag + '-V');
    await V.page.goto(BASE + '/verify/' + vc);
    await V.vis('Genuine and valid').waitFor();
    await V.page.screenshot({ path: S + tag + '-s2-12-verify.png', fullPage: true });
    await V.page.goto(BASE + '/verify/WRONGCODE1');
    await V.vis('Not found').waitFor();
    console.log(tag, 'stage 2 flow OK');
    await A.ctx.close(); await B.ctx.close(); await V.ctx.close();
  }
  try {
    await run('phone', { width: 390, height: 844 }, '632214587F42', 'AEX 4321');
    await run('pc', { width: 1366, height: 860 }, '082214587F42', 'ADB 1234');
  } catch (e) {
    console.error('E2E FAIL', e.message); process.exitCode = 1;
    for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: S + 'fail-' + Math.random().toString(36).slice(2, 6) + '.png' }).catch(() => {});
  }
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close(); await db.end();
})();
