// 5つの LP の作りの違いを吸収する対応表。検証の手順と判定は lp.mjs にあり、全モデル共通。
const text = (p, s) => p.locator(s).innerText();

export const MODELS = {
  'opus-5-6': {
    theme: '#theme', burger: '#burger', menu: '#menu', visual: '#stage', cta: '.hero-cta a',
    logos: '.logos li', metrics: '.metrics > div', cases: '.case', plans: '.plans', faq: '#qa button',
    yearly: 'label:has(input[name=bill][value=year])', monthly: 'label:has(input[name=bill][value=month])',
    form: '#form', email: '#email', submit: '#submit', selects: { '#plan': 'pro' }, errors: '#form .err', done: '#join-done', again: '#again',
    // 部品をドラッグすると位置が変わり、承認スイッチを押すと状態が変わる
    async hero(p) {
      const part = p.locator('.part').first(), at = () => part.evaluate((e) => e.style.transform), a = await at(), b = await part.boundingBox();
      await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.mouse.down(); await p.mouse.move(b.x + b.width / 2 + 40, b.y + b.height / 2 + 30, { steps: 5 }); await p.mouse.up();
      const moved = a !== await at(), before = await p.locator('.breaker').getAttribute('aria-pressed'); await p.locator('.breaker').click(); await p.waitForTimeout(200);
      return { dragged: moved, switched: before !== await p.locator('.breaker').getAttribute('aria-pressed') };
    },
  },
  'sonnet-5-6': {
    theme: '#themeToggle', burger: '#burger', menu: '#menu', visual: '#circuit', cta: '.hero__copy a.btn',
    logos: '.logos li', metrics: '.metric', cases: '.case', plans: '.plans', faq: '#faq h3 button',
    yearly: 'label:has(input[name=billing][value=yearly])', monthly: 'label:has(input[name=billing][value=monthly])',
    form: '#waitForm', email: '#email', submit: '#submitBtn', texts: { '#name': '山田 花子' }, selects: { '#team': 1 }, agree: '#waitForm label.check', errors: '#waitForm [id$=Err]', done: '#done', again: '#again',
    async hero(p) { const a = await text(p, '#boardLog'); await p.locator('#runLoop').click(); await p.waitForTimeout(200); return a !== await text(p, '#boardLog') && (await text(p, '#boardStatus')) === '実行中'; },
    async run(p) { await p.locator('#flowRun').click(); await p.locator('[data-step=pr].is-done').waitFor({ timeout: 12000 }); return text(p, '[data-step=pr]'); },
  },
  'opus-5-5': {
    theme: '[data-theme-toggle]', burger: '.menu-toggle', menu: '#mobile-menu', desktopMenu: '.nav a[href="#pricing"]', visual: '#hero-canvas', cta: '.hero a.btn',
    logos: '.logo:not([aria-hidden=true])', metrics: '.metric', cases: '.case', plans: '.plans', faq: '.acc__btn',
    yearly: '#billing-switch', monthly: '#billing-switch',
    form: '#waitlist-form', email: '#wl-email', submit: '#waitlist-form [type=submit]', texts: { '#wl-name': '山田 花子' }, selects: { '#wl-size': 1 }, agree: '#waitlist-form label.check', errors: '#waitlist-form [id$=-err]', done: '#waitlist-success', again: '#waitlist-reset',
    async run(p) { await p.locator('#flow-run').click(); const r = p.locator('#panel-flow').getByText('✓ 完了'); await r.waitFor({ timeout: 15000 }); const done = await r.innerText();
      await p.locator('#tab-review').click(); if (await p.locator('#review-apply').isHidden()) await p.locator('#review-run').click(); await p.locator('#review-apply').click({ timeout: 8000 }); return `${done} / ${await p.locator('#panel-review').getByText('✓ 修正を適用').innerText()}`; },
  },
  'sonnet-5-5': {
    theme: '#themeToggle', burger: '#burger', menu: '#navLinks', visual: '#heroCanvas', cta: '.hero a.btn',
    logos: '.logo-row li', metrics: '.metric', cases: '.case, .voice', plans: '.plans', faq: '.faq-q',
    yearly: '#billingSwitch', monthly: '#billingSwitch',
    form: '#waitlistForm', email: '#wf-email', submit: '#wfSubmit', texts: { '#wf-name': '山田 花子' }, selects: { '#wf-size': 1 }, agree: '#waitlistForm label.check', errors: '#waitlistForm .err', done: '#wfSuccess', again: '#wfAgain',
    async run(p) { await p.locator('#flowReset').click(); await p.locator('#flowRun').click(); await p.locator('#gateApprove').click({ timeout: 15000 }).catch(() => {}); await p.waitForFunction(() => [...document.querySelectorAll('#panel-flow li[data-state]')].every((e) => e.dataset.state === 'done'), null, { timeout: 15000 }); return '承認して全工程が完了'; },
  },
  'gpt-6-3-astra': {
    theme: '#theme', burger: '#menu', menu: '#nav', visual: '#stack', cta: '.hero .actions button',
    logos: '.logos > svg', metrics: '.metrics > div', cases: null, plans: '.plans', faq: '.faqs summary',
    yearly: '.billing button >> nth=1', monthly: '.billing button >> nth=0',
    form: '#join form', open: '.closing [data-join]', email: '#mail', submit: '#join [type=submit]', errors: '#error', done: '#done', close: '#done button',
    async hero(p) { const c = () => p.locator('#stack').evaluate((e) => e.classList.contains('paused')), a = await c(); await p.locator('#motion').click(); const b = await c(); await p.locator('#motion').click(); return a !== b; },
    async run(p) { await p.locator('#demo').click(); const s = []; for (let i = 0; i < 3; i++) { s.push(await text(p, '#scene h3')); if (i < 2) await p.locator('.tour-actions button').click(); } await p.locator('#tour .dismiss').click(); return s.join(' → '); },
    async stories(p) { const s = new Set(); for (let i = 0; i < 3; i++) { s.add(await text(p, '#voice blockquote')); await p.locator('.next').click(); } return s.size; },
  },
};
