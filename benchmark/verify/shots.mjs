// 5つの LP を同じ条件で撮り、benchmark/screenshots/ に保存する。
// 使い方: PLAYWRIGHT=<playwright の index.mjs> node benchmark/verify/shots.mjs
// 条件: 幅 1280 / 390、ライト / ダークの両テーマ、最初の画面は表示から3秒後、ページ全体は下まで一度スクロールしてから3秒後。Chrome で撮り、スマホ幅の最初の画面だけ WebKit でも撮る。
import fs from 'node:fs';
import path from 'node:path';
import { serve, ROOT } from './serve.mjs';
import { MODELS } from './models.mjs';

const { chromium, webkit } = await import(process.env.PLAYWRIGHT || 'playwright');
const OUT = path.join(ROOT, 'benchmark/screenshots');
const VIEWS = { pc: { viewport: { width: 1280, height: 800 } }, sp: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };
const { server, url } = await serve();
const browsers = [];
fs.mkdirSync(OUT, { recursive: true });
try {
  await Promise.all(Object.keys(MODELS).map(async (dir) => {
    const b = await chromium.launch({ channel: 'chrome' }); browsers.push(b);
    await Promise.all(Object.entries(VIEWS).flatMap(([view, opts]) => ['light', 'dark'].map(async (theme) => {
      const ctx = await b.newContext({ ...opts, locale: 'ja-JP', colorScheme: theme, deviceScaleFactor: 1 });
      await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [`${dir}-theme`, theme]);
      const p = await ctx.newPage(), file = (kind) => path.join(OUT, `${dir}-${view}-${theme}-${kind}.jpg`);
      await p.goto(`${url}${dir}/index.html`); await p.waitForTimeout(3000);
      await p.screenshot({ path: file('top'), type: 'jpeg', quality: 80 });
      const height = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 400) { await p.evaluate((t) => scrollTo({ top: t, behavior: 'instant' }), y); await p.waitForTimeout(150); }
      await p.waitForTimeout(3000); await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(400);
      await p.screenshot({ path: file('full'), type: 'jpeg', quality: 60, fullPage: true });
      await ctx.close();
    })));
    // 参考: WebKit（Safari 系）のスマホ幅の最初の画面。iPhone と同じ3倍で描き、等倍に縮めて保存する
    await Promise.all(['light', 'dark'].map(async (theme) => {
      const w = await webkit.launch(); browsers.push(w);
      const ctx = await w.newContext({ ...VIEWS.sp, locale: 'ja-JP', colorScheme: theme, deviceScaleFactor: 3 });
      await ctx.addInitScript(([k, v]) => localStorage.setItem(k, v), [`${dir}-theme`, theme]);
      const p = await ctx.newPage(); await p.goto(`${url}${dir}/index.html`); await p.waitForTimeout(3000);
      await p.screenshot({ path: path.join(OUT, `${dir}-webkit-sp-${theme}-top.jpg`), type: 'jpeg', quality: 80, scale: 'css' });
    }));
  }));
} finally {
  await Promise.all(browsers.map((b) => b.close())); server.closeAllConnections(); server.close();
}
