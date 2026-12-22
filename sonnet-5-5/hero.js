/* Kairo hero — エージェント回路図（Canvas 2D）
   Issue → 設計 → (実装 / 検証 / レビュー) → リリース。信号パケットが基板の配線上を流れる。 */
(function () {
  'use strict';
  var canvas = document.getElementById('heroCanvas');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var caption = document.getElementById('heroCaption');
  var shippedEl = document.getElementById('heroShipped');
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DEFAULT_CAPTION = caption ? caption.textContent : '';

  var NODES = {
    issue:    { fx: 0.11, fy: 0.50, label: 'Issue',   glyph: '#',  desc: '課題・要望の入口。Slack や Jira からそのまま流れてきます。' },
    planner:  { fx: 0.36, fy: 0.50, label: '設計',    glyph: '◇', desc: '設計エージェント。要件を分解し、構成図とタスクを起こします。' },
    coder:    { fx: 0.62, fy: 0.20, label: '実装',    glyph: '</>', desc: '実装エージェント。ブランチを切り、差分とテストを書きます。' },
    tester:   { fx: 0.62, fy: 0.50, label: '検証',    glyph: '✓',  desc: '検証エージェント。テストを実行し、失敗を切り分けます。' },
    reviewer: { fx: 0.62, fy: 0.80, label: 'レビュー', glyph: '◎',  desc: 'レビューエージェント。ガードレールに沿って指摘と修正案を返します。' },
    release:  { fx: 0.88, fy: 0.50, label: 'リリース', glyph: '↗',  desc: '承認ゲートを通過した変更だけが、ここから本番へ出ていきます。' }
  };
  var EDGES = [
    ['issue', 'planner'],
    ['planner', 'coder'], ['planner', 'tester'], ['planner', 'reviewer'],
    ['coder', 'release'], ['tester', 'release'], ['reviewer', 'release']
  ];

  var W = 0, H = 0, dpr = 1, nodeSize = 46;
  var colors = {};
  var edges = [];       // { a, b, pts, len, cum }
  var packets = [];
  var timers = [];      // { at, fn }
  var ripples = [];
  var tasks = {};       // id -> { arrived }
  var taskSeq = 0;
  var shipped = 0;
  var pointer = { x: -999, y: -999, in: false };
  var hovered = null;
  var running = true;
  var visible = true;
  var last = 0, now = 0;
  var rafId = 0;
  var lastSpawn = 0;
  var activeGlow = {};  // node key -> glow strength (decays)

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    var g = function (n) { return cs.getPropertyValue(n).trim(); };
    colors = {
      bg: g('--bg-2'), surface: g('--surface-2'), line: g('--line-strong'), text: g('--text'),
      muted: g('--muted'), accent: g('--accent-text'), accentFill: g('--accent'), onAccent: g('--on-accent'),
      signal: g('--signal'), dot: g('--grid-dot'),
      mono: g('--font-mono'), sans: g('--font-sans')
    };
  }

  function pos(key) {
    var n = NODES[key];
    return { x: n.fx * W, y: n.fy * H };
  }

  // 配線: 水平 → 垂直 → 水平 の 3 区間に面取り（45°）を入れたポリライン
  function buildEdges() {
    edges = EDGES.map(function (pair) {
      var a = pos(pair[0]), b = pos(pair[1]);
      var pts;
      if (Math.abs(a.y - b.y) < 1) {
        pts = [a, b];
      } else {
        var mx = a.x + (b.x - a.x) * 0.5;
        var r = Math.min(14, Math.abs(b.y - a.y) / 2, Math.abs(mx - a.x) - 4);
        var sy = b.y > a.y ? 1 : -1;
        pts = [
          a,
          { x: mx - r, y: a.y }, { x: mx, y: a.y + sy * r },
          { x: mx, y: b.y - sy * r }, { x: mx + r, y: b.y },
          b
        ];
      }
      var cum = [0], len = 0;
      for (var i = 1; i < pts.length; i++) {
        len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        cum.push(len);
      }
      return { a: pair[0], b: pair[1], pts: pts, len: len, cum: cum };
    });
  }

  function edgeBetween(a, b) {
    for (var i = 0; i < edges.length; i++) if (edges[i].a === a && edges[i].b === b) return edges[i];
    return null;
  }

  function pointAt(edge, d) {
    d = Math.max(0, Math.min(edge.len, d));
    for (var i = 1; i < edge.cum.length; i++) {
      if (d <= edge.cum[i]) {
        var seg = edge.cum[i] - edge.cum[i - 1] || 1;
        var t = (d - edge.cum[i - 1]) / seg;
        var p0 = edge.pts[i - 1], p1 = edge.pts[i];
        return { x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t };
      }
    }
    return edge.pts[edge.pts.length - 1];
  }

  function resize() {
    var rect = canvas.getBoundingClientRect();
    W = Math.max(200, rect.width); H = Math.max(200, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    nodeSize = W < 460 ? 42 : 54;
    buildEdges();
    // リサイズで進行中の信号は一旦そろえ直す（座標が変わるため）
    packets.forEach(function (p) { p.edge = edgeBetween(p.from, p.to); });
    draw();
  }

  /* ---------- タスクの流れ ---------- */
  function later(ms, fn) { timers.push({ at: now + ms, fn: fn }); }

  function launch(from, to, task, speedMul) {
    var e = edgeBetween(from, to);
    if (!e) return;
    packets.push({ from: from, to: to, edge: e, d: 0, task: task, speed: (150 + Math.random() * 40) * (speedMul || 1) * (W < 460 ? 0.8 : 1) });
  }

  function spawnTask() {
    if (Object.keys(tasks).length >= 7) return;
    var id = ++taskSeq;
    tasks[id] = { arrived: 0 };
    activeGlow.issue = 1;
    ripples.push({ key: 'issue', t: now });
    launch('issue', 'planner', id);
  }

  function onArrive(p) {
    var id = p.task;
    activeGlow[p.to] = 1;
    if (p.to === 'planner') {
      ripples.push({ key: 'planner', t: now });
      ['coder', 'tester', 'reviewer'].forEach(function (k, i) {
        later(260 + i * 90, function () { launch('planner', k, id); });
      });
    } else if (p.to === 'release') {
      var t = tasks[id];
      if (!t) return;
      t.arrived++;
      if (t.arrived >= 3) {
        delete tasks[id];
        shipped++;
        if (shippedEl) shippedEl.textContent = String(shipped);
        ripples.push({ key: 'release', t: now, big: true });
        activeGlow.release = 1.6;
      }
    } else {
      // coder / tester / reviewer: 作業して release へ
      later(380 + Math.random() * 520, function () { launch(p.to, 'release', id, 1.05); });
    }
  }

  /* ---------- 描画 ---------- */
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function distToSeg(px, py, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var l2 = dx * dx + dy * dy || 1;
    var t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  function strokeEdge(e, color, width, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(e.pts[0].x, e.pts[0].y);
    for (var i = 1; i < e.pts.length; i++) ctx.lineTo(e.pts[i].x, e.pts[i].y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // 基板のドット
    ctx.fillStyle = colors.dot;
    var step = 22;
    for (var gx = step / 2; gx < W; gx += step) for (var gy = step / 2; gy < H; gy += step) ctx.fillRect(gx, gy, 1.4, 1.4);

    // 配線（ポインタの近くは明るくなる）
    edges.forEach(function (e) {
      var near = 0;
      if (pointer.in) {
        for (var i = 1; i < e.pts.length; i++) near = Math.max(near, 1 - Math.min(1, distToSeg(pointer.x, pointer.y, e.pts[i - 1], e.pts[i]) / 70));
      }
      strokeEdge(e, colors.line, 2.2, 1);
      if (near > 0.02) strokeEdge(e, colors.accent, 2.2, near * 0.85);
    });

    // 信号の尾
    packets.forEach(function (p) {
      var tail = 54, n = 10;
      for (var i = n; i >= 1; i--) {
        var d = p.d - (tail * i) / n;
        if (d < 0) continue;
        var q = pointAt(p.edge, d);
        ctx.globalAlpha = (1 - i / n) * 0.55;
        ctx.fillStyle = colors.accent;
        ctx.beginPath(); ctx.arc(q.x, q.y, 3.4 * (1 - i / (n + 2)), 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });

    // リップル
    ripples = ripples.filter(function (r) { return now - r.t < 900; });
    ripples.forEach(function (r) {
      var k = (now - r.t) / 900, c = pos(r.key);
      ctx.globalAlpha = (1 - k) * 0.7;
      ctx.strokeStyle = colors.accent; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y, nodeSize * 0.5 + k * (r.big ? 70 : 40), 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
    });

    // ノード
    Object.keys(NODES).forEach(function (key) {
      var n = NODES[key], c = pos(key);
      var glow = activeGlow[key] || 0;
      var isHover = hovered === key;
      var s = nodeSize + (isHover ? 4 : 0) + glow * 3;
      var x = c.x - s / 2, y = c.y - s / 2;
      if (glow > 0.02 || isHover) {
        ctx.shadowColor = colors.accent; ctx.shadowBlur = 18 * Math.max(glow, isHover ? 0.8 : 0);
      }
      roundRect(x, y, s, s, 12);
      ctx.fillStyle = glow > 0.5 ? colors.accentFill : colors.surface;
      ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
      ctx.lineWidth = isHover || glow > 0.1 ? 2 : 1.5;
      ctx.strokeStyle = isHover || glow > 0.1 ? colors.accent : colors.line;
      ctx.stroke();

      ctx.fillStyle = glow > 0.5 ? colors.onAccent : colors.text;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '700 ' + (n.glyph.length > 2 ? 13 : 17) + 'px ' + colors.mono;
      ctx.fillText(n.glyph, c.x, c.y + 1);

      ctx.fillStyle = isHover ? colors.text : colors.muted;
      ctx.font = '700 ' + (W < 460 ? 11 : 12) + 'px ' + colors.sans;
      ctx.fillText(n.label, c.x, c.y + s / 2 + 14);
    });

    // 信号の頭
    packets.forEach(function (p) {
      var q = pointAt(p.edge, p.d);
      ctx.shadowColor = colors.accent; ctx.shadowBlur = 14;
      ctx.fillStyle = colors.accentFill;
      ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    });
  }

  function frame(t) {
    rafId = 0;
    if (!running || !visible) return;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
    last = t; now = t;

    // 自動でタスクを流す
    if (!reduceMotion && t - lastSpawn > 2600) { lastSpawn = t; spawnTask(); }

    timers = timers.filter(function (tm) {
      if (t >= tm.at) { tm.fn(); return false; }
      return true;
    });
    for (var i = packets.length - 1; i >= 0; i--) {
      var p = packets[i];
      p.d += p.speed * dt;
      if (p.d >= p.edge.len) { packets.splice(i, 1); onArrive(p); }
    }
    Object.keys(activeGlow).forEach(function (k) { activeGlow[k] = Math.max(0, activeGlow[k] - dt * 1.4); });

    draw();
    rafId = requestAnimationFrame(frame);
  }

  function kick() {
    if (!rafId && running && visible && !reduceMotion) { last = 0; rafId = requestAnimationFrame(frame); }
  }

  /* ---------- 入力 ---------- */
  function hit(x, y) {
    var found = null;
    Object.keys(NODES).forEach(function (k) {
      var c = pos(k);
      if (Math.abs(x - c.x) <= nodeSize / 2 + 8 && Math.abs(y - c.y) <= nodeSize / 2 + 12) found = k;
    });
    return found;
  }
  function setHover(k) {
    if (k === hovered) return;
    hovered = k;
    if (caption) caption.innerHTML = k ? '<b>' + NODES[k].label + '</b> — ' + NODES[k].desc : DEFAULT_CAPTION;
    if (reduceMotion) draw();
  }
  function local(ev) {
    var r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  canvas.addEventListener('pointermove', function (ev) {
    var p = local(ev); pointer.x = p.x; pointer.y = p.y; pointer.in = true;
    setHover(hit(p.x, p.y));
    if (reduceMotion) draw();
  });
  canvas.addEventListener('pointerleave', function () { pointer.in = false; setHover(null); if (reduceMotion) draw(); });
  canvas.addEventListener('pointerdown', function (ev) {
    var p = local(ev);
    setHover(hit(p.x, p.y));
    spawnTask(); lastSpawn = now;
    if (reduceMotion) { // 動きを抑える設定では、完了済みの状態を一瞬で見せる
      shipped++; if (shippedEl) shippedEl.textContent = String(shipped);
      Object.keys(NODES).forEach(function (k) { activeGlow[k] = 1; }); draw();
      setTimeout(function () { activeGlow = {}; draw(); }, 600);
    }
    kick();
  });

  /* ---------- ライフサイクル ---------- */
  readColors();
  resize();
  if (!reduceMotion) { setTimeout(function () { spawnTask(); lastSpawn = now; }, 500); }
  else { shipped = 0; }

  if ('ResizeObserver' in window) new ResizeObserver(function () { resize(); }).observe(canvas);
  else window.addEventListener('resize', resize);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) kick();
    }, { threshold: 0.05 }).observe(canvas);
  }
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) kick();
  });
  // テーマ切替で色を取り直す
  new MutationObserver(function () { readColors(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  kick();
})();
