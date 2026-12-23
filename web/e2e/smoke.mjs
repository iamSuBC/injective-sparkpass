// Smoke test for the built web demo.
//   npm run build && npm run e2e        (starts `vite preview` itself)
//   BASE_URL=https://iamsubc.github.io/injective-sparkpass/ npm run e2e   (against a live site)
// Uses the bundled Playwright; falls back to a locally installed Chrome if Playwright's browser is missing.
import { chromium } from 'playwright';
import { preview } from 'vite';

const EXTERNAL = process.env.BASE_URL;
let server;
let base = EXTERNAL;

if (!base) {
  server = await preview({ preview: { host: '127.0.0.1', port: 4173 } });
  base = server.resolvedUrls?.local?.[0] ?? 'http://127.0.0.1:4173/';
}

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: 'chrome' });
  }
}

const results = [];
const errors = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) throw new Error(`Assertion failed: ${name}${detail ? ` (${detail})` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runSection(name, fn) {
  console.log(`\n▸ ${name}`);
  try {
    await fn();
  } catch (err) {
    results.push({ name, ok: false, detail: String(err.message || err) });
    console.log(`  ✗ ${name} aborted: ${err.message || err}`);
  }
}

const browser = await launchBrowser();

// ---------------------------------------------------------------------------
// Desktop: full visitor journey
// ---------------------------------------------------------------------------
await runSection('desktop · visitor journey', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  check('page title', (await page.title()).includes('SparkPass'));
  check('landing headline', (await page.locator('.hero-title').innerText()).includes('不撒币'));

  // --- guide pill starts at 0/3
  await page.waitForSelector('.guide__pill');
  check('guide starts at 0/3', (await page.locator('.guide__count').innerText()) === '0/3');

  // --- step 1: claim
  await page.locator('.guide__pill').click();
  await page.waitForSelector('.guide__panel');
  await page.locator('.guide__step').nth(0).click();
  await page.waitForSelector('.coupon-grid');
  await page.locator('button', { hasText: '立即领取' }).first().click();
  await page.waitForSelector('button:has-text("去使用")', { timeout: 5000 });
  check('coupon claimed (1 usable pass)', (await page.locator('button', { hasText: '去使用' }).count()) === 1);
  check('nav badge shows 1 pass', (await page.locator('.nav-dot').innerText()) === '1');
  check('guide advanced to 1/3', (await page.locator('.guide__count').innerText()) === '1/3');

  // --- step 2: trade with the pass
  await page.locator('.guide__pill').click();
  await page.waitForSelector('.guide__panel');
  await page.locator('.guide__step').nth(1).click();
  await page.waitForSelector('.amount-input input');
  await page.locator('.amount-input input').fill('500');
  await page.locator('button', { hasText: '确认' }).last().click();
  await page.waitForSelector('.modal--success', { timeout: 8000 });
  const modal = (await page.locator('.modal--success').innerText()).replace(/\s+/g, ' ');
  check('settlement modal shown', modal.includes('用券成功'));
  check('rebate is $0.20 on a $500 trade', modal.includes('+$0.20'));
  check('gas sponsored in INJ', modal.includes('0.0000104 INJ'));
  check('net paid is $500.80', modal.includes('$500.80'));
  await page.keyboard.press('Escape');
  await page.waitForSelector('.modal--success', { state: 'detached', timeout: 3000 });
  check('Escape closes the success modal', true);
  check('guide advanced to 2/3', (await page.locator('.guide__count').innerText()) === '2/3');

  // --- step 3: sponsor + ledger
  await page.locator('.guide__pill').click();
  await page.waitForSelector('.guide__panel');
  await page.locator('.guide__step').nth(2).click();
  await page.waitForSelector('.kpi-card');
  check('sponsor dashboard has 4 KPI cards', (await page.locator('.kpi-card').count()) === 4);
  check('guide completes at 3/3', (await page.locator('.guide__count').innerText()) === '3/3');

  await page.locator('button', { hasText: '新建活动' }).first().click();
  await page.waitForSelector('.modal--form');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.modal--form', { state: 'detached', timeout: 3000 });
  check('Escape closes the new-campaign modal', true);

  await page.locator('.nav-tab', { hasText: '链上账本' }).first().click();
  await page.waitForSelector('.ledger-row');
  const rows = await page.locator('.ledger-row').count();
  check('ledger lists events', rows >= 15, `${rows} rows`);
  await page.locator('.filter-chip', { hasText: '返现' }).click();
  await page.waitForTimeout(300);
  check('rebate filter returns rows', (await page.locator('.ledger-row').count()) >= 2);

  // --- persistence
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.guide__pill');
  check('state survives a reload (pass kept)', (await page.locator('.nav-dot').innerText()) === '1');
  check('guide progress survives a reload', (await page.locator('.guide__count').innerText()) === '3/3');

  // --- reset
  await page.locator('.nav-tab', { hasText: '链上账本' }).first().click();
  await page.waitForSelector('button:has-text("重置演示数据")');
  await page.locator('button', { hasText: '重置演示数据' }).click();
  await page.waitForSelector('.hero-title');
  check('reset returns to a clean demo', (await page.locator('.guide__count').innerText()) === '0/3');
  check('reset clears claimed passes', (await page.locator('.nav-dot').count()) === 0);

  await ctx.close();
});

// ---------------------------------------------------------------------------
// Mobile: layout sanity at 390px
// ---------------------------------------------------------------------------
await runSection('mobile 390px · layout', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`mobile pageerror: ${e}`));
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('.nav-tab');

  const tabs = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.nav-tab')).map((t) => {
      const r = t.getBoundingClientRect();
      return { left: r.left, right: r.right, text: t.textContent.trim() };
    }),
  );
  check('all 5 nav tabs fit on screen', tabs.length === 5 && tabs.every((t) => t.right <= 390 && t.left >= 0));

  for (const label of ['首页', '领券中心', '体验交易', '活动后台', '链上账本']) {
    await page.locator('.nav-tab', { hasText: label }).first().click();
    await page.waitForTimeout(450);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow on ${label}`, overflow === 0, `${overflow}px`);
  }
  await ctx.close();
});

// ---------------------------------------------------------------------------
// Console / page errors
// ---------------------------------------------------------------------------
await runSection('runtime errors', async () => {
  check('no console or page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
});

await browser.close();
if (server) await new Promise((resolve) => server.httpServer.close(resolve));

const failed = results.filter((r) => !r.ok);
console.log(`\n${failed.length === 0 ? '✓ PASS' : '✗ FAIL'} — ${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
