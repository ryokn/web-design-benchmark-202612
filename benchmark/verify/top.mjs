// 比較トップの検証。使い方: node benchmark/verify/top.mjs [公開 URL] [--shots <保存先>]
// 引数がなければ、サブパス配信のサーバーを立てて調べる。サーバーと Chrome は終了時に止める。
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { serve } from './serve.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DIRS = ['opus-5-6', 'sonnet-5-6', 'opus-5-5', 'sonnet-5-5', 'gpt-6-3-astra'];
const VIEWS = [{ width: 390, height: 844, mobile: true }, { width: 1280, height: 800, mobile: false }];
const args = process.argv.slice(2);
const at = args.indexOf('--shots');
const shots = at < 0 ? null : args.splice(at, 2)[1];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'top-verify-'));
let local, chrome, ws;
const problems = [];

try {
  if (!args[0]) local = await serve();
  const base = args[0] ?? local.url;

  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let launchError;
  chrome.once('error', (e) => { launchError = e; });
  const portFile = path.join(profile, 'DevToolsActivePort');
  let endpoint;
  for (let i = 0; i < 100 && !endpoint; i++) {
    if (launchError) throw launchError;
    const [port, id] = fs.existsSync(portFile) ? fs.readFileSync(portFile, 'utf8').split('\n') : [];
    if (id) endpoint = `ws://127.0.0.1:${port}${id}`; else await sleep(100);
  }
  if (!endpoint) throw new Error('Chrome を起動できませんでした');
  ws = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error('Chrome に接続できませんでした')); });

  let seq = 0;
  const pending = new Map(), listeners = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.get(m.sessionId)?.(m);
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    pending.set(++seq, { resolve, reject });
    ws.send(JSON.stringify({ id: seq, method, params, sessionId }));
  });

  async function open(url, { width, height, mobile }, browserContextId) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (method, params) => send(method, params, sessionId);
    const errors = [];
    let status = null, loaded;
    const load = new Promise((r) => { loaded = r; });
    listeners.set(sessionId, ({ method, params: p }) => {
      if (method === 'Runtime.exceptionThrown') errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
      if (method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(p.type)) errors.push(p.args.map((a) => a.value ?? a.description).join(' '));
      if (method === 'Log.entryAdded' && p.entry.level === 'error') errors.push(`${p.entry.text} ${p.entry.url ?? ''}`);
      if (method === 'Network.responseReceived' && p.type === 'Document') status ??= p.response.status;
      if (method === 'Page.loadEventFired') loaded();
    });
    for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await cmd(`${domain}.enable`);
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, mobile, deviceScaleFactor: mobile ? 3 : 1 });
    await cmd('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    await cmd('Page.navigate', { url });
    await Promise.race([load, sleep(15000).then(() => { throw new Error(`読み込みが終わりません: ${url}`); })]);
    await sleep(500);
    return {
      cmd, errors, status,
      evaluate: async (expression) => (await cmd('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value,
    };
  }

  // リンクを実際にクリック（モバイルではタップ）し、新しいタブの URL を返す
  async function clickLink(page, index, mobile, browserContextId) {
    const tabs = async () => (await send('Target.getTargets')).targetInfos.filter((t) => t.browserContextId === browserContextId);
    const known = new Set((await tabs()).map((t) => t.targetId));
    const { x, y } = await page.evaluate(`(() => { const a = document.querySelectorAll('a.open')[${index}]; a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (mobile) {
      await page.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await page.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      for (const type of ['mousePressed', 'mouseReleased']) await page.cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    }
    for (let i = 0; i < 50; i++) {
      const tab = (await tabs()).find((t) => t.type === 'page' && !known.has(t.targetId) && /^https?:/.test(t.url));
      if (tab) { await send('Target.closeTarget', { targetId: tab.targetId }); return tab.url; }
      await sleep(100);
    }
    return null;
  }

  console.log(`対象: ${base}`);
  // 画面幅ごとにブラウザの領域を分けて並列に調べ、結果は幅ごとにまとめて表示する
  await Promise.all(VIEWS.map(async (view) => {
    const lines = [];
    const check = (ok, text) => { lines.push(`${ok ? 'OK' : 'NG'}  ${text}`); if (!ok) problems.push(text); };
    const { browserContextId } = await send('Target.createBrowserContext');
    const name = `${view.width}px`;
    const page = await open(base, view, browserContextId);
    const info = await page.evaluate(`({
      inner: innerWidth, scroll: document.documentElement.scrollWidth,
      links: [...document.querySelectorAll('a.open')].map((a) => ({ raw: a.getAttribute('href'), url: a.href, h: a.getBoundingClientRect().height })),
    })`);
    check(page.status === 200, `${name} 比較トップ HTTP ${page.status}`);
    check(info.inner === view.width && info.scroll <= view.width, `${name} 横スクロールなし（表示幅 ${info.inner} / 内容の幅 ${info.scroll}）`);
    check(DIRS.every((d, i) => info.links[i]?.raw.startsWith(`./${d}/`)) && info.links.length === DIRS.length, `${name} 5つのリンクが相対パス`);
    check(info.links.every((l) => l.h >= 44), `${name} リンクの高さ 44px 以上（最小 ${Math.min(...info.links.map((l) => l.h))}）`);
    // 全画像を読み込ませ、すべてのリンク先と参照の書き方を調べる
    const refs = await page.evaluate(`(async () => {
      const images = [...document.images]; images.forEach((i) => { i.loading = 'eager'; });
      await Promise.all(images.map((i) => i.decode().catch(() => {})));
      const all = [...document.querySelectorAll('[href], [src]')].map((e) => e.getAttribute('href') ?? e.getAttribute('src')).filter((u) => !/^(data:|#)/.test(u));
      const bad = []; for (const u of new Set(all)) if (!(await fetch(u)).ok) bad.push(u);
      return { images: images.length, broken: images.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')), total: new Set(all).size, notRelative: all.filter((u) => !u.startsWith('./')), bad, scroll: document.documentElement.scrollWidth };
    })()`);
    check(refs.images > 0 && !refs.broken.length, `${name} 画像 ${refs.images} 枚がすべて表示される ${refs.broken.join(' ')}`);
    check(!refs.bad.length && !refs.notRelative.length, `${name} リンクと画像 ${refs.total} 件がすべて相対パスで開ける ${[...refs.bad, ...refs.notRelative].join(' ')}`);
    check(refs.scroll <= view.width, `${name} 画像の読み込み後も横スクロールなし`);
    if (shots) {
      fs.mkdirSync(shots, { recursive: true });
      const { data } = await page.cmd('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(shots, `top-${view.width}.png`), Buffer.from(data, 'base64'));
    }
    const pages = await Promise.all(info.links.map((l) => open(l.url, view, browserContextId)));
    await page.cmd('Page.bringToFront');
    for (const [i, link] of info.links.entries()) {
      const opened = await clickLink(page, i, view.mobile, browserContextId);
      const target = pages[i];
      check(opened === link.url && target.status === 200, `${name} ${link.raw} を${view.mobile ? 'タップ' : 'クリック'}して開ける（HTTP ${target.status}）`);
      check(target.errors.length === 0, `${name} ${link.raw} コンソールエラー ${target.errors.length} 件 ${target.errors.join(' | ')}`);
    }
    check(page.errors.length === 0, `${name} 比較トップ コンソールエラー ${page.errors.length} 件 ${page.errors.join(' | ')}`);
    console.log(lines.join('\n'));
  }));
} finally {
  ws?.close();
  if (chrome?.pid && chrome.exitCode === null) {
    const exited = new Promise((r) => chrome.once('exit', r));
    chrome.kill();
    await exited;
  }
  local?.server.closeAllConnections();
  local?.server.close();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
console.log(problems.length ? `問題 ${problems.length} 件` : '問題なし');
process.exitCode = problems.length ? 1 : 0;
