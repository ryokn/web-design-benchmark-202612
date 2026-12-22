/* Kairo LP — main.js（外部通信なし・ライブラリなし） */
(function () {
  'use strict';
  var THEME_KEY = 'sonnet-5-5-theme';
  var root = document.documentElement;
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, reduceMotion ? Math.min(ms, 60) : ms); }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('ja-JP'); };

  /* ---------- Toast ---------- */
  var toastEl = $('#toast'), toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 2400);
  }
  $$('[data-dummy]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); toast('デモ用のダミーリンクです'); });
  });

  /* ---------- Theme ---------- */
  var themeBtn = $('#themeToggle');
  function applyTheme(t, save) {
    root.setAttribute('data-theme', t);
    themeBtn.setAttribute('aria-pressed', String(t === 'light'));
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'ライトテーマに切り替え' : 'ダークテーマに切り替え');
    if (save) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
  }
  applyTheme(root.getAttribute('data-theme') || 'dark', false);
  themeBtn.addEventListener('click', function () {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true);
  });

  /* ---------- Nav: burger / scroll state / progress ---------- */
  var nav = $('#nav'), burger = $('#burger'), navLinks = $('#navLinks'), progress = $('#navProgress');
  function setMenu(open) {
    navLinks.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
  $$('a', navLinks).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (burger.getAttribute('aria-expanded') === 'true' && !nav.contains(e.target)) setMenu(false);
  });
  window.addEventListener('resize', function () { if (window.innerWidth > 880) setMenu(false); });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || 0;
      nav.classList.toggle('is-scrolled', y > 8);
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Reveal on scroll ＋ カウントアップ ---------- */
  $$('.plans .reveal, .metrics .reveal, .cases .reveal, .voices .reveal').forEach(function (el, i) {
    el.style.setProperty('--d', (i % 4) * 0.08 + 's');
  });
  function countUp(el) {
    var target = parseFloat(el.dataset.count), dec = parseInt(el.dataset.decimals || '0', 10);
    var prefix = el.dataset.prefix || '', suffix = el.dataset.suffix || '';
    var dur = reduceMotion ? 1 : 1400, t0 = performance.now();
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      var v = target * e;
      el.textContent = prefix + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString('ja-JP')) + suffix;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  var revealEls = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        $$('.num', en.target).forEach(countUp);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Feature tabs ---------- */
  var tabs = $$('[role="tab"]', $('#featureTabs'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var n = tabs.length, j = -1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = n - 1;
      if (j >= 0) { e.preventDefault(); selectTab(tabs[j], true); }
    });
  });

  /* ---------- Demo A: リアルタイム設計 ---------- */
  var PRESETS = [
    {
      text: '通知サービスを追加したい。アプリ内・メール・プッシュの 3 チャネルに、再送もつけて。',
      nodes: [
        { id: 'c', l: 'Web / App', x: 62, y: 36 }, { id: 'a', l: 'API Gateway', x: 210, y: 36, k: 1 },
        { id: 'q', l: '通知キュー', x: 210, y: 114, k: 1 }, { id: 'w', l: '配信 Worker', x: 358, y: 114 },
        { id: 'p', l: 'Push / Mail', x: 358, y: 192 }, { id: 'l', l: '配信ログ DB', x: 210, y: 192 }
      ],
      edges: [['c', 'a', 'h'], ['a', 'q', 'v'], ['q', 'w', 'h'], ['w', 'p', 'v'], ['w', 'l', 'h']],
      notes: [['ADR', 'adr', '同期呼び出しをやめ、キュー経由の非同期配信に統一'], ['RISK', 'risk', 'プッシュ事業者の障害時に再送が滞留 → 指数バックオフ＋上限を設定'], ['INFO', 'info', '既存の user-service への影響は参照 2 か所のみ']]
    },
    {
      text: '決済 API のリトライを設計したい。二重課金だけは絶対に避けたい。',
      nodes: [
        { id: 'c', l: 'Checkout', x: 62, y: 36 }, { id: 'a', l: '決済 API', x: 210, y: 36, k: 1 },
        { id: 'r', l: 'Retry Scheduler', x: 358, y: 36 }, { id: 'i', l: '冪等キー Store', x: 210, y: 114, k: 1 },
        { id: 'd', l: 'Dead Letter', x: 358, y: 114 }, { id: 'n', l: 'アラート', x: 358, y: 192 }
      ],
      edges: [['c', 'a', 'h'], ['a', 'r', 'h'], ['a', 'i', 'v'], ['r', 'd', 'v'], ['d', 'n', 'v']],
      notes: [['ADR', 'adr', 'すべての課金リクエストに冪等キーを必須化（24 時間保持）'], ['RISK', 'risk', 'キー Store 障害時は課金を止めるフェイルクローズに'], ['INFO', 'info', '上限 5 回で Dead Letter へ。人にエスカレーション']]
    },
    {
      text: '商品検索を高速化したい。まず p95 を 800ms から 200ms 以下にしたい。',
      nodes: [
        { id: 'u', l: '検索 UI', x: 62, y: 36 }, { id: 'c', l: 'Edge Cache', x: 210, y: 36, k: 1 },
        { id: 's', l: '検索 Index', x: 358, y: 36, k: 1 }, { id: 'x', l: 'Indexer', x: 358, y: 114 },
        { id: 'd', l: '商品 DB', x: 210, y: 114 }, { id: 'm', l: 'レイテンシ計測', x: 62, y: 114 }
      ],
      edges: [['u', 'c', 'h'], ['c', 's', 'h'], ['s', 'x', 'v'], ['x', 'd', 'h'], ['u', 'm', 'v']],
      notes: [['ADR', 'adr', '人気クエリ上位 2,000 件を Edge でキャッシュ（TTL 60 秒）'], ['RISK', 'risk', '在庫表示の鮮度が落ちる → 在庫は別 API で非同期取得'], ['INFO', 'info', 'Indexer は差分更新のみ。フルビルドは夜間に']]
    }
  ];
  var specText = $('#specText'), designSvg = $('#designSvg'), notesEl = $('#designNotes');
  var typeToken = 0;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  async function showPreset(i) {
    var token = ++typeToken, pr = PRESETS[i];
    $$('#designChips .chip').forEach(function (c, k) { c.classList.toggle('is-on', k === i); c.setAttribute('aria-pressed', String(k === i)); });
    designSvg.innerHTML = ''; notesEl.innerHTML = ''; specText.textContent = '';
    var chars = Array.from(pr.text);
    if (reduceMotion) specText.textContent = pr.text;
    else for (var k = 0; k < chars.length; k++) {
      if (token !== typeToken) return;
      specText.textContent += chars[k];
      await sleep(18);
    }
    if (token !== typeToken) return;
    var byId = {};
    pr.nodes.forEach(function (n) { byId[n.id] = n; });
    var html = '';
    pr.edges.forEach(function (e, idx) {
      var a = byId[e[0]], b = byId[e[1]], d;
      d = e[2] === 'h' ? 'M' + a.x + ' ' + a.y + 'H' + b.x + 'V' + b.y : 'M' + a.x + ' ' + a.y + 'V' + b.y + 'H' + b.x;
      html += '<path class="edge" d="' + d + '" style="animation-delay:' + (0.25 + idx * 0.18) + 's,' + (0.25 + idx * 0.18) + 's"/>';
    });
    pr.nodes.forEach(function (n, idx) {
      html += '<g class="node' + (n.k ? ' is-key' : '') + '" style="animation-delay:' + (idx * 0.14) + 's"><rect x="' + (n.x - 46) + '" y="' + (n.y - 16) + '" width="92" height="32" rx="8"/><text x="' + n.x + '" y="' + n.y + '">' + esc(n.l) + '</text></g>';
    });
    designSvg.innerHTML = html;
    notesEl.innerHTML = pr.notes.map(function (n, idx) {
      return '<li style="animation-delay:' + (0.5 + idx * 0.2) + 's"><span class="tag ' + n[1] + '">' + n[0] + '</span><span>' + esc(n[2]) + '</span></li>';
    }).join('');
  }
  $$('#designChips .chip').forEach(function (c, i) { c.addEventListener('click', function () { showPreset(i); }); });
  // 初回は「機能」セクションが見えたときに再生する
  var designStarted = false;
  var featSec = $('#features');
  function startDesign() { if (designStarted) return; designStarted = true; showPreset(0); }
  if ('IntersectionObserver' in window) {
    var fio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { startDesign(); fio.disconnect(); } }, { threshold: 0.15 });
    fio.observe(featSec);
  } else startDesign();

  /* ---------- Demo B: 自律ワークフロー ---------- */
  var flowSteps = $$('#flowSteps li'), flowLog = $('#flowLog'), flowStatus = $('#flowStatus');
  var flowRunBtn = $('#flowRun'), flowGate = $('#flowGate'), gateToggle = $('#gateToggle');
  var flowToken = 0, gateResolve = null;
  var FLOW_LOGS = [
    ['設計', ['Issue #482 を読み込み', '影響範囲: payments/ 配下 3 モジュール', '<span class="ok">✔ 実装方針を作成</span>']],
    ['実装', ['ブランチ kairo/482-refund-retry を作成', '4 ファイルを変更 (+128 −34)', '<span class="ok">✔ PR #1031 を作成</span>']],
    ['検証', ['テスト 128 件を実行中…', '1 件失敗 → 原因を切り分け: 時刻依存のテスト', '修正して再実行 → <span class="ok">128 / 128 PASS</span>']],
    ['レビュー', ['ガードレール 3 種を検査', '指摘 2 件 → 自動で修正案を適用', '<span class="ok">✔ レビュー承認</span>']],
    ['リリース', ['staging へデプロイ', 'ヘルスチェック 12 / 12 OK', '<span class="ok">✔ デプロイ完了 (v2027.1.3)</span>']]
  ];
  function logLine(html) {
    flowLog.insertAdjacentHTML('beforeend', '\n' + html);
    flowLog.scrollTop = flowLog.scrollHeight;
  }
  function resetFlow() {
    flowToken++;
    if (gateResolve) { gateResolve(false); gateResolve = null; }
    flowSteps.forEach(function (li) { li.dataset.state = 'idle'; });
    flowLog.innerHTML = '$ kairo run issue-482\n(実行ボタンを押すと、ログが流れます)';
    flowGate.hidden = true; flowStatus.textContent = '待機中';
    flowRunBtn.disabled = false; flowRunBtn.textContent = '実行する';
  }
  async function runFlow() {
    resetFlow();
    var token = ++flowToken;
    flowRunBtn.disabled = true; flowRunBtn.textContent = '実行中…';
    flowStatus.textContent = '実行中';
    flowLog.innerHTML = '$ kairo run issue-482';
    for (var i = 0; i < flowSteps.length; i++) {
      if (token !== flowToken) return;
      var li = flowSteps[i], data = FLOW_LOGS[i];
      if (i === 4 && gateToggle.checked) {
        li.dataset.state = 'wait'; flowStatus.textContent = '承認待ち';
        logLine('<span class="wn">⏸ 承認ゲート: 人の承認を待っています</span>');
        flowGate.hidden = false;
        var ok = await new Promise(function (res) { gateResolve = res; });
        gateResolve = null; flowGate.hidden = true;
        if (token !== flowToken) return;
        if (!ok) {
          li.dataset.state = 'fail'; flowStatus.textContent = '差し戻し';
          logLine('<span class="wn">↩ 差し戻されました。実装エージェントに修正を依頼します</span>');
          flowRunBtn.disabled = false; flowRunBtn.textContent = 'もう一度実行';
          return;
        }
        logLine('<span class="ok">✔ 承認されました</span>');
        flowStatus.textContent = '実行中';
      }
      li.dataset.state = 'run';
      logLine('<span class="ag">[' + data[0] + ']</span> ' + data[1][0]);
      for (var k = 1; k < data[1].length; k++) {
        await sleep(520);
        if (token !== flowToken) return;
        logLine('<span class="ag">[' + data[0] + ']</span> ' + data[1][k]);
      }
      await sleep(260);
      if (token !== flowToken) return;
      li.dataset.state = 'done';
    }
    flowStatus.textContent = '完了 · 2 分 14 秒';
    logLine('\n<span class="ok">すべてのステップが完了しました。</span>');
    flowRunBtn.disabled = false; flowRunBtn.textContent = 'もう一度実行';
  }
  flowRunBtn.addEventListener('click', runFlow);
  $('#flowReset').addEventListener('click', resetFlow);
  $('#gateApprove').addEventListener('click', function () { if (gateResolve) gateResolve(true); });
  $('#gateReject').addEventListener('click', function () { if (gateResolve) gateResolve(false); });

  /* ---------- Demo C: ガードレール ---------- */
  var DIFF = [
    { t: 'import { db } from "./db";', add: 0 },
    { t: 'import leftPad from "left-pad-gpl";', add: 1, p: 'license', m: '<b>ライセンス:</b> GPL-3.0 の依存は、このリポジトリのポリシーで禁止されています。MIT 版への差し替えを提案します。' },
    { t: 'const API_KEY = "sk_demo_4f9a7c1e2b";', add: 1, p: 'secret', m: '<b>秘密情報:</b> API キーらしき文字列を検出しました。環境変数へ移し、キーを無効化してください。' },
    { t: 'export async function refund(id) {', add: 0 },
    { t: '  await db.query("DROP TABLE refunds_old");', add: 1, p: 'destructive', m: '<b>破壊的操作:</b> テーブル削除はマイグレーション経由でのみ許可されています。' },
    { t: '  return gateway.refund(id);', add: 0 },
    { t: '}', add: 0 }
  ];
  var diffEl = $('#guardDiff');
  diffEl.innerHTML = DIFF.map(function (r, i) {
    return '<div class="dl' + (r.add ? ' add' : '') + '" data-p="' + (r.p || '') + '"><span class="ln">' + (i + 12) + '</span><span class="code">' + (r.add ? '+ ' : '  ') + esc(r.t) + '</span>' + (r.m ? '<p class="flag">' + r.m + '</p>' : '') + '</div>';
  }).join('');
  var policyInputs = $$('[data-policy]');
  function updateGuard() {
    var on = {}, count = 0;
    policyInputs.forEach(function (i) { on[i.dataset.policy] = i.checked; });
    $$('.dl', diffEl).forEach(function (row) {
      var p = row.dataset.p, flag = !!p && on[p];
      row.classList.toggle('is-flag', flag);
      if (flag) count++;
    });
    $('#guardCount').textContent = count;
    var pill = $('#guardPill');
    pill.dataset.tone = count ? 'bad' : 'good';
    pill.textContent = count ? 'マージをブロック中' : 'マージ可能（検査なし）';
  }
  policyInputs.forEach(function (i) { i.addEventListener('change', updateGuard); });
  updateGuard();

  /* ---------- Demo D: リプレイ ---------- */
  var EVENTS = [
    ['00:00', 'Issue #482 を受信', '—', 0, 0],
    ['00:04', '設計エージェントが構成案を作成', '設計', 1800, 6],
    ['00:19', '実装エージェントが 3 ファイルを変更', '実装', 9400, 31],
    ['00:41', '検証エージェント: テスト 128 件 PASS', '検証', 14100, 47],
    ['00:52', 'レビューエージェント: 指摘 2 件', 'レビュー', 17800, 60],
    ['01:10', '実装エージェントが指摘を修正', '実装', 23600, 79],
    ['01:28', '承認: @tamura が承認ゲートを通過', '人', 23600, 79],
    ['01:34', '本番へデプロイ完了', 'リリース', 24200, 81]
  ];
  var evEl = $('#replayEvents'), range = $('#replayRange');
  evEl.innerHTML = EVENTS.map(function (e, i) {
    return '<li data-i="' + i + '"><span class="t">' + e[0] + '</span><span>' + esc(e[1]) + '</span></li>';
  }).join('');
  function updateReplay() {
    var v = parseInt(range.value, 10), e = EVENTS[v];
    $$('li', evEl).forEach(function (li, i) {
      li.classList.toggle('is-past', i <= v); li.classList.toggle('is-now', i === v);
    });
    $('#replayTime').textContent = e[0];
    $('#rpAgent').textContent = e[2];
    $('#rpTokens').textContent = fmt(e[3]);
    $('#rpCost').textContent = '¥' + fmt(e[4]);
    range.setAttribute('aria-valuetext', e[0] + ' ' + e[1]);
  }
  range.addEventListener('input', updateReplay);
  $$('li', evEl).forEach(function (li) {
    li.style.cursor = 'pointer';
    li.addEventListener('click', function () { range.value = li.dataset.i; updateReplay(); });
  });
  updateReplay();

  /* ---------- Pricing toggle ---------- */
  var sw = $('#billingSwitch'), plans = $$('.plan'), blM = $('#blMonthly'), blY = $('#blYearly');
  var shownPrice = new WeakMap();
  function animatePrice(el, to) {
    var from = shownPrice.has(el) ? shownPrice.get(el) : parseInt(el.textContent.replace(/,/g, ''), 10) || 0;
    shownPrice.set(el, to);
    if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), dur = 520;
    el.dataset.anim = String(t0);
    (function step(t) {
      if (el.dataset.anim !== String(t0)) return;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function setBilling(yearly) {
    sw.setAttribute('aria-checked', String(yearly));
    blM.classList.toggle('is-on', !yearly); blY.classList.toggle('is-on', yearly);
    plans.forEach(function (plan) {
      var amount = $('.amount', plan), m = +amount.dataset.monthly, y = +amount.dataset.yearly;
      plan.classList.toggle('is-yearly', yearly);
      animatePrice(amount, yearly ? y : m);
      var disc = plan.dataset.discount, save = $('[data-save-text]', plan), badge = $('[data-disc]', plan);
      if (!disc) { return; }
      badge.textContent = disc + '% OFF';
      var perYear = (m - y) * 12;
      save.textContent = yearly ? '年間 ¥' + fmt(perYear) + ' おトク（年額 ¥' + fmt(y * 12) + ' を一括払い）' : '年額払いに切り替えると ' + disc + '% OFF';
    });
  }
  sw.addEventListener('click', function () { setBilling(sw.getAttribute('aria-checked') !== 'true'); });
  blM.addEventListener('click', function () { setBilling(false); });
  blY.addEventListener('click', function () { setBilling(true); });
  blM.style.cursor = blY.style.cursor = 'pointer';
  setBilling(false);

  /* ---------- FAQ accordion ---------- */
  $$('.faq-q').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.closest('.faq-item').classList.toggle('is-open', open);
    });
  });
  var firstFaq = $('.faq-q');
  if (firstFaq) { firstFaq.setAttribute('aria-expanded', 'true'); firstFaq.closest('.faq-item').classList.add('is-open'); }

  /* ---------- Waitlist form ---------- */
  var form = $('#waitlistForm'), card = $('#formCard'), okBox = $('#wfSuccess');
  var fields = {
    name: { el: $('#wf-name'), check: function (v) { return v.trim().length >= 1 ? '' : 'お名前を入力してください。'; } },
    email: { el: $('#wf-email'), check: function (v) {
      v = v.trim();
      if (!v) return 'メールアドレスを入力してください。';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'メールアドレスの形式が正しくありません（例: you@example.com）。';
      return '';
    } },
    size: { el: $('#wf-size'), check: function (v) { return v ? '' : 'チームの規模を選択してください。'; } },
    agree: { el: $('#wf-agree'), check: function (v, el) { return el.checked ? '' : '案内メールへの同意が必要です。'; } }
  };
  function validate(key, announce) {
    var f = fields[key], msg = f.check(f.el.value, f.el);
    var wrap = f.el.closest('.field'), err = $('#wf-' + key + '-err');
    wrap.classList.toggle('has-error', !!msg);
    wrap.classList.toggle('is-ok', !msg && key !== 'agree');
    err.textContent = msg;
    f.el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }
  Object.keys(fields).forEach(function (k) {
    var el = fields[k].el;
    el.addEventListener('blur', function () { if (el.value || el.dataset.touched) validate(k); });
    el.addEventListener('input', function () { el.dataset.touched = '1'; if (el.closest('.field').classList.contains('has-error')) validate(k); });
    el.addEventListener('change', function () { el.dataset.touched = '1'; validate(k); });
  });
  var submitBtn = $('#wfSubmit');
  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    var firstBad = null;
    Object.keys(fields).forEach(function (k) {
      if (!validate(k) && !firstBad) firstBad = k;
    });
    if (firstBad) {
      var w = fields[firstBad].el.closest('.field');
      w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake');
      fields[firstBad].el.focus();
      return;
    }
    submitBtn.disabled = true; submitBtn.classList.add('is-loading');
    $('.btn-t', submitBtn).textContent = '登録しています…';
    await sleep(1100);   // ダミー送信（外部通信なし）
    var name = fields.name.el.value.trim(), email = fields.email.el.value.trim();
    var h = 0; for (var i = 0; i < email.length; i++) h = (h * 31 + email.charCodeAt(i)) >>> 0;
    $('#wfQueue').textContent = '#' + String(1000 + (h % 8000)).padStart(4, '0');
    $('#wfMsg').textContent = name + ' さん、ありがとうございます。' + email + ' 宛に、招待の準備ができ次第ご案内します（※ デモのため実際には送信されません）。';
    var sparks = $('#sparks'); sparks.innerHTML = '';
    for (var s = 0; s < 18; s++) {
      var a = (s / 18) * Math.PI * 2 + Math.random() * 0.3, d = 70 + Math.random() * 50;
      var i2 = document.createElement('i');
      i2.style.setProperty('--x', Math.cos(a) * d + 'px'); i2.style.setProperty('--y', Math.sin(a) * d + 'px'); i2.style.setProperty('--r', (Math.random() * 360 - 180) + 'deg');
      sparks.appendChild(i2);
    }
    form.hidden = true; okBox.hidden = false; okBox.focus({ preventScroll: true });
    submitBtn.disabled = false; submitBtn.classList.remove('is-loading');
    $('.btn-t', submitBtn).textContent = 'ウェイトリストに参加する';
  });
  $('#wfAgain').addEventListener('click', function () {
    form.reset();
    Object.keys(fields).forEach(function (k) {
      var w = fields[k].el.closest('.field'); w.classList.remove('has-error', 'is-ok');
      $('#wf-' + k + '-err').textContent = ''; fields[k].el.removeAttribute('aria-invalid'); delete fields[k].el.dataset.touched;
    });
    okBox.hidden = true; form.hidden = false; fields.name.el.focus();
  });
})();
