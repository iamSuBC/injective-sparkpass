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

// Fonts are visual only; serving empty CSS keeps smoke runs immune to Google Fonts CDN stalls.
async function newContext(browser, opts) {
  const ctx = await browser.newContext(opts);
  await ctx.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  return ctx;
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
  const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  check('page title', (await page.title()).includes('SparkPass'));
  check('landing headline', (await page.locator('.hero-title').innerText()).includes('不空投'));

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
// Multilingual: 13 languages (zh / en / ja / ko / es / pt / ru / tr / fr / vi /
// id / hi / ar RTL), menu picker, persistence
// ---------------------------------------------------------------------------
async function pickLanguage(page, label) {
  await page.locator('.lang-toggle').click();
  await page.waitForSelector('.lang-menu');
  await page.locator('.lang-menu__item', { hasText: label }).click();
  await page.waitForSelector('.lang-menu', { state: 'detached' });
}

await runSection('multilingual · 13 languages + RTL', async () => {
  const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, locale: 'en-US' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`i18n pageerror: ${e}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`i18n console: ${m.text()}`);
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  check('en-US browser boots in English', (await page.locator('.hero-title').innerText()).includes("Don't airdrop"));
  check('html lang is en', (await page.evaluate(() => document.documentElement.lang)) === 'en');
  check('html dir is ltr', (await page.evaluate(() => document.documentElement.dir)) === 'ltr');
  check('nav is English', (await page.locator('.nav-tab').first().innerText()).includes('Home'));
  check('title is English', (await page.title()).includes('Experience Pass'));

  // language menu lists all thirteen languages
  await page.locator('.lang-toggle').click();
  await page.waitForSelector('.lang-menu');
  check('language menu offers 13 languages', (await page.locator('.lang-menu__item').count()) === 13);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.lang-menu', { state: 'detached', timeout: 2000 });
  check('Escape closes the language menu', true);

  // --- Chinese
  await pickLanguage(page, '中文');
  await page.waitForFunction(() => document.documentElement.lang === 'zh-CN');
  check('menu switches to Chinese', (await page.locator('.hero-title').innerText()).includes('不空投'));
  check('title switches to Chinese', (await page.title()).includes('体验券'));
  await page.reload({ waitUntil: 'networkidle' });
  check('language choice survives reload', (await page.locator('.hero-title').innerText()).includes('不空投'));

  // --- Japanese
  await pickLanguage(page, '日本語');
  await page.waitForFunction(() => document.documentElement.lang === 'ja');
  check('Japanese html lang', (await page.evaluate(() => document.documentElement.lang)) === 'ja');
  check('Japanese hero title', (await page.locator('.hero-title').innerText()).includes('体験パス'));
  check('Japanese nav', (await page.locator('.nav-tab').first().innerText()).includes('ホーム'));
  check('Japanese page title', (await page.title()).includes('エクスペリエンスパス'));
  check('Japanese dir is ltr', (await page.evaluate(() => document.documentElement.dir)) === 'ltr');
  await page.reload({ waitUntil: 'networkidle' });
  check('Japanese survives reload', (await page.locator('.hero-title').innerText()).includes('体験パス'));

  // --- Arabic (RTL)
  await pickLanguage(page, 'العربية');
  await page.waitForFunction(() => document.documentElement.lang === 'ar');
  check('Arabic html lang', (await page.evaluate(() => document.documentElement.lang)) === 'ar');
  check('Arabic sets dir=rtl', (await page.evaluate(() => document.documentElement.dir)) === 'rtl');
  check('Arabic hero title', (await page.locator('.hero-title').innerText()).includes('لا توزيع مجاني'));
  check('Arabic nav', (await page.locator('.nav-tab').first().innerText()).includes('الرئيسية'));
  check('Arabic page title', (await page.title()).includes('تصاريح تجربة'));
  const arOverflowHome = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow on Arabic home (desktop)', arOverflowHome === 0, `${arOverflowHome}px`);
  await page.locator('.nav-tab', { hasText: 'الاستلام' }).first().click();
  await page.waitForSelector('.coupon-grid');
  const arOverflowClaim = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow on Arabic claim page (desktop)', arOverflowClaim === 0, `${arOverflowClaim}px`);
  await page.locator('.nav-tab').first().click();
  await page.waitForSelector('.hero-title');
  await page.reload({ waitUntil: 'networkidle' });
  check('Arabic survives reload', (await page.evaluate(() => document.documentElement.dir)) === 'rtl');

  // --- Vietnamese
  await pickLanguage(page, 'Tiếng Việt');
  await page.waitForFunction(() => document.documentElement.lang === 'vi');
  check('Vietnamese html lang', (await page.evaluate(() => document.documentElement.lang)) === 'vi');
  check('Vietnamese dir is ltr', (await page.evaluate(() => document.documentElement.dir)) === 'ltr');
  check('Vietnamese hero title', (await page.locator('.hero-title').innerText()).includes('Đừng airdrop'));
  check('Vietnamese nav', (await page.locator('.nav-tab').first().innerText()).includes('Trang chủ'));
  check('Vietnamese page title', (await page.title()).includes('Vé trải nghiệm'));

  // --- the remaining eight languages (Korean, Spanish, Portuguese, Russian,
  //     Turkish, French, Indonesian, Hindi)
  const moreLangs = [
    { label: '한국어', name: 'Korean', code: 'ko', hero: '에어드랍 대신', nav: '홈', title: '체험 패스' },
    { label: 'Español', name: 'Spanish', code: 'es', hero: 'Nada de airdrops', nav: 'Inicio', title: 'Pase de experiencia' },
    { label: 'Português', name: 'Portuguese', code: 'pt-BR', hero: 'Nada de airdrop', nav: 'Início', title: 'Passe de experiência' },
    { label: 'Русский', name: 'Russian', code: 'ru', hero: 'Никаких аирдропов', nav: 'Главная', title: 'Пропуск опыта' },
    { label: 'Türkçe', name: 'Turkish', code: 'tr', hero: 'Airdrop dağıtma', nav: 'Ana sayfa', title: 'Deneyim Bileti' },
    { label: 'Français', name: 'French', code: 'fr', hero: 'Distribuez des pass', nav: 'Accueil', title: 'Pass expérience' },
    { label: 'Bahasa Indonesia', name: 'Indonesian', code: 'id', hero: 'Jangan airdrop', nav: 'Beranda', title: 'Pass Pengalaman' },
    { label: 'हिन्दी', name: 'Hindi', code: 'hi', hero: 'एयरड्रॉप नहीं', nav: 'होम', title: 'एक्सपीरियंस पास' },
  ];
  for (const l of moreLangs) {
    await pickLanguage(page, l.label);
    await page.waitForFunction((code) => document.documentElement.lang === code, l.code);
    check(`${l.name} html lang`, (await page.evaluate(() => document.documentElement.lang)) === l.code);
    check(`${l.name} dir is ltr`, (await page.evaluate(() => document.documentElement.dir)) === 'ltr');
    check(`${l.name} hero title`, (await page.locator('.hero-title').innerText()).includes(l.hero));
    check(`${l.name} nav`, (await page.locator('.nav-tab').first().innerText()).includes(l.nav));
    check(`${l.name} page title`, (await page.title()).includes(l.title));
  }

  // --- Korean survives a reload
  await pickLanguage(page, '한국어');
  await page.waitForFunction(() => document.documentElement.lang === 'ko');
  await page.reload({ waitUntil: 'networkidle' });
  check('Korean survives reload', (await page.locator('.hero-title').innerText()).includes('에어드랍 대신'));
  check('Korean html lang after reload', (await page.evaluate(() => document.documentElement.lang)) === 'ko');

  // --- back to English and walk the whole flow in English
  await pickLanguage(page, 'English');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  await page.locator('.nav-tab', { hasText: 'Claim' }).first().click();
  await page.waitForSelector('.coupon-grid');
  check('claim page in English', (await page.locator('.page-title').innerText()) === 'Claim Center');
  await page.locator('button', { hasText: 'Claim now' }).first().click();
  await page.waitForSelector('button:has-text("Use it")', { timeout: 5000 });
  check('claim toast in English', (await page.locator('.toast').last().innerText()).includes('Pass claimed'));

  await page.locator('button', { hasText: 'Use it' }).first().click();
  await page.waitForSelector('.amount-input input');
  check('trading desk in English', (await page.locator('.page-title').innerText()) === 'Trading Desk');
  await page.locator('button', { hasText: 'Confirm buy' }).click();
  await page.waitForSelector('.modal--success', { timeout: 8000 });
  const modal = (await page.locator('.modal--success').innerText()).replace(/\s+/g, ' ');
  check(
    'English settlement modal',
    modal.includes('Pass redeemed') && modal.includes('+$0.20') && modal.includes('$500.80'),
  );
  await page.keyboard.press('Escape');
  await page.waitForSelector('.modal--success', { state: 'detached', timeout: 3000 });

  await page.locator('.nav-tab', { hasText: 'Sponsor' }).first().click();
  await page.waitForSelector('.kpi-card');
  check('sponsor console in English', (await page.locator('.page-title').innerText()) === 'Sponsor Console');
  await page.locator('.nav-tab', { hasText: 'Ledger' }).first().click();
  await page.waitForSelector('.ledger-row');
  check('ledger in English', (await page.locator('.page-title').innerText()) === 'On-chain Ledger');
  check(
    'ledger events translated',
    (await page.locator('.ledger-row').first().innerText()).includes('bought'),
  );

  await ctx.close();
});

// ---------------------------------------------------------------------------
// Browser language auto-detection (all non-English locales)
// ---------------------------------------------------------------------------
await runSection('multilingual · browser auto-detect', async () => {
  const cases = [
    { locale: 'ja-JP', lang: 'ja', dir: 'ltr', needle: '体験パス' },
    { locale: 'ko-KR', lang: 'ko', dir: 'ltr', needle: '에어드랍 대신' },
    { locale: 'es-ES', lang: 'es', dir: 'ltr', needle: 'Nada de airdrops' },
    { locale: 'pt-BR', lang: 'pt-BR', dir: 'ltr', needle: 'Nada de airdrop' },
    { locale: 'ru-RU', lang: 'ru', dir: 'ltr', needle: 'Никаких аирдропов' },
    { locale: 'tr-TR', lang: 'tr', dir: 'ltr', needle: 'Airdrop dağıtma' },
    { locale: 'fr-FR', lang: 'fr', dir: 'ltr', needle: 'Distribuez des pass' },
    { locale: 'vi-VN', lang: 'vi', dir: 'ltr', needle: 'Đừng airdrop' },
    { locale: 'id-ID', lang: 'id', dir: 'ltr', needle: 'Jangan airdrop' },
    { locale: 'hi-IN', lang: 'hi', dir: 'ltr', needle: 'एयरड्रॉप नहीं' },
    { locale: 'ar-SA', lang: 'ar', dir: 'rtl', needle: 'لا توزيع مجاني' },
  ];
  for (const c of cases) {
    const ctx = await newContext(browser, { viewport: { width: 1440, height: 900 }, locale: c.locale });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`i18n pageerror: ${e}`));
    await page.goto(base, { waitUntil: 'networkidle' });
    const state = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
    }));
    check(`${c.locale} browser boots in ${c.lang}`, state.lang === c.lang, state.lang);
    check(`${c.locale} dir is ${c.dir}`, state.dir === c.dir, state.dir);
    check(`${c.locale} hero is localized`, (await page.locator('.hero-title').innerText()).includes(c.needle));
    await ctx.close();
  }
});

// ---------------------------------------------------------------------------
// Mobile: layout sanity at 390px
// ---------------------------------------------------------------------------
await runSection('mobile 390px · layout', async () => {
  const ctx = await newContext(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'zh-CN' });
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

  const toggleBox = await page.locator('.lang-toggle').boundingBox();
  check('language toggle visible on mobile', Boolean(toggleBox) && toggleBox.x >= 0 && toggleBox.x + toggleBox.width <= 390);

  for (const label of ['首页', '领券中心', '体验交易', '活动后台', '链上账本']) {
    await page.locator('.nav-tab', { hasText: label }).first().click();
    await page.waitForTimeout(450);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow on ${label}`, overflow === 0, `${overflow}px`);
  }

  // Arabic on a phone: menu stays on screen, RTL layout, no overflow on any page
  await page.locator('.nav-tab').first().click();
  await page.waitForSelector('.hero-title');
  await page.locator('.lang-toggle').click();
  await page.waitForSelector('.lang-menu');
  const menuBox = await page.locator('.lang-menu').boundingBox();
  check('language menu fits on mobile', Boolean(menuBox) && menuBox.x >= 0 && menuBox.x + menuBox.width <= 390);
  check(
    '13-language menu stays inside the mobile viewport',
    Boolean(menuBox) && menuBox.y >= 0 && menuBox.y + menuBox.height <= 844,
    menuBox ? `${Math.round(menuBox.y)}..${Math.round(menuBox.y + menuBox.height)}` : 'no box',
  );
  await page.locator('.lang-menu__item', { hasText: 'العربية' }).click();
  await page.waitForFunction(() => document.documentElement.lang === 'ar');
  check('mobile switches to Arabic RTL', (await page.evaluate(() => document.documentElement.dir)) === 'rtl');
  for (const label of ['الرئيسية', 'الاستلام', 'التداول', 'الراعي', 'السجل']) {
    await page.locator('.nav-tab', { hasText: label }).first().click();
    await page.waitForTimeout(450);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow on Arabic ${label}`, overflow === 0, `${overflow}px`);
  }

  // Korean on a phone: home renders and does not overflow
  await page.locator('.lang-toggle').click();
  await page.waitForSelector('.lang-menu');
  await page.locator('.lang-menu__item', { hasText: '한국어' }).click();
  await page.waitForFunction(() => document.documentElement.lang === 'ko');
  await page.locator('.nav-tab').first().click();
  await page.waitForSelector('.hero-title');
  check('mobile switches to Korean', (await page.locator('.hero-title').innerText()).includes('에어드랍 대신'));
  const koOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check('no horizontal overflow on Korean home (mobile)', koOverflow === 0, `${koOverflow}px`);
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
