/* 機能紹介のタブと4つのミニデモ */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function fill(r) { r.style.setProperty('--v', (r.value - r.min) / (r.max - r.min) * 100 + '%'); }

  // ── タブ ──
  var tabs = [].slice.call(document.querySelectorAll('[role="tab"]'));
  function select(t, focus) {
    tabs.forEach(function (x) {
      var on = x === t;
      x.setAttribute('aria-selected', String(on));
      x.tabIndex = on ? 0 : -1;
      $(x.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) t.focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var n = tabs.length, to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1 + n, ArrowLeft: i - 1 + n, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(tabs[to % n], true);
    });
  });

  // ── 1. 設計の同期 ──
  var boxes = [].slice.call(document.querySelectorAll('[data-f]')), shown = null;
  function sync() {
    var f = {};
    boxes.forEach(function (b) { f[b.dataset.f] = b.checked; });
    var lines = [['type Order = {'], ['  id: string'], ['  total: number']];
    if (f.coupon) lines.push(['  coupon?: Coupon', 1]);
    lines.push(f.ship ? ['  shipTo: Address[]', 1] : ['  shipTo: Address']);
    if (f.refund) lines.push(['  refunds: Refund[]', 1]);
    lines.push(['}']);
    if (f.coupon) lines.push([''], ['type Coupon = { code: string }', 1]);
    if (f.refund) lines.push(f.coupon ? ['type Refund = { amount: number }', 1] : [''], f.coupon ? null : ['type Refund = { amount: number }', 1]);
    lines = lines.filter(Boolean);
    var code = $('sync-code'), now = {};
    code.textContent = '';
    lines.forEach(function (l) {
      var s = document.createElement('span');
      s.textContent = l[0] || ' ';
      if (l[1]) { s.className = 'new' + (shown && !shown[l[0]] ? ' fresh' : ''); }
      now[l[0]] = 1;
      code.appendChild(s);
    });
    shown = now;
    var files = (f.coupon ? 4 : 0) + (f.ship ? 7 : 0) + (f.refund ? 5 : 0);
    var tests = (f.coupon ? 6 : 0) + (f.ship ? 11 : 0) + (f.refund ? 9 : 0);
    $('sync-out').innerHTML = files
      ? '書き換えるファイル<b>' + files + '</b>件、足すテスト<b>' + tests + '</b>件'
      : 'もとの設計と同じです。書き換えるファイルはありません';
  }
  boxes.forEach(function (b) { b.addEventListener('change', sync); });
  sync();

  // ── 2. 並列実行（依存関係つきのリストスケジューリング） ──
  var TASKS = [
    { k: '設計', d: 3, need: [] }, { k: 'DB', d: 3, need: [0] }, { k: 'API', d: 5, need: [1] },
    { k: '決済', d: 4, need: [1] }, { k: '画面', d: 6, need: [0] }, { k: '単体', d: 3, need: [2, 3] },
    { k: 'E2E', d: 4, need: [2, 4] }, { k: '確認', d: 3, need: [5, 6] }
  ];
  var SUM = TASKS.reduce(function (s, t) { return s + t.d; }, 0);
  // その工程から終わりまでの最長時間。長いものから先に割り当てる
  function tail(i) {
    var best = 0;
    TASKS.forEach(function (t, j) { if (t.need.indexOf(i) >= 0) best = Math.max(best, tail(j)); });
    return TASKS[i].d + best;
  }
  function schedule(n) {
    var free = [], plan = [], left = TASKS.map(function (_, i) { return i; });
    for (var a = 0; a < n; a++) free.push(0);
    var now = 0;
    while (left.length) {
      var ready = left.filter(function (i) {
        return TASKS[i].need.every(function (j) { return plan[j] && plan[j].e <= now; });
      }).sort(function (p, q) { return tail(q) - tail(p); });
      ready.forEach(function (i) {
        var lane = free.findIndex(function (t) { return t <= now; });
        if (lane < 0) return;
        plan[i] = { s: now, e: now + TASKS[i].d, lane: lane };
        free[lane] = plan[i].e;
        left.splice(left.indexOf(i), 1);
      });
      var next = plan.filter(function (p) { return p && p.e > now; }).map(function (p) { return p.e; });
      now = Math.min.apply(null, next);
    }
    return { plan: plan, end: Math.max.apply(null, plan.map(function (p) { return p.e; })) };
  }
  var CP = tail(0), gantt = $('gantt'), lanes = [], blocks = [];
  for (var i = 0; i < 4; i++) {
    var l = document.createElement('div');
    l.className = 'lane'; l.style.top = i * 58 + 'px';
    gantt.appendChild(l); lanes.push(l);
  }
  TASKS.forEach(function (t) {
    var b = document.createElement('div');
    b.className = 'block'; b.textContent = t.k; b.style.width = t.d / SUM * 100 + '%';
    gantt.appendChild(b); blocks.push(b);
  });
  // 全体の長さを決めている工程（終わりから逆にたどる）
  function critical(r) {
    var hot = {}, t = r.end, after = -1;
    while (t > 0) {
      // 次の工程を待たせていたもの: 依存先か、同じエージェントの直前の仕事
      var i = r.plan.findIndex(function (p, j) {
        return p.e === t && (after < 0 || TASKS[after].need.indexOf(j) >= 0 || p.lane === r.plan[after].lane);
      });
      if (i < 0) break;
      hot[i] = 1; after = i; t = r.plan[i].s;
    }
    return hot;
  }
  var range = $('flow-range');
  function flow() {
    var n = +range.value, r = schedule(n), hot = critical(r);
    fill(range);
    $('flow-n').textContent = n;
    lanes.forEach(function (x, i) { x.classList.toggle('is-spare', i >= n); });
    blocks.forEach(function (b, i) {
      b.style.left = r.plan[i].s / SUM * 100 + '%';
      b.style.top = r.plan[i].lane * 58 + 'px';
      b.classList.toggle('crit', !!hot[i]);
    });
    var best = r.end === CP, fewer = n > 1 && schedule(n - 1).end === r.end;
    $('flow-out').innerHTML = '<b>' + r.end + '</b>分で完了。' + (
      n === 1 ? '順番に1つずつ進めた場合です' :
      fewer ? 'これ以上増やしても縮みません。黄色の工程は順番にしか進められないためです' :
      best ? '1体のときより' + (SUM - r.end) + '分早く、この設計での最短です' :
      '1体のときより' + (SUM - r.end) + '分早く終わります');
  }
  range.addEventListener('input', flow);
  flow();

  // ── 3. 承認ゲート ──
  var CHANGES = [
    ['ボタンの文言を修正', 1], ['一覧に並べ替えを追加', 2], ['検索に索引を追加', 3],
    ['決済の再試行を変更', 4], ['使っていない列を削除', 5]
  ];
  var approved = {}, ul = $('gates');
  var rows = CHANGES.map(function (c, i) {
    var li = document.createElement('li');
    li.innerHTML = '<span></span><svg viewBox="0 0 56 28" aria-hidden="true"><path d="M2 18H16M42 18H54"/><path class="lv" d="M16 18H42"/></svg><div></div>';
    li.firstChild.textContent = c[0];
    li.lastChild.addEventListener('click', function (e) {
      if (e.target.tagName !== 'BUTTON') return;
      approved[i] = 1; gates();
      li.lastChild.tabIndex = -1; li.lastChild.focus();
    });
    ul.appendChild(li);
    return li;
  });
  function gates() {
    var level = +document.querySelector('[name="trust"]:checked').value, wait = 0;
    rows.forEach(function (li, i) {
      var auto = CHANGES[i][1] <= level, ok = auto || approved[i], cell = li.lastChild;
      li.className = ok ? 'ok' : '';
      if (!ok) wait++;
      cell.innerHTML = auto ? '<em>自動で通過</em>' : approved[i] ? '<em>承認済み</em>' : '<button type="button">承認する</button>';
      if (!ok) cell.firstChild.setAttribute('aria-label', CHANGES[i][0] + 'を承認する');
    });
    $('gate-out').innerHTML = !wait ? '5件すべてが流れました' :
      '<b>' + wait + '</b>件が承認を待っています。' + (level === 4 ? '削除を伴う変更は、どの設定でも止まります' : '');
  }
  [].forEach.call(document.querySelectorAll('[name="trust"]'), function (r) {
    r.addEventListener('change', function () { approved = {}; gates(); });
  });
  gates();

  // ── 4. 実行の記録 ──
  var EVENTS = [
    ['10:02', '課題を受け取った', '「クーポン機能を追加」から、要件を6件に分けました。'],
    ['10:03', '設計を2案つくった', '案A は決済を拡張する。案B は注文の側で割り引く。'],
    ['10:05', '案B を選んだ', '決済の仕組みを変えずに済み、影響するファイルが9件から4件に減るためです。'],
    ['10:11', 'テストが1件失敗した', '割引後の金額に1円の端数が出ました。切り捨ての決まりが設計にありません。'],
    ['10:12', '設計に戻って直した', '端数は切り捨てる、と設計に追記しました。過去の請求書と同じ扱いです。'],
    ['10:16', '42件のテストに通った', '走らせ直したのは API とテストだけです。画面はそのまま使いました。'],
    ['10:17', '承認を依頼した', '金額の計算が変わるため、自動では流さずに止めました。']
  ];
  var tr = $('trace-range'), tsvg = $('trace-svg'), split = -1, TW = 640;
  function X(i) { return 14 + i * (TW - 28) / 6; }
  function trace() {
    TW = tsvg.clientWidth || TW;
    tsvg.setAttribute('viewBox', '0 0 ' + TW + ' 96');
    var n = +tr.value, s = '<path d="M' + X(0) + ' 24H' + X(6) + '"/>';
    if (n) s += '<path class="on" d="M' + X(0) + ' 24H' + X(n) + '"/>';
    if (split >= 0) {
      var x = X(split), end = Math.min(TW - 14, x + 48 + TW * .2);
      s += '<path class="br" pathLength="1" d="M' + x + ' 24L' + (x + 48) + ' 72H' + end + '"/><circle class="brc" cx="' + end + '" cy="72" r="9"/>';
    }
    EVENTS.forEach(function (_, i) {
      s += '<circle class="' + (i === n ? 'now' : i < n ? 'on' : '') + '" cx="' + X(i) + '" cy="24" r="' + (i === n ? 11 : 9) + '"/>';
    });
    tsvg.innerHTML = s;
    fill(tr);
    var e = EVENTS[n];
    tr.setAttribute('aria-valuetext', e[0] + ' ' + e[1]);
    $('ev-t').textContent = e[0]; $('ev-h').textContent = e[1]; $('ev-b').textContent = e[2];
  }
  tr.addEventListener('input', function () { split = -1; $('trace-out').textContent = ''; $('branch').hidden = +tr.value > 4; trace(); });
  $('branch').addEventListener('click', function () {
    split = +tr.value; trace();
    $('trace-out').textContent = EVENTS[split][0] + ' から分岐しました。もとの実行はそのまま残ります';
  });
  new ResizeObserver(trace).observe($('rail'));
  trace();
})();
