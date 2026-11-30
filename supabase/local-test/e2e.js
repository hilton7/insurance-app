const { chromium } = require('playwright');
const pg = require('pg');
const db = new pg.Pool({ host: '127.0.0.1', port: 54322, user: 'postgres', database: 'app' });
const S = '/tmp/claude-0/shots/';
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  async function run(name, viewport) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(name + ': ' + e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(name + ' console: ' + m.text()));
    const t = (id) => page.getByTestId(id).filter({ visible: true }).first();
    const vis = (x) => page.getByText(x).filter({ visible: true }).first();
    const id = name === 'phone' ? '63-2214587 F 42' : '08-1234567 A 12';
    const plate = name === 'phone' ? 'AEX 4321' : 'ADB 1234';
    await page.goto('http://localhost:8081/');
    await t('login-submit').waitFor();
    await page.screenshot({ path: S + name + '-1-login.png' });
    // wrong login
    await t('login-id').fill(id); await t('login-password').fill('nope1234'); await t('login-submit').click();
    await vis("don’t match").waitFor();
    await vis('Create account').click();
    await t('signup-submit').waitFor();
    await t('signup-submit').click();
    await vis('Please type your full name.').waitFor();
    await page.screenshot({ path: S + name + '-2-signup-errors.png' });
    await t('signup-id').fill(id); await t('signup-name').fill('Tendai Moyo'); await t('signup-phone').fill('077 123 4567');
    await t('signup-password').fill('demo1234'); await t('signup-password2').fill('demo1234'); await t('signup-submit').click();
    await vis('No cars yet').waitFor();
    await page.screenshot({ path: S + name + '-3-no-cars.png' });
    await t('add-first-car').click();
    await t('car-plate').fill(plate.toLowerCase()); await t('car-make').fill('Honda'); await t('car-model').fill('Fit');
    await t('car-year').fill('2012'); await t('car-value').fill('5500'); await t('car-insurer-__other').click(); await t('car-other-insurer').fill('Zimnat');
    await t('car-ins-until').fill('15/12/2026'); await t('car-lic-until').fill('31/01/2026');
    await page.screenshot({ path: S + name + '-4-add-car.png' });
    await t('car-submit').click();
    await t('option-4').waitFor();
    await page.screenshot({ path: S + name + '-5-car-home.png' });
    await t('option-4').click();
    await vis('Quotes for your').waitFor();
    await page.goBack();
    await t('edit-car').click();
    await t('car-model').fill('Fit Hybrid'); await t('car-submit').click();
    await vis('Honda Fit Hybrid').waitFor();
    await page.goto('http://localhost:8081/');
    await vis('Honda Fit Hybrid').waitFor();
    // second car
    await vis('+ Add a car').click();
    await t('car-plate').fill('AAA 1111'); await t('car-make').fill('Toyota'); await t('car-model').fill('Corolla');
    await t('car-submit').click(); await t('option-1').waitFor();
    await page.goto('http://localhost:8081/');
    await vis('Toyota Corolla').waitFor();
    await page.screenshot({ path: S + name + '-6-my-cars.png' });
    // reload keeps login
    await page.reload(); await vis('Toyota Corolla').waitFor();
    // remove a car
    await vis('Toyota Corolla').click(); await t('edit-car').click();
    await t('remove-car').click(); await t('remove-confirm').click();
    await vis('Honda Fit Hybrid').waitFor();
    if (await page.getByText('Toyota Corolla').filter({ visible: true }).count()) throw new Error('car not removed');
    // account + logout
    await t('account-button').click(); await t('logout').waitFor();
    await page.screenshot({ path: S + name + '-7-account.png' });
    await t('logout').click(); await t('login-submit').waitFor();
    // forgot password
    await vis('Forgot password?').click();
    await t('forgot-id').fill(id); await t('forgot-submit').click();
    await t('reset-code').waitFor();
    const body = (await db.query("select body from sms_outbox order by id desc limit 1")).rows[0].body;
    await t('reset-code').fill('000001'); await t('reset-password').fill('newpass99'); await t('reset-submit').click();
    await vis('That code is not right').waitFor();
    await page.screenshot({ path: S + name + '-8-reset.png' });
    await t('reset-code').fill(body.match(/\d{6}/)[0]); await t('reset-submit').click();
    await t('reset-done').waitFor(); await t('reset-done').click();
    await t('login-id').fill(id); await t('login-password').fill('newpass99'); await t('login-submit').click();
    await vis('Honda Fit Hybrid').waitFor();
    console.log(name, 'flow OK');
    await ctx.close();
  }
  try {
    await run('phone', { width: 390, height: 844 });
    await run('pc', { width: 1366, height: 860 });
  } catch (e) { console.error('E2E FAIL', e.message); process.exitCode = 1; for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: S + 'fail.png' }); }
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close(); await db.end();
})();
