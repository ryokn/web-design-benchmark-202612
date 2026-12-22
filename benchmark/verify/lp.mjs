// 5つの LP を同じ手順で操作して調べ、結果を benchmark/results/<エンジン>-<dir>.json に保存する。
// 使い方: PLAYWRIGHT=<playwright の index.mjs> node benchmark/verify/lp.mjs <chrome|webkit> [dir ...]
// 約1分かかる。chrome と webkit は同時に実行しない（負荷で時間切れになる）。
import fs from 'node:fs';
import path from 'node:path';
import { serve, ROOT } from './serve.mjs';
import { MODELS } from './models.mjs';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
const engine = process.argv[2] === 'webkit' ? 'webkit' : 'chrome';
const dirs = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(MODELS);
const { server, url: base } = await serve();
const DESKTOP = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const INVALID = ['abc', 'taro@', '@example.com', 'taro yamada@example.com', 'taro@example'];

// ページ内で使う共通関数
const PAGE = () => {
  const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true, opacityProperty: true })); };
  const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.id || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  window.__v = {
    shown,
    // 横にはみ出した要素。ページ自体の overflow-x で隠れているものも数え、途中の枠で切り抜かれたものは除く
    spill() {
      const out = [], w = document.documentElement.clientWidth;
      for (const e of document.body.querySelectorAll('*')) {
        if (e.closest('svg') && e.tagName !== 'svg') continue;
        const r = e.getBoundingClientRect();
        if (!shown(e) || r.right <= w + 1 || getComputedStyle(e).position === 'fixed') continue;
        let p = e.parentElement, cut = false;
        for (; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') { cut = true; break; }
        if (!cut) out.push(`${e.tagName.toLowerCase()}.${e.getAttribute('class') || ''} 右端 ${Math.round(r.right)}`);
      }
      return out.slice(0, 5);
    },
    // 押せる範囲を、要素の中心から上下左右に当たり判定を調べて測る（ラベルや疑似要素で広げた分も含む）
    targets(root) {
      const out = [], seen = new Set();
      for (let e of (root || document).querySelectorAll('a[href], button, input, select, summary')) {
        if (e.closest('.skip, .skip-link')) continue;
        const label = e.matches('input[type=checkbox], input[type=radio]') && e.closest('label');
        if (label) e = label;
        if (seen.has(e) || !shown(e)) continue;
        seen.add(e);
        e.scrollIntoView({ block: 'center', behavior: 'instant' });
        const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
        const hit = (a, b) => { const h = document.elementFromPoint(a, b); return h && (e.contains(h) || h === e); };
        const reach = (dx, dy) => { let n = 0; while (n < 200 && hit(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; };
        const inside = hit(x, y);
        const w = inside ? Math.max(r.width, reach(1, 0) + reach(-1, 0) + 1) : r.width, h = inside ? Math.max(r.height, reach(0, 1) + reach(0, -1) + 1) : r.height;
        out.push({ name: name(e), w: Math.round(w), h: Math.round(h) });
      }
      return out;
    },
    // スクロール後も透明なまま残った文字
    faded() {
      return [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main article, main blockquote')].filter((e) => {
        if (!e.innerText?.trim() || e.closest('[aria-hidden=true]') || !e.getClientRects().length) return false;
        for (let p = e; p; p = p.parentElement) if (Number(getComputedStyle(p).opacity) < .1) return true;
        return false;
      }).map(name).slice(0, 5);
    },
    theme: () => ({ attr: document.documentElement.dataset.theme || '(なし)', bg: [document.body, document.documentElement].map((e) => getComputedStyle(e).backgroundColor).find((c) => c !== 'rgba(0, 0, 0, 0)') }),
  };
};

async function scrollAll(p) {
  const max = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < max; y += 500) { await p.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y); await p.waitForTimeout(60); }
}
const scrollX = (p) => p.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth, spill: __v.spill() }));

// macOS 26.3 の Playwright WebKit は、何もないページのボタンでも座標指定のクリックがずれて当たらない。
// そのため WebKit では、表示を待ってから要素に直接クリックを送る（重なりで押せない不具合は Chrome 側で調べる）。
function clickWithoutCoordinates(page) {
  const direct = async function (o) { if (this.waitFor) await this.waitFor({ state: 'visible', timeout: o?.timeout }); await this.evaluate((e) => e.click()); };
  const locator = Object.getPrototypeOf(page.locator('html')); locator.click = locator.tap = direct;
  return page.close();
}

async function verify(browser, dir, kind) {
  const m = MODELS[dir], phone = kind === 'phone', width = phone ? 390 : 1280, r = {}, errors = [], warnings = [], external = [], requests = [];
  const ctx = await browser.newContext({ ...(phone ? PHONE : DESKTOP), locale: 'ja-JP', colorScheme: 'light' });
  ctx.setDefaultTimeout(5000); ctx.setDefaultNavigationTimeout(20000);
  await ctx.addInitScript(PAGE);
  if (engine === 'webkit') await clickWithoutCoordinates(await ctx.newPage());
  const p = await ctx.newPage(), url = `${base}${dir}/index.html`, origin = new URL(base).origin;
  p.on('console', (e) => { if (e.type() === 'error') errors.push(e.text()); if (e.type() === 'warning') warnings.push(e.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (q) => { if (/^(data|blob):/.test(q.url())) return; requests.push(q.url()); if (!q.url().startsWith(origin)) external.push(q.url()); });
  p.on('response', (s) => { if (s.status() >= 400) errors.push(`HTTP ${s.status()} ${s.url()}`); });
  const press = async (l) => { const t = typeof l === 'string' ? p.locator(l).first() : l; await (phone ? t.tap() : t.click()); };
  const step = async (key, fn) => { try { r[key] = await fn(); } catch (e) { r[key] = { failed: e.message.split('\n').slice(0, 6).join(' ') }; } };
  await p.goto(url); await p.waitForTimeout(800);

  await step('meta', () => p.evaluate(() => ({ title: document.title, lang: document.documentElement.lang, viewport: document.querySelector('meta[name=viewport]')?.content })));
  await step('visual', async () => {
    const v = p.locator(m.visual); await v.scrollIntoViewIfNeeded();
    const a = await v.screenshot(), t = await v.evaluate((e) => (e.tagName === 'CANVAS' ? 'Canvas' : 'SVG')); await p.waitForTimeout(700);
    return { type: t, moves: !a.equals(await v.screenshot()) };
  });
  if (m.hero) await step('heroInteraction', () => m.hero(p));
  await step('overflowAtLoad', () => scrollX(p));
  await scrollAll(p); await p.waitForTimeout(700);
  await step('overflowAfterScroll', () => scrollX(p));
  await step('faded', () => p.evaluate(() => __v.faded()));
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));

  await step('menu', async () => {
    const see = () => p.locator(m.menu).locator('a[href="#pricing"]').isVisible();
    if (!phone) return { burgerVisible: await p.locator(m.burger).isVisible(), linksVisible: await p.locator(m.desktopMenu || `${m.menu} a[href="#pricing"]`).first().isVisible() };
    const o = { burgerVisible: await p.locator(m.burger).isVisible(), before: await see() }, expanded = () => p.locator(m.burger).getAttribute('aria-expanded');
    await press(m.burger); await p.waitForTimeout(500); o.opened = await see(); o.expanded = await expanded(); o.overflow = await scrollX(p);
    o.targets = await p.evaluate((s) => __v.targets(document.querySelector(s)), m.menu);
    await press(m.burger); await p.waitForTimeout(500); o.closedByButton = !(await see());
    await press(m.burger); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(500); o.closedByEscape = !(await see());
    await press(m.burger); await p.waitForTimeout(400); await press(p.locator(m.menu).locator('a[href="#pricing"]')); await p.waitForTimeout(1500); o.closedByLink = !(await see());
    o.pricingTop = await p.evaluate(() => Math.round(document.querySelector('#pricing').getBoundingClientRect().top));
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    return o;
  });

  await step('theme', async () => {
    const o = { osLight: await p.evaluate(() => __v.theme()) }, stored = () => p.evaluate(() => ({ ...localStorage }));
    o.storedBefore = await stored(); await press(m.theme); await p.waitForTimeout(600);
    o.toggled = await p.evaluate(() => __v.theme()); o.stored = await stored();
    await p.reload(); await p.waitForTimeout(500); o.reloaded = await p.evaluate(() => __v.theme());
    await press(m.theme); await p.waitForTimeout(600); o.back = await p.evaluate(() => __v.theme());
    await scrollAll(p); await p.waitForTimeout(1500); // 再読み込みで戻った出現演出と数字のカウントアップを終わらせる
    return o;
  });

  await step('sections', async () => ({
    h1: await p.locator('h1').innerText(), cta: await p.locator(m.cta).allInnerTexts(),
    logos: await p.locator(m.logos).filter({ visible: true }).count(), metrics: (await p.locator(m.metrics).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')),
    cases: m.cases ? await p.locator(m.cases).count() : await m.stories(p), footer: (await p.locator('footer').last().innerText()).trim().length > 0,
  }));
  await step('cta', async () => {
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await press(m.cta); await p.waitForTimeout(1500);
    const ok = await p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return q.height > 0 && q.top < innerHeight && q.bottom > 0; }, m.form);
    if (m.open) await p.keyboard.press('Escape');
    return { formInView: ok };
  });

  const targets = [];
  await step('tabs', async () => {
    const tabs = p.locator('[role=tab]'), o = { count: await tabs.count(), items: [] };
    for (let i = 0; i < o.count; i++) {
      const t = tabs.nth(i); await press(t); await p.waitForTimeout(400);
      const panel = p.locator('[role=tabpanel]').filter({ visible: true }), item = { tab: (await t.innerText()).split('\n').slice(0, 2).join(' '), selected: await t.getAttribute('aria-selected'), panels: await panel.count(), heading: await panel.locator('h3').first().innerText(), controls: [] };
      item.overflow = await scrollX(p);
      if (phone) targets.push(...await p.evaluate(() => __v.targets([...document.querySelectorAll('[role=tabpanel]')].find(__v.shown))));
      // パネル内の操作部品を1つずつ動かし、パネルの中身が変わるかを見る
      const handles = await panel.locator('button, input').elementHandles();
      for (const h of handles) {
        if (!(await h.evaluate((e) => __v.shown(e.closest('label') || e) && !e.disabled).catch(() => false))) continue;
        const type = await h.getAttribute('type'), label = await h.evaluate((e) => (e.closest('label')?.innerText || e.innerText || e.getAttribute('aria-label') || e.id).trim().replace(/\s+/g, ' ').slice(0, 24));
        const read = () => panel.evaluate((e) => e.innerHTML + [...e.querySelectorAll('input')].map((q) => q.checked + q.value)), a = await read();
        if (type === 'range') { await h.focus(); await p.keyboard.press((await h.evaluate((e) => Number(e.value) > Number(e.min))) ? 'ArrowLeft' : 'ArrowRight'); }
        else { const l = await h.evaluateHandle((e) => (e.matches('input') && e.closest('label')) || e); await (engine === 'webkit' ? l.evaluate((e) => e.click()) : phone ? l.tap() : l.click()); }
        await p.waitForTimeout(250);
        item.controls.push({ label, type, changed: a !== await read() });
      }
      o.items.push(item);
    }
    await press(tabs.first()); await tabs.first().focus();
    const vertical = (await p.locator('[role=tablist]').getAttribute('aria-orientation')) === 'vertical';
    await p.keyboard.press(vertical ? 'ArrowDown' : 'ArrowRight'); o.arrowKey = (await tabs.nth(1).getAttribute('aria-selected')) === 'true';
    return o;
  });
  if (m.run) await step('demoRun', async () => {
    await p.locator('[role=tab]').evaluateAll((a) => a.find((e) => /flow/.test(e.id))?.click()); await p.waitForTimeout(300); return m.run(p);
  });

  await step('pricing', async () => {
    const plans = p.locator(m.plans), read = async () => (await plans.innerText()).replace(/[ \t\n]+/g, ' '), o = { month: await read() };
    const settle = async () => { const t0 = Date.now(); let last = await read(), at = 0; while (Date.now() - t0 < 1800) { await p.waitForTimeout(40); const n = await read(); if (n !== last) { last = n; at = Date.now() - t0; } } return { text: last, settledMs: at }; };
    await press(m.yearly); o.year = await settle(); await press(m.monthly); o.back = (await settle()).text === o.month;
    return o;
  });

  await step('faq', async () => {
    const q = p.locator(m.faq), o = { count: await q.count(), items: [] };
    const height = (i) => q.nth(i).evaluate((e) => (e.tagName === 'SUMMARY' ? (e.parentElement.open ? e.nextElementSibling.offsetHeight : 0) : Math.round(document.getElementById(e.getAttribute('aria-controls')).getBoundingClientRect().height)));
    for (let i = 0; i < o.count; i++) { const h = [await height(i)]; for (let k = 0; k < 2; k++) { await press(q.nth(i)); await p.waitForTimeout(550); h.push(await height(i)); } o.items.push(h); }
    o.ok = o.items.every(([a, b, c]) => (a > 0) !== (b > 0) && (a > 0) === (c > 0));
    return o;
  });

  if (phone) targets.push(...await p.evaluate(() => __v.targets()));

  await step('form', async () => {
    const o = { invalid: {} }, seen = (s) => p.locator(s).first().isVisible(), errs = async () => (await p.locator(m.errors).allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    if (m.open) { await press(m.open); await p.waitForTimeout(400); o.dialogOverflow = await scrollX(p); }
    if (phone && m.open) targets.push(...await p.evaluate(() => __v.targets(document.querySelector('dialog[open]'))));
    await press(m.submit); await p.waitForTimeout(400); o.emptyErrors = await errs(); o.emptyBlocked = !(await seen(m.done));
    o.focusAfterEmpty = await p.evaluate(() => document.activeElement.id);
    for (const [s, v] of Object.entries(m.texts || {})) await p.locator(s).fill(v);
    for (const [s, v] of Object.entries(m.selects || {})) await p.locator(s).selectOption(typeof v === 'number' ? { index: v } : v);
    if (m.agree) await p.locator(m.agree).click({ position: { x: 12, y: 12 } });
    for (const v of INVALID) {
      await p.locator(m.email).fill(v); await press(m.submit); await p.waitForTimeout(250); const e = await errs(); await p.waitForTimeout(e.length ? 0 : 1600);
      const accepted = await seen(m.done); o.invalid[v] = accepted ? '受け付けた' : e.join(' / ') || '表示なし';
      if (accepted) { o.stoppedAt = v; break; }
    }
    if (o.stoppedAt) return o;
    const n = requests.length, keys = await p.evaluate(() => JSON.stringify(localStorage));
    await p.locator(m.email).fill('taro@example.com');
    // 送信ボタンが画面の上寄り（上端から150px）にある状態で押し、完了表示がどれだけ見えるかも測る
    await p.locator(m.submit).evaluate((e) => scrollBy({ top: e.getBoundingClientRect().top - 150, behavior: 'instant' })); await p.waitForTimeout(300); const t0 = Date.now();
    await press(m.submit); await p.locator(m.done).waitFor({ state: 'visible' }); o.doneMs = Date.now() - t0; await p.waitForTimeout(1200);
    o.done = (await p.locator(m.done).innerText()).replace(/\s+/g, ' '); o.formHidden = !(await seen(m.form)); o.requestsOnSubmit = requests.length - n; o.storageUnchanged = keys === await p.evaluate(() => JSON.stringify(localStorage));
    o.overflow = await scrollX(p);
    o.doneVisiblePercent = await p.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return Math.round(100 * Math.max(0, Math.min(innerHeight, q.bottom) - Math.max(0, q.top)) / q.height); }, m.done);
    if (m.again) { await press(m.again); await p.waitForTimeout(400); } else { await press(m.close); await p.waitForTimeout(300); await press(m.open); await p.waitForTimeout(300); }
    o.reopened = await seen(m.form) && !(await seen(m.done)) && (await p.locator(m.email).inputValue()) === '';
    return o;
  });
  r.storageKeys = await p.evaluate(() => Object.keys(localStorage));
  if (phone) { const u = [...new Map(targets.concat(r.menu.targets || []).map((t) => [JSON.stringify(t), t])).values()]; r.targets = { count: u.length, under44: u.filter((t) => t.w < 44 || t.h < 44), under24: u.filter((t) => t.w < 24 || t.h < 24).length }; if (r.menu.targets) delete r.menu.targets; }
  if (!phone) await step('otherWidths', async () => {
    const o = {}; for (const w of [320, 360, 768, 1024, 1440, 1920]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(250); const s = await scrollX(p); o[w] = { over: Math.max(s.scrollWidth, s.bodyScrollWidth) - w, spill: s.spill }; } return o;
  });
  Object.assign(r, { width, errors, warnings, external, files: [...new Set(requests.map((u) => u.replace(base, '')))] });
  await ctx.close();
  return r;
}

// OS がダーク設定のときの初期テーマと、「視差効果を減らす」設定での表示
async function preferences(browser, dir) {
  const ctx = await browser.newContext({ ...DESKTOP, colorScheme: 'dark', reducedMotion: 'reduce' }); await ctx.addInitScript(PAGE);
  const p = await ctx.newPage(), errors = []; p.on('pageerror', (e) => errors.push(e.message)); await p.goto(`${base}${dir}/index.html`); await p.waitForTimeout(1500);
  const osDark = await p.evaluate(() => __v.theme()), v = p.locator(MODELS[dir].visual), a = await v.screenshot(); await p.waitForTimeout(700); const still = a.equals(await v.screenshot());
  await p.evaluate(() => scrollTo(0, 0)); const b = await v.boundingBox(), c = await v.screenshot(); await p.mouse.move(b.x + b.width * .5, b.y + b.height * .5, { steps: 4 }); await p.waitForTimeout(200);
  const hover = !c.equals(await v.screenshot()); await scrollAll(p); await p.waitForTimeout(300);
  const out = { osDark, still, hoverChangesVisual: hover, faded: await p.evaluate(() => __v.faded()), errors }; await ctx.close(); return out;
}

// ソースの静的な確認と規模（README.md と RUN.md は除く）
function source(dir) {
  const files = fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map((f) => path.join(dir, f)).filter((f) => fs.statSync(path.join(ROOT, f)).isFile() && !/\.md$|\.DS_Store$/.test(f)), o = { files: files.length, lines: 0, bytes: 0, byType: {}, absolute: [], urls: [] };
  for (const f of files) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8'), n = t.split('\n').length - (t.endsWith('\n') ? 1 : 0), x = path.extname(f).slice(1);
    o.lines += n; o.bytes += Buffer.byteLength(t); o.byType[x] = (o.byType[x] || 0) + n;
    o.absolute.push(...(t.match(/(?:href|src|action|poster)=["']\/[^"']*|url\(["']?\/[^)]*|@import\s+["']\/[^"']*/g) || []));
    o.urls.push(...(t.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter((u) => !u.startsWith('http://www.w3.org/')));
  }
  return o;
}

const started = Date.now(), browsers = [];
try {
  await Promise.all(dirs.map(async (dir) => {
    const b = await (engine === 'webkit' ? webkit.launch() : chromium.launch({ channel: 'chrome' })); browsers.push(b);
    const [desktop, phone, prefs] = await Promise.all([verify(b, dir, 'desktop'), verify(b, dir, 'phone'), preferences(b, dir)]);
    const out = { engine, version: b.version(), dir, source: source(dir), desktop, phone, preferences: prefs };
    fs.mkdirSync(path.join(ROOT, 'benchmark/results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, `benchmark/results/${engine}-${dir}.json`), JSON.stringify(out, null, 1).replaceAll(base, '/') + '\n');
  }));
} finally {
  await Promise.all(browsers.map((b) => b.close())); server.closeAllConnections(); server.close();
}
console.log(`${engine}: ${dirs.length} モデルを ${Math.round((Date.now() - started) / 1000)} 秒で確認`);
