/* ヒーローの回路図。外周の「口」が開発ループ、内側の「口」が Kairo のコアで、合わせて「回」になる。 */
(function () {
  'use strict';

  var canvas = document.getElementById('circuit');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var wrap = document.getElementById('boardCanvasWrap');
  var logEl = document.getElementById('boardLog');
  var statusEl = document.getElementById('boardStatus');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 外周を時計回りに並べる（x, y は 0〜1）
  var NODES = [
    { key: 'REQ',     name: '要件',     x: 0,  y: 0,  msg: '受け取った要件を、検証できる条件に分解' },
    { key: 'ARCH',    name: '設計',     x: 1,  y: 0,  msg: '影響する 4 サービスを特定し、ADR を起草' },
    { key: 'BUILD',   name: '実装',     x: 2,  y: 0,  msg: '作業ブランチで 7 ファイルを変更' },
    { key: 'TEST',    name: 'テスト',   x: 2,  y: 1,  msg: '184 件を実行、すべて成功' },
    { key: 'REVIEW',  name: 'レビュー', x: 2,  y: 2,  msg: '指摘 2 件を修正して、人の承認を依頼' },
    { key: 'DEPLOY',  name: 'デプロイ', x: 1,  y: 2,  msg: '承認を確認し、段階的に反映' },
    { key: 'OBSERVE', name: '監視',     x: 0,  y: 2,  msg: 'エラー率は 0.02%、基準内' },
    { key: 'LEARN',   name: '学習',     x: 0,  y: 1,  msg: 'レビューでの指摘を、次の設計に反映' }
  ];
  var TASKS = ['決済に Apple Pay を追加', '検索の応答を 200ms 以内に', '退会フローを見直す', '監査ログを CSV で出力'];

  var W = 0, H = 0, dpr = 1;
  var colors = {};
  var points = [];      // ノードの座標
  var core = { x: 0, y: 0, s: 0 };
  var ring = [];        // 外周の配線
  var spokes = [];      // コアとノードの配線
  var box = { w: 90, h: 48 };
  var pulses = [];
  var heat = NODES.map(function () { return 0; });
  var coreHeat = 0;
  var hover = -1;       // -1: なし, 8: コア
  var pointer = null;
  var visible = true;
  var rafId = 0;
  var last = 0;
  var idle = 1.2;       // 次の自動実行までの秒数
  var taskIndex = 0;
  var run = null;       // { step, count, startedAt }

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ['--surface', '--bg', '--ink', '--muted', '--line', '--line-2', '--accent', '--accent-ink', '--signal', '--grid-dot'].forEach(function (name) {
      colors[name.slice(2).replace(/-(\w)/g, function (_, c) { return c.toUpperCase(); })] = cs.getPropertyValue(name).trim();
    });
  }

  // 水平・垂直・45° だけで 2 点を結ぶ（基板の配線のような形）
  function route(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var sx = Math.sign(dx), sy = Math.sign(dy);
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax < 1 || ay < 1 || Math.abs(ax - ay) < 1) return [a, b];
    if (ax > ay) return [a, { x: a.x + sx * (ax - ay), y: a.y }, b];
    return [a, { x: a.x, y: a.y + sy * (ay - ax) }, b];
  }

  function makePath(pts) {
    var segs = [], total = 0;
    for (var i = 1; i < pts.length; i++) {
      var len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      segs.push({ a: pts[i - 1], b: pts[i], len: len, from: total });
      total += len;
    }
    return { pts: pts, segs: segs, total: total };
  }

  function at(path, d) {
    d = Math.max(0, Math.min(path.total, d));
    for (var i = 0; i < path.segs.length; i++) {
      var s = path.segs[i];
      if (d <= s.from + s.len || i === path.segs.length - 1) {
        var t = s.len ? (d - s.from) / s.len : 0;
        return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t };
      }
    }
    return path.pts[0];
  }

  function layout() {
    var rect = wrap.getBoundingClientRect();
    W = rect.width; H = rect.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    box.w = Math.max(78, Math.min(118, W * 0.23));
    box.h = W < 420 ? 46 : 52;
    var mx = box.w / 2 + Math.max(12, W * 0.045);
    var my = box.h / 2 + 24;
    var cols = [mx, W / 2, W - mx];
    var rows = [my, H / 2, H - my];
    points = NODES.map(function (n) { return { x: cols[n.x], y: rows[n.y] }; });
    core = { x: W / 2, y: H / 2, s: Math.min(W * 0.27, H * 0.27, 128) };
    ring = points.map(function (p, i) { return makePath([p, points[(i + 1) % points.length]]); });
    spokes = points.map(function (p) { return makePath(route(core, p)); });
    pulses = [];
    if (run) sendRing(run.step);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function stroke(path, color, width) {
    ctx.beginPath();
    ctx.moveTo(path.pts[0].x, path.pts[0].y);
    for (var i = 1; i < path.pts.length; i++) ctx.lineTo(path.pts[i].x, path.pts[i].y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function draw(time) {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var mono = getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
    var sans = getComputedStyle(document.documentElement).getPropertyValue('--font-sans');
    var serif = getComputedStyle(document.documentElement).getPropertyValue('--font-serif');

    // 下地の点。ポインタの近くは青緑に光る
    var gap = 22;
    for (var gx = (W % gap) / 2; gx < W; gx += gap) {
      for (var gy = (H % gap) / 2; gy < H; gy += gap) {
        var near = pointer ? Math.max(0, 1 - Math.hypot(gx - pointer.x, gy - pointer.y) / 90) : 0;
        ctx.globalAlpha = 1;
        ctx.fillStyle = near > 0.05 ? colors.signal : colors.gridDot;
        var r = 1 + near * 1.6;
        ctx.fillRect(gx - r / 2, gy - r / 2, r, r);
      }
    }

    // 配線
    spokes.forEach(function (p, i) {
      var active = hover === i || hover === 8;
      ctx.setLineDash([2, 5]);
      stroke(p, active ? colors.signal : colors.line2, active ? 1.8 : 1.2);
      ctx.setLineDash([]);
    });
    ring.forEach(function (p, i) {
      var active = hover === i || hover === (i + 1) % 8;
      stroke(p, active ? colors.signal : colors.line2, active ? 2.4 : 1.6);
    });

    // 信号
    pulses.forEach(function (pl) {
      var path = pl.path;
      var tail = 46;
      for (var k = 9; k >= 0; k--) {
        var d = pl.d - (k / 9) * tail;
        if (d < 0) continue;
        var q = at(path, d);
        ctx.globalAlpha = 1 - k / 10;
        ctx.fillStyle = pl.color === 'accent' ? colors.accent : colors.signal;
        ctx.beginPath();
        ctx.arc(q.x, q.y, (pl.color === 'accent' ? 4 : 3) * (1 - k / 14), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    // コア
    var s = core.s, cx = core.x, cy = core.y;
    if (coreHeat > 0.01) {
      ctx.globalAlpha = coreHeat * 0.5;
      roundRect(cx - s / 2 - 8, cy - s / 2 - 8, s + 16, s + 16, 22);
      ctx.strokeStyle = colors.signal;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    roundRect(cx - s / 2, cy - s / 2, s, s, 16);
    ctx.fillStyle = colors.ink;
    ctx.fill();
    var inner = s - 14;
    roundRect(cx - inner / 2, cy - inner / 2, inner, inner, 10);
    ctx.setLineDash([inner * 0.7, inner * 0.3]);
    ctx.lineDashOffset = -(time || 0) * 0.018;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = hover === 8 ? 2.6 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.fillStyle = colors.bg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(s * 0.22) + 'px ' + serif;
    ctx.fillText('Kairo', cx, cy - s * 0.06);
    ctx.font = '500 ' + Math.max(9, Math.round(s * 0.09)) + 'px ' + mono;
    ctx.fillText('CORE', cx, cy + s * 0.18);

    // ノード
    points.forEach(function (p, i) {
      var n = NODES[i], h = heat[i];
      var x = p.x - box.w / 2, y = p.y - box.h / 2;
      var lift = hover === i ? 2 : 0;
      y -= lift;
      if (h > 0.01) {
        ctx.globalAlpha = h * 0.55;
        var g = 4 + (1 - h) * 12;
        roundRect(x - g, y - g, box.w + g * 2, box.h + g * 2, 12 + g);
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      roundRect(x, y, box.w, box.h, 12);
      ctx.fillStyle = h > 0.5 ? colors.accent : colors.surface;
      ctx.fill();
      ctx.strokeStyle = h > 0.5 ? colors.accent : (hover === i ? colors.ink : colors.line2);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = h > 0.5 ? colors.accentInk : colors.ink;
      ctx.font = '700 ' + (W < 420 ? 13 : 14.5) + 'px ' + sans;
      ctx.fillText(n.name, p.x, p.y - lift - 6);
      ctx.fillStyle = h > 0.5 ? colors.accentInk : colors.muted;
      ctx.font = '500 9px ' + mono;
      ctx.fillText(n.key, p.x, p.y - lift + 12);
    });
  }

  function log(tag, text) {
    var p = document.createElement('p');
    var b = document.createElement('b');
    b.textContent = tag;
    p.appendChild(b);
    p.appendChild(document.createTextNode(text));
    p.title = text;
    logEl.appendChild(p);
    while (logEl.childNodes.length > 3) logEl.removeChild(logEl.firstChild);
  }

  function lightNode(i) {
    heat[i] = 1;
    log(NODES[i].key, NODES[i].msg);
  }

  function sendRing(step) {
    pulses.push({ path: ring[(run.start + step) % 8], d: 0, color: 'accent', ringStep: step });
  }

  function startRun(from) {
    var start = typeof from === 'number' ? from : 0;
    var task = TASKS[taskIndex++ % TASKS.length];
    pulses = [];
    run = { start: start, step: 0 };
    statusEl.textContent = '実行中';
    log('TASK', '「' + task + '」を投入');
    heat[start] = 1;
    coreHeat = 1;
    log(NODES[start].key, NODES[start].msg);
    if (reduced.matches) {
      // 動きを抑える設定では、結果だけを一度に表示する
      for (var i = 1; i < 8; i++) lightNode((start + i) % 8);
      finishRun();
      draw(0);
      return;
    }
    pulses.push({ path: spokes[start], d: 0, color: 'signal' });
    sendRing(0);
    wake();
  }

  function finishRun() {
    log('DONE', '一周が完了。次の要件を待っています');
    run = null;
    idle = 3.5;
    statusEl.textContent = '同期中';
  }

  function syncAll() {
    coreHeat = 1;
    log('CORE', '8 つの工程へ、最新の文脈を配布');
    if (reduced.matches) {
      for (var j = 0; j < 8; j++) heat[j] = 0.4;
      draw(0);
      return;
    }
    spokes.forEach(function (p, i) { pulses.push({ path: p, d: 0, color: 'signal', target: i }); });
    idle = Math.max(idle, 3);
    wake();
  }

  function update(dt) {
    var speed = Math.max(W, H) * 0.62;
    var arrived = [];
    pulses = pulses.filter(function (pl) {
      pl.d += speed * dt;
      if (pl.d < pl.path.total) return true;
      arrived.push(pl);
      return false;
    });
    arrived.forEach(function (pl) {
      if (pl.target !== undefined) heat[pl.target] = 0.85;
      if (pl.ringStep === undefined || !run) return;
      var next = pl.ringStep + 1;
      if (next < 8) {
        run.step = next;
        var node = (run.start + next) % 8;
        lightNode(node);
        coreHeat = 0.8;
        pulses.push({ path: spokes[node], d: 0, color: 'signal' });
        sendRing(next);
      } else {
        heat[run.start] = 1;
        finishRun();
      }
    });
    heat = heat.map(function (h) { return Math.max(0, h - dt * 0.85); });
    coreHeat = Math.max(0, coreHeat - dt * 1.1);
    if (!run) {
      idle -= dt;
      if (idle <= 0) startRun(0);
    }
  }

  function frame(t) {
    rafId = 0;
    if (!visible || document.hidden || reduced.matches) return;
    var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    update(dt);
    draw(t);
    rafId = requestAnimationFrame(frame);
  }

  function wake() {
    if (!rafId && visible && !document.hidden && !reduced.matches) {
      last = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  function hit(e) {
    var r = canvas.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    pointer = { x: x, y: y };
    if (Math.abs(x - core.x) <= core.s / 2 && Math.abs(y - core.y) <= core.s / 2) return 8;
    for (var i = 0; i < points.length; i++) {
      if (Math.abs(x - points[i].x) <= box.w / 2 + 4 && Math.abs(y - points[i].y) <= box.h / 2 + 4) return i;
    }
    return -1;
  }

  canvas.addEventListener('pointermove', function (e) {
    hover = hit(e);
    canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
    if (reduced.matches) draw(0);
  });
  canvas.addEventListener('pointerleave', function () {
    hover = -1; pointer = null;
    if (reduced.matches) draw(0);
  });
  canvas.addEventListener('click', function (e) {
    var h = hit(e);
    if (h === 8) syncAll();
    else if (h >= 0) startRun(h);
    if (e.pointerType === 'touch') { hover = -1; pointer = null; }
  });
  document.getElementById('runLoop').addEventListener('click', function () { startRun(0); });
  document.getElementById('syncAll').addEventListener('click', syncAll);

  function redraw() { readColors(); draw(performance.now()); }
  document.addEventListener('themechange', redraw);
  document.addEventListener('visibilitychange', wake);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      wake();
    }).observe(wrap);
  }
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      var r = wrap.getBoundingClientRect();
      if (Math.abs(r.width - W) < 0.5 && Math.abs(r.height - H) < 0.5) return;
      layout();
      draw(performance.now());
    }).observe(wrap);
  }
  var onMotionChange = function () { pulses = []; run = null; statusEl.textContent = '同期中'; redraw(); wake(); };
  if (reduced.addEventListener) reduced.addEventListener('change', onMotionChange);

  readColors();
  layout();
  log('CORE', 'checkout-service に接続しました');
  draw(0);
  wake();
})();
