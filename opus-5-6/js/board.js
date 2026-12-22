/* ヒーローの回路図。
   工程（部品）と配線を持つ小さなシミュレーションで、部品を動かすと下流だけが走り直す。
   承認スイッチが入るまで、本番のランプは点かない。 */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  var svg = document.getElementById('traces');
  var msg = document.getElementById('board-msg');
  if (!stage || !svg) return;

  var NS = 'http://www.w3.org/2000/svg';
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = matchMedia('(max-width: 819px)');
  var GRID = 12;
  var ISSUES = [
    [214, 'クーポン機能を追加'], [215, '領収書をまとめて発行'],
    [216, '在庫の引き当てを高速化'], [217, '通知の時間帯を選べるように']
  ];

  // wide: 横に流れる配置 / tall: 縦に流れる配置（いずれも 0〜1 の比率）
  var parts = {
    issue:  { name: '課題',   dur: .8, run: '読み取り中', done: function () { return '要件 6件'; },       wide: [.068, .26], tall: [.24, .062] },
    design: { name: '設計',   dur: 1.1, run: '構成を検討中', done: function () { return '設計 v' + version; }, wide: [.235, .52], tall: [.5, .225] },
    ui:     { name: '画面',   dur: 1.5, run: '画面を生成中', done: function () { return '3画面'; },         wide: [.43, .16], tall: [.165, .42] },
    api:    { name: 'API',    dur: 1.2, run: '実装中',      done: function () { return '4経路'; },         wide: [.465, .5], tall: [.5, .42] },
    data:   { name: 'データ', dur: .9, run: '移行を作成中', done: function () { return '移行 1本'; },       wide: [.42, .84], tall: [.835, .42] },
    test:   { name: 'テスト', dur: 1.3, run: '実行中',      done: function () { return '42件 成功'; },     wide: [.635, .36], tall: [.5, .605] },
    gate:   { name: '承認',   wide: [.792, .62], tall: [.33, .765], fixed: true },
    prod:   { name: '本番',   wide: [.932, .4], tall: [.77, .9], fixed: true }
  };
  var edges = [
    ['issue', 'design'], ['design', 'ui'], ['design', 'api'], ['design', 'data'],
    ['ui', 'test'], ['api', 'test'], ['data', 'test'], ['test', 'gate'], ['gate', 'prod']
  ].map(function (e) { return { a: e[0], b: e[1], p: 0, d: 0 }; });

  var version = 12, round = 0, closed = false, litFor = 0;
  var W = 0, H = 0, tall = false, moved = {};

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    n.className = cls;
    if (html) n.innerHTML = html;
    return n;
  }
  function path(cls) {
    var p = document.createElementNS(NS, 'path');
    p.setAttribute('class', cls);
    return p;
  }
  function setText(node, t) { if (node.textContent !== t) node.textContent = t; }
  function say(t) { setText(msg, t); }

  // ── 部品をつくる ──
  Object.keys(parts).forEach(function (k) {
    var n = parts[k];
    n.key = k; n.state = 'idle'; n.t = 0;
    if (k === 'gate') {
      n.el = el('button', 'breaker',
        '<svg viewBox="0 0 104 92" aria-hidden="true"><circle class="halo" cx="14" cy="46" r="8"/>' +
        '<circle class="c c1" cx="14" cy="46" r="8"/><circle class="c c2" cx="90" cy="46" r="8"/>' +
        '<path class="lever" d="M14 46H86"/></svg><span>承認</span>');
      n.el.type = 'button';
      n.el.setAttribute('aria-pressed', 'false');
      n.el.setAttribute('aria-label', '承認スイッチ');
      n.el.addEventListener('click', toggleGate);
    } else if (k === 'prod') {
      n.el = el('div', 'lamp', '本番');
    } else {
      n.el = el('button', 'part', '<b>' + n.name + '</b><small>待機</small>');
      n.el.type = 'button';
      n.el.setAttribute('aria-label', n.name + '。押すとここから走り直します。矢印キーで動かせます');
      n.small = n.el.querySelector('small');
      grab(n);
    }
    stage.appendChild(n.el);
  });
  edges.forEach(function (e) {
    e.base = path('tr-base'); e.live = path('tr-live'); e.flow = path('tr-flow');
    e.flow.style.opacity = 0;
  });
  ['base', 'live', 'flow'].forEach(function (l) { edges.forEach(function (e) { svg.appendChild(e[l]); }); });

  // ── 配置と配線 ──
  function place(n) {
    n.w = n.el.offsetWidth; n.h = n.el.offsetHeight;
    var r = moved[n.key] || n[tall ? 'tall' : 'wide'];
    var hw = n.w / 2, hh = n.h / 2;
    n.x = Math.max(hw, Math.min(W - hw, r[0] * W));
    n.y = Math.max(hh, Math.min(H - hh, r[1] * H));
    n.el.style.transform = 'translate(' + (n.x - hw) + 'px,' + (n.y - hh) + 'px)';
  }

  // 折れ線の角を45度に落とす
  function chamfer(pts, c) {
    var out = [pts[0]], last = pts.length - 1;
    for (var i = 1; i < last; i++) {
      var a = pts[i - 1], b = pts[i], d = pts[i + 1];
      var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(d[0] - b[0], d[1] - b[1]);
      if (l1 < .5 || l2 < .5) continue;
      var k = Math.min(c, i === 1 ? l1 : l1 / 2, i === last - 1 ? l2 : l2 / 2);
      out.push([b[0] + (a[0] - b[0]) / l1 * k, b[1] + (a[1] - b[1]) / l1 * k]);
      out.push([b[0] + (d[0] - b[0]) / l2 * k, b[1] + (d[1] - b[1]) / l2 * k]);
    }
    out.push(pts[last]);
    return out;
  }

  // u は流れる向き、v はそれに直交する向き
  function route(u1, v1, u2, v2) {
    var du = u2 - u1, dv = v2 - v1;
    if (du >= 16) {
      var m = (u1 + u2) / 2;
      return chamfer([[u1, v1], [m, v1], [m, v2], [u2, v2]], du / 2);
    }
    var s = 18, vm = Math.abs(dv) > 110 ? (v1 + v2) / 2 : Math.max(v1, v2) + 58;
    return chamfer([[u1, v1], [u1 + s, v1], [u1 + s, vm], [u2 - s, vm], [u2 - s, v2], [u2, v2]], 12);
  }

  function half(n, out) {
    if (n.key === 'gate') return tall ? 0 : (out ? 46 : 46);
    return (tall ? n.h : n.w) / 2;
  }

  function wire() {
    var cross = tall ? 'x' : 'y', main = tall ? 'y' : 'x';
    // 同じ部品から出入りする配線は、相手の並び順に間隔をあけて平行に走らせる
    Object.keys(parts).forEach(function (k) {
      ['a', 'b'].forEach(function (side) {
        var other = side === 'a' ? 'b' : 'a';
        var list = edges.filter(function (e) { return e[side] === k; })
          .sort(function (p, q) { return parts[p[other]][cross] - parts[q[other]][cross]; });
        list.forEach(function (e, i) { e['o' + side] = (i - (list.length - 1) / 2) * 13; });
      });
    });
    edges.forEach(function (e) {
      var A = parts[e.a], B = parts[e.b];
      var u1 = A[main] + half(A, true), v1 = A[cross] + e.oa;
      var u2 = B[main] - half(B, false), v2 = B[cross] + e.ob;
      // 縦配置のスイッチは横倒しのまま、左の接点に入り右の接点から出る
      if (tall && B.key === 'gate') { v2 = B.x - 38; u2 = B.y - 8; }
      if (tall && A.key === 'gate') { v1 = A.x + 38; u1 = A.y + 8; }
      var pts = route(u1, v1, u2, v2), len = 0;
      if (tall) pts = pts.map(function (p) { return [p[1], p[0]]; });
      for (var i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      e.len = len;
      var d = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
      e.base.setAttribute('d', d); e.live.setAttribute('d', d); e.flow.setAttribute('d', d);
    });
  }

  function layout() {
    var w = stage.clientWidth, h = stage.clientHeight, t = narrow.matches;
    if (!w) return;
    if (t !== tall) moved = {};
    W = w; H = h; tall = t;
    Object.keys(parts).forEach(function (k) { place(parts[k]); });
    wire(); paint(0);
  }

  // ── 流れ ──
  function downstream(k, seen) {
    seen = seen || {};
    edges.forEach(function (e) { if (e.a === k && !seen[e.b]) { seen[e.b] = 1; downstream(e.b, seen); } });
    return seen;
  }

  function rerun(k) {
    var hit = downstream(k), count = 0;
    Object.keys(hit).forEach(function (h) { if (!parts[h].fixed) count++; });
    hit[k] = 1;
    Object.keys(hit).forEach(function (h) { parts[h].state = 'idle'; parts[h].t = 0; });
    edges.forEach(function (e) { if (hit[e.a]) e.p = 0; });
    if (k === 'design' || k === 'issue') version++;
    closed = false; litFor = 0;
    say(count ? '「' + parts[k].name + '」の変更を検知。下流の' + count + '工程だけを走らせ直します' : 'テストだけを走らせ直します');
    wake();
  }

  function restart() {
    round = (round + 1) % ISSUES.length;
    Object.keys(parts).forEach(function (k) { parts[k].state = 'idle'; parts[k].t = 0; });
    edges.forEach(function (e) { e.p = 0; });
    closed = false; litFor = 0; version++;
    announce();
  }

  function announce() { say('#' + ISSUES[round][0] + '「' + ISSUES[round][1] + '」を実行しています'); }

  function toggleGate() {
    closed = !closed;
    if (!closed) {
      parts.gate.state = parts.prod.state = 'idle';
      edges[edges.length - 1].p = 0; litFor = 0;
      say('承認を取り消しました。本番には流れません');
    } else if (parts.test.state !== 'done') {
      say('先に承認しました。テストに通りしだい本番へ流れます');
    }
    wake();
  }

  function step(dt) {
    var quick = calm.matches ? 20 : 1;
    edges.forEach(function (e) {
      if (parts[e.a].state === 'done' && e.p < 1) e.p = Math.min(1, e.p + dt * quick * 330 / Math.max(e.len, 60));
    });
    Object.keys(parts).forEach(function (k) {
      var n = parts[k];
      if (n.state === 'idle' || n.state === 'wait') {
        var ready = edges.every(function (e) { return e.b !== k || e.p >= 1; });
        if (!ready) return;
        if (k === 'gate') {
          if (closed) n.state = 'done';
          else if (n.state !== 'wait') { n.state = 'wait'; say('承認待ちです。スイッチを入れると本番へ流れます'); }
        } else if (k === 'prod') {
          n.state = 'done'; litFor = 0;
          say('#' + ISSUES[round][0] + ' を本番に反映しました');
        } else { n.state = 'run'; n.t = 0; }
      } else if (n.state === 'run') {
        n.t = Math.min(1, n.t + dt * quick / n.dur);
        if (n.t >= 1) n.state = 'done';
      }
    });
    if (parts.prod.state === 'done' && !calm.matches) {
      litFor += dt;
      if (litFor > 7) restart();
    }
  }

  var clock = 0;
  function paint(dt) {
    var lit = parts.prod.state === 'done';
    clock += dt;
    edges.forEach(function (e) {
      e.d = e.p >= e.d ? e.p : Math.max(e.p, e.d - dt * 5);
      e.live.style.strokeDasharray = (e.d * e.len).toFixed(1) + ' ' + (e.len + 20).toFixed(1);
      e.live.style.opacity = e.d > .005 ? 1 : 0;
      var on = !calm.matches && e.p >= 1 && (lit || parts[e.b].state === 'run');
      e.flow.style.opacity = on ? 1 : 0;
      if (on) e.flow.style.strokeDashoffset = (-clock * 90 % 36).toFixed(1);
    });
    Object.keys(parts).forEach(function (k) {
      var n = parts[k];
      if (k === 'prod') { n.el.classList.toggle('is-on', lit); return; }
      if (k === 'gate') {
        n.el.classList.toggle('is-wait', n.state === 'wait');
        n.el.classList.toggle('is-on', closed);
        n.el.setAttribute('aria-pressed', String(closed));
        setText(n.el.lastChild, closed ? '承認済み' : n.state === 'wait' ? '承認する' : '承認');
        return;
      }
      n.el.classList.toggle('is-run', n.state === 'run');
      n.el.classList.toggle('is-done', n.state === 'done');
      n.el.style.setProperty('--p', n.state === 'run' ? n.t.toFixed(3) : 0);
      setText(n.small, n.state === 'run' ? n.run : n.state === 'done' ? n.done() : '待機');
    });
  }

  // 画面外にいるあいだと、承認待ちで何も動かないあいだは止める
  var raf = 0, prev = 0, visible = true;
  function busy() {
    return parts.gate.state !== 'wait' && !(calm.matches && parts.prod.state === 'done') ||
      edges.some(function (e) { return e.d !== e.p; });
  }
  function frame(now) {
    var dt = Math.min(.05, (now - prev) / 1000 || 0);
    prev = now;
    step(dt); paint(dt);
    raf = visible && busy() ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!raf && visible) { prev = performance.now(); raf = requestAnimationFrame(frame); } }

  // ── ドラッグ、タップ、矢印キー ──
  function moveTo(n, x, y) {
    x = Math.round(x / GRID) * GRID; y = Math.round(y / GRID) * GRID;
    moved[n.key] = [x / W, y / H];
    place(n); wire(); paint(0);
  }
  function grab(n) {
    var from = null, dragged = false, keyTimer = 0;
    n.el.addEventListener('pointerdown', function (ev) {
      if (ev.button) return;
      from = { px: ev.clientX, py: ev.clientY, x: n.x, y: n.y }; dragged = false;
      n.el.setPointerCapture(ev.pointerId);
    });
    n.el.addEventListener('pointermove', function (ev) {
      if (!from) return;
      var dx = ev.clientX - from.px, dy = ev.clientY - from.py;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      dragged = true;
      n.el.classList.add('is-drag');
      moveTo(n, from.x + dx, from.y + dy);
    });
    function drop() {
      if (!from) return;
      from = null;
      n.el.classList.remove('is-drag');
      if (dragged) rerun(n.key);
    }
    n.el.addEventListener('pointerup', drop);
    n.el.addEventListener('pointercancel', drop);
    n.el.addEventListener('click', function () {
      if (dragged) { dragged = false; return; }
      rerun(n.key);
    });
    n.el.addEventListener('keydown', function (ev) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      dragged = false;
      if (!d) return;
      ev.preventDefault();
      moveTo(n, n.x + d[0] * GRID * 2, n.y + d[1] * GRID * 2);
      clearTimeout(keyTimer);
      keyTimer = setTimeout(function () { rerun(n.key); }, 450);
    });
  }

  layout();
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(function (es) {
    visible = es[es.length - 1].isIntersecting;
    if (visible) wake();
  }).observe(stage);
  announce();
  wake();
})();
