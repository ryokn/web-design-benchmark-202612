/* =========================================================
   Kairo — Landing Page scripts
   外部ライブラリなし。送信はダミーで外部通信は行わない。
   ========================================================= */
(function () {
  'use strict';

  var STORAGE_PREFIX = 'opus-5-5';
  var THEME_KEY = STORAGE_PREFIX + '-theme';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduceMotion = function () { return reduceMotionMQ.matches; };
  var fmt = function (n, d) {
    return Number(n).toLocaleString('ja-JP', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  };
  var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
  var clock = function () {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  };

  /* ---------------------------------------------------------
     Theme
     --------------------------------------------------------- */
  var themeListeners = [];
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function syncThemeButton() {
    var btn = $('[data-theme-toggle]');
    if (!btn) return;
    var next = currentTheme() === 'dark' ? 'ライト' : 'ダーク';
    btn.setAttribute('aria-label', next + 'テーマに切り替え');
    btn.setAttribute('title', next + 'テーマに切り替え');
  }
  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* 保存できない環境では無視 */ }
    syncThemeButton();
    themeListeners.forEach(function (fn) { fn(theme); });
  }
  function initTheme() {
    syncThemeButton();
    var btn = $('[data-theme-toggle]');
    if (btn) {
      btn.addEventListener('click', function () {
        setTheme(currentTheme() === 'dark' ? 'light' : 'dark');
      });
    }
    // 保存値がないときだけ OS の設定変更に追従する
    var mq = window.matchMedia('(prefers-color-scheme: light)');
    var onChange = function (e) {
      var saved = null;
      try { saved = localStorage.getItem(THEME_KEY); } catch (err) { /* noop */ }
      if (!saved) {
        document.documentElement.setAttribute('data-theme', e.matches ? 'light' : 'dark');
        syncThemeButton();
        themeListeners.forEach(function (fn) { fn(currentTheme()); });
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
  }

  /* ---------------------------------------------------------
     Navigation: scroll state, progress, current section, mobile menu
     --------------------------------------------------------- */
  function initNav() {
    var nav = $('.nav');
    var bar = $('.scroll-progress span');
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY || window.pageYOffset;
        nav.classList.toggle('is-scrolled', y > 8);
        var max = document.documentElement.scrollHeight - window.innerHeight;
        if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // 現在のセクションをハイライト
    var links = $$('.nav__links a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var id = entry.target.id;
          links.forEach(function (a) {
            var on = a.getAttribute('href') === '#' + id;
            a.classList.toggle('is-current', on);
            if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
          });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      ['features', 'cases', 'pricing', 'faq', 'waitlist'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) io.observe(el);
      });
    }

    // モバイルメニュー
    var toggle = $('.menu-toggle');
    var menu = $('#mobile-menu');
    var closeTimer = null;
    function openMenu() {
      clearTimeout(closeTimer);
      menu.hidden = false;
      // reflow してからトランジション開始
      void menu.offsetWidth;
      menu.classList.add('is-visible');
      nav.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'メニューを閉じる');
      document.body.classList.add('menu-open');
      var first = $('a', menu);
      if (first) first.focus({ preventScroll: true });
    }
    function closeMenu(returnFocus) {
      if (toggle.getAttribute('aria-expanded') !== 'true') return;
      menu.classList.remove('is-visible');
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'メニューを開く');
      document.body.classList.remove('menu-open');
      closeTimer = setTimeout(function () { menu.hidden = true; }, reduceMotion() ? 0 : 320);
      if (returnFocus) toggle.focus();
    }
    toggle.addEventListener('click', function () {
      if (toggle.getAttribute('aria-expanded') === 'true') closeMenu(false); else openMenu();
    });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { closeMenu(false); }); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu(true);
      // メニュー内でフォーカスを循環させる
      if (e.key === 'Tab' && toggle.getAttribute('aria-expanded') === 'true') {
        var items = [toggle].concat($$('a', menu));
        var idx = items.indexOf(document.activeElement);
        if (e.shiftKey && idx <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && idx === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) closeMenu(false);
    });
  }

  /* ---------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------- */
  function initReveal() {
    var items = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion()) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     Visibility helper (pause work while offscreen)
     --------------------------------------------------------- */
  function watchVisibility(el, cb) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { cb(entry.isIntersecting); });
    }, { threshold: 0.01 });
    io.observe(el);
  }

  /* ---------------------------------------------------------
     Hero canvas: agent circuit
     --------------------------------------------------------- */
  function initHeroCanvas() {
    var canvas = $('#hero-canvas');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var wrap = canvas.parentElement;
    var log = $('.agent-log', wrap);
    var W = 0, H = 0, dpr = 1;
    var colors = {};
    var staticLayer = document.createElement('canvas');
    var sctx = staticLayer.getContext('2d');
    var FONT = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic UI", Meiryo, system-ui, sans-serif';
    var MONO = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

    var NODES = [
      { id: 'core', label: 'KAIRO', x: 0.5, y: 0.44, core: true },
      { id: 'req', label: '要件', sub: 'spec', x: 0.12, y: 0.42 },
      { id: 'design', label: '設計', sub: 'design', x: 0.25, y: 0.12 },
      { id: 'impl', label: '実装', sub: 'code', x: 0.68, y: 0.1 },
      { id: 'test', label: 'テスト', sub: 'test', x: 0.9, y: 0.36 },
      { id: 'review', label: 'レビュー', sub: 'review', x: 0.86, y: 0.63 },
      { id: 'deploy', label: 'デプロイ', sub: 'ship', x: 0.76, y: 0.88 }
    ];
    NODES.forEach(function (n) { n.px = 0; n.py = 0; n.ox = 0; n.oy = 0; n.flash = 0; n.hover = 0; });
    var EDGES = [
      ['core', 'req'], ['core', 'design'], ['core', 'impl'], ['core', 'test'], ['core', 'review'], ['core', 'deploy'],
      ['req', 'design'], ['design', 'impl'], ['impl', 'test'], ['test', 'review'], ['review', 'deploy']
    ].map(function (e) {
      return { a: NODES.filter(function (n) { return n.id === e[0]; })[0], b: NODES.filter(function (n) { return n.id === e[1]; })[0], pts: [], lens: [], total: 0, ring: e[0] !== 'core' };
    });
    var pulses = [];
    var waves = [];
    var pointer = { x: -999, y: -999, active: false };
    var running = false, visible = true, rafId = 0, last = 0, spawnAcc = 0, time = 0;

    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      ['--bg', '--surface', '--surface-2', '--text', '--text-2', '--muted', '--line', '--line-strong', '--accent', '--accent-2', '--accent-3', '--warn', '--grid-dot']
        .forEach(function (k) { colors[k.slice(2)] = cs.getPropertyValue(k).trim(); });
    }
    function rgba(hex, a) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      if (isNaN(n)) return hex;
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
    }

    // 決定的な乱数（リサイズしても装飾配線が同じ形になる）
    function seeded(seed) {
      return function () {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      };
    }

    function layout() {
      var rect = wrap.getBoundingClientRect();
      W = Math.max(1, Math.round(rect.width));
      H = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr; canvas.height = H * dpr;
      staticLayer.width = W * dpr; staticLayer.height = H * dpr;

      // ログパネルが横幅の大半を覆う狭い画面では、ノードを上側の領域に収める
      var top = 0.1, bottom = 0.9;
      if (log) {
        var lr = log.getBoundingClientRect();
        if (lr.width / W > 0.7) { top = 0.16; bottom = Math.max(0.5, (lr.top - rect.top) / H - 0.09); }
      }
      NODES.forEach(function (n) {
        var ny = top + (n.y - 0.1) * (bottom - top) / 0.8;
        n.px = n.x * W;
        n.py = ny * H;
      });
      renderStatic();
    }

    function route(e) {
      var ax = e.a.px + e.a.ox, ay = e.a.py + e.a.oy, bx = e.b.px + e.b.ox, by = e.b.py + e.b.oy;
      var pts;
      if (Math.abs(bx - ax) > Math.abs(by - ay)) {
        var mx = (ax + bx) / 2;
        pts = [[ax, ay], [mx, ay], [mx, by], [bx, by]];
      } else {
        var my = (ay + by) / 2;
        pts = [[ax, ay], [ax, my], [bx, my], [bx, by]];
      }
      e.pts = pts;
      e.lens = [0];
      var total = 0;
      for (var i = 1; i < pts.length; i++) {
        total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        e.lens.push(total);
      }
      e.total = total;
    }
    function pointAt(e, d) {
      d = Math.max(0, Math.min(e.total, d));
      for (var i = 1; i < e.pts.length; i++) {
        if (d <= e.lens[i]) {
          var seg = e.lens[i] - e.lens[i - 1] || 1;
          var t = (d - e.lens[i - 1]) / seg;
          return [e.pts[i - 1][0] + (e.pts[i][0] - e.pts[i - 1][0]) * t, e.pts[i - 1][1] + (e.pts[i][1] - e.pts[i - 1][1]) * t];
        }
      }
      return e.pts[e.pts.length - 1];
    }
    function strokeRounded(c, pts, r) {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length - 1; i++) {
        var p = pts[i], n = pts[i + 1], q = pts[i - 1];
        var rr = Math.min(r, Math.hypot(p[0] - q[0], p[1] - q[1]) / 2, Math.hypot(n[0] - p[0], n[1] - p[1]) / 2);
        c.arcTo(p[0], p[1], n[0], n[1], rr);
      }
      c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
      c.stroke();
    }

    function renderStatic() {
      var c = sctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      // ドットグリッド
      c.fillStyle = colors['grid-dot'];
      var g = 22;
      for (var x = g / 2; x < W; x += g) {
        for (var y = g / 2; y < H; y += g) c.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
      }
      // 装飾の配線（PCB 風）
      var rnd = seeded(7);
      c.strokeStyle = colors.line;
      c.lineWidth = 1;
      c.lineJoin = 'round';
      var dirs = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (var t = 0; t < 16; t++) {
        var px = Math.round(rnd() * (W / g)) * g + g / 2;
        var py = Math.round(rnd() * (H / g)) * g + g / 2;
        var d = dirs[Math.floor(rnd() * 4)];
        c.beginPath();
        c.moveTo(px, py);
        var segs = 2 + Math.floor(rnd() * 3);
        for (var s = 0; s < segs; s++) {
          var len = (2 + Math.floor(rnd() * 4)) * g;
          px += d[0] * len; py += d[1] * len;
          c.lineTo(px, py);
          // 45 度か 90 度で曲がる
          var turn = dirs[Math.floor(rnd() * 8)];
          if (turn[0] !== -d[0] || turn[1] !== -d[1]) d = turn;
        }
        c.stroke();
        c.beginPath();
        c.arc(px, py, 2.5, 0, Math.PI * 2);
        c.stroke();
      }
    }

    function spawnPulse(edge, reverse, color, speed) {
      var palette = [colors.accent, colors['accent-2'], colors['accent-3']];
      pulses.push({
        e: edge,
        d: 0,
        rev: !!reverse,
        color: color || palette[Math.floor(Math.random() * palette.length)],
        speed: speed || (0.16 + Math.random() * 0.12)
      });
    }
    function burst(x, y) {
      waves.push({ x: x, y: y, r: 0, life: 1 });
      EDGES.forEach(function (e) { if (!e.ring) spawnPulse(e, false, colors.accent, 0.32); });
      var core = NODES[0];
      core.flash = 1;
      // 近くのノードからも隣接ノードへ信号を送る
      var near = nearestNode(x, y, 90);
      if (near && !near.core) {
        near.flash = 1;
        EDGES.forEach(function (e) {
          if (e.a === near) spawnPulse(e, false, colors['accent-2'], 0.3);
          else if (e.b === near) spawnPulse(e, true, colors['accent-2'], 0.3);
        });
      }
    }
    function nearestNode(x, y, max) {
      var best = null, bd = max;
      NODES.forEach(function (n) {
        var d = Math.hypot(n.px + n.ox - x, n.py + n.oy - y);
        if (d < bd) { bd = d; best = n; }
      });
      return best;
    }

    function draw() {
      var c = ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      c.drawImage(staticLayer, 0, 0, W, H);

      // ポインターとの距離でノードを引き寄せる
      NODES.forEach(function (n) {
        var dx = pointer.x - n.px, dy = pointer.y - n.py;
        var dist = Math.hypot(dx, dy);
        var target = pointer.active && dist < 130 ? 1 - dist / 130 : 0;
        n.hover += (target - n.hover) * 0.15;
        var pull = n.core ? 0.04 : 0.1;
        n.ox += ((pointer.active && dist < 160 ? dx * pull : 0) - n.ox) * 0.12;
        n.oy += ((pointer.active && dist < 160 ? dy * pull : 0) - n.oy) * 0.12;
      });
      EDGES.forEach(route);

      // 配線
      c.lineWidth = 1.4;
      c.lineCap = 'round';
      EDGES.forEach(function (e) {
        var heat = Math.max(e.a.hover, e.b.hover, e.a.flash * 0.6, e.b.flash * 0.6);
        c.strokeStyle = heat > 0.05 ? rgba(colors.accent, 0.2 + heat * 0.5) : colors['line-strong'];
        c.setLineDash(e.ring ? [3, 5] : []);
        strokeRounded(c, e.pts, 14);
      });
      c.setLineDash([]);

      // 信号
      pulses.forEach(function (p) {
        var head = p.rev ? p.e.total - p.d : p.d;
        var trail = 46;
        for (var i = 0; i < 8; i++) {
          var d0 = p.rev ? head + (i * trail) / 8 : head - (i * trail) / 8;
          var d1 = p.rev ? head + ((i + 1) * trail) / 8 : head - ((i + 1) * trail) / 8;
          if ((!p.rev && d0 < 0) || (p.rev && d0 > p.e.total)) break;
          var a = pointAt(p.e, d0), b = pointAt(p.e, d1);
          c.strokeStyle = rgba(p.color, 1 - i / 8);
          c.lineWidth = 2.6 - i * 0.22;
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        }
        var hp = pointAt(p.e, head);
        var grd = c.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 12);
        grd.addColorStop(0, rgba(p.color, 0.9));
        grd.addColorStop(1, rgba(p.color, 0));
        c.fillStyle = grd;
        c.beginPath(); c.arc(hp[0], hp[1], 12, 0, Math.PI * 2); c.fill();
      });

      // 波紋
      waves.forEach(function (w) {
        c.strokeStyle = rgba(colors.accent, w.life * 0.6);
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(w.x, w.y, w.r, 0, Math.PI * 2); c.stroke();
      });

      // ポインターのプローブ線
      if (pointer.active) {
        var nn = nearestNode(pointer.x, pointer.y, 160);
        if (nn) {
          c.setLineDash([2, 4]);
          c.strokeStyle = rgba(colors.accent, 0.5);
          c.lineWidth = 1;
          c.beginPath(); c.moveTo(pointer.x, pointer.y); c.lineTo(nn.px + nn.ox, nn.py + nn.oy); c.stroke();
          c.setLineDash([]);
        }
        c.strokeStyle = rgba(colors.accent, 0.35);
        c.beginPath(); c.arc(pointer.x, pointer.y, 14, 0, Math.PI * 2); c.stroke();
      }

      // ノード
      NODES.forEach(function (n) {
        var x = n.px + n.ox, y = n.py + n.oy;
        var act = Math.max(n.hover, n.flash);
        if (n.core) {
          var R = Math.min(W, H) * 0.075 + 4;
          // 回転する軌道
          c.save();
          c.translate(x, y);
          c.rotate(time * 0.00025);
          c.setLineDash([2, 7]);
          c.strokeStyle = colors['line-strong'];
          c.lineWidth = 1.2;
          c.beginPath(); c.arc(0, 0, R * 1.9, 0, Math.PI * 2); c.stroke();
          c.setLineDash([]);
          c.fillStyle = colors['accent-2'];
          c.beginPath(); c.arc(R * 1.9, 0, 3, 0, Math.PI * 2); c.fill();
          c.rotate(-time * 0.0006);
          c.strokeStyle = rgba(colors.accent, 0.35);
          c.beginPath(); c.arc(0, 0, R * 1.42, -0.4, Math.PI * 0.9); c.stroke();
          c.beginPath(); c.arc(0, 0, R * 1.42, Math.PI * 1.1, Math.PI * 1.7); c.stroke();
          c.restore();
          // 本体
          var glow = c.createRadialGradient(x, y, R * 0.4, x, y, R * (2.4 + act));
          glow.addColorStop(0, rgba(colors.accent, 0.35 + act * 0.25));
          glow.addColorStop(1, rgba(colors.accent, 0));
          c.fillStyle = glow;
          c.beginPath(); c.arc(x, y, R * (2.4 + act), 0, Math.PI * 2); c.fill();
          c.fillStyle = colors.accent;
          c.beginPath(); c.arc(x, y, R * (1 + act * 0.08), 0, Math.PI * 2); c.fill();
          // K マーク
          c.strokeStyle = colors.bg;
          c.lineWidth = Math.max(2, R * 0.13);
          c.lineCap = 'round'; c.lineJoin = 'round';
          var k = R * 0.42;
          c.beginPath();
          c.moveTo(x - k * 0.6, y - k); c.lineTo(x - k * 0.6, y + k);
          c.moveTo(x - k * 0.6, y); c.lineTo(x - k * 0.05, y); c.lineTo(x + k * 0.75, y - k);
          c.moveTo(x - k * 0.05, y); c.lineTo(x + k * 0.75, y + k);
          c.stroke();
          return;
        }
        var r = 6 + act * 2;
        if (act > 0.02) {
          var gl = c.createRadialGradient(x, y, 0, x, y, 28);
          gl.addColorStop(0, rgba(colors.accent, 0.35 * act));
          gl.addColorStop(1, rgba(colors.accent, 0));
          c.fillStyle = gl;
          c.beginPath(); c.arc(x, y, 28, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = colors.surface;
        c.strokeStyle = act > 0.05 ? colors.accent : colors['line-strong'];
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(x, y, r + 4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = act > 0.05 ? colors.accent : colors.text;
        c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();

        // ラベル（チップ）
        c.font = '700 12px ' + FONT;
        var lw = c.measureText(n.label).width;
        c.font = '400 10px ' + MONO;
        var sw = c.measureText(n.sub).width;
        var cw = lw + sw + 26, ch = 24;
        var cx = Math.max(6, Math.min(W - cw - 6, x - cw / 2));
        var cy = y + 18;
        if (cy + ch > H - 6) cy = y - 18 - ch;
        c.fillStyle = rgba(colors.bg, 0.82);
        c.strokeStyle = act > 0.05 ? rgba(colors.accent, 0.6) : colors.line;
        c.lineWidth = 1;
        c.beginPath();
        if (c.roundRect) c.roundRect(cx, cy, cw, ch, 8); else c.rect(cx, cy, cw, ch);
        c.fill(); c.stroke();
        c.textBaseline = 'middle';
        c.fillStyle = colors.text;
        c.font = '700 12px ' + FONT;
        c.fillText(n.label, cx + 10, cy + ch / 2 + 0.5);
        c.fillStyle = colors.muted;
        c.font = '400 10px ' + MONO;
        c.fillText(n.sub, cx + 16 + lw, cy + ch / 2 + 0.5);
      });
    }

    function step(now) {
      if (!running) return;
      var dt = Math.min(48, now - (last || now));
      last = now;
      time += dt;

      spawnAcc += dt;
      if (spawnAcc > 420) {
        spawnAcc = 0;
        var e = EDGES[Math.floor(Math.random() * EDGES.length)];
        spawnPulse(e, Math.random() < 0.35);
      }
      for (var i = pulses.length - 1; i >= 0; i--) {
        var p = pulses[i];
        p.d += p.speed * dt;
        if (p.d >= p.e.total + 46) {
          var target = p.rev ? p.e.a : p.e.b;
          target.flash = 1;
          pulses.splice(i, 1);
        }
      }
      for (var j = waves.length - 1; j >= 0; j--) {
        waves[j].r += dt * 0.25;
        waves[j].life -= dt / 900;
        if (waves[j].life <= 0) waves.splice(j, 1);
      }
      NODES.forEach(function (n) { n.flash *= Math.pow(0.996, dt); });

      draw();
      rafId = requestAnimationFrame(step);
    }
    function start() {
      if (running || reduceMotion() || !visible || document.hidden) return;
      running = true;
      last = 0;
      rafId = requestAnimationFrame(step);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(rafId);
    }
    function redrawIfStatic() { if (!running) draw(); }

    function localPoint(e) {
      var r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    canvas.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var p = localPoint(e);
      pointer.x = p.x; pointer.y = p.y; pointer.active = true;
      if (!running) {
        // 動きを減らす設定では、ホバー状態をすぐに反映して 1 フレームだけ描画
        NODES.forEach(function (n) {
          var d = Math.hypot(p.x - n.px, p.y - n.py);
          n.hover = d < 130 ? 1 - d / 130 : 0;
        });
        redrawIfStatic();
      }
    });
    canvas.addEventListener('pointerleave', function () {
      pointer.active = false;
      if (!running) { NODES.forEach(function (n) { n.hover = 0; }); redrawIfStatic(); }
    });
    canvas.addEventListener('click', function (e) {
      var p = localPoint(e);
      if (running) burst(p.x, p.y);
      else {
        var n = nearestNode(p.x, p.y, 90) || NODES[0];
        NODES.forEach(function (m) { m.flash = 0; });
        n.flash = 1;
        draw();
      }
    });

    readColors();
    layout();
    draw();
    themeListeners.push(function () { readColors(); renderStatic(); redrawIfStatic(); });
    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { layout(); redrawIfStatic(); }, 80);
    });
    watchVisibility(wrap, function (v) { visible = v; if (v) start(); else stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    if (reduceMotionMQ.addEventListener) {
      reduceMotionMQ.addEventListener('change', function () { if (reduceMotion()) { stop(); draw(); } else start(); });
    }
    start();
  }

  /* ---------------------------------------------------------
     Hero agent log
     --------------------------------------------------------- */
  function initAgentLog() {
    var list = $('#agent-log');
    if (!list) return;
    var lines = [
      ['run', '›', 'issue #482 を解析中…'],
      ['ok', '✓', '受け入れ条件を 5 件抽出'],
      ['run', '›', 'design: 決済フローの案を 3 件生成'],
      ['ok', '✓', '案 B を採用（Aoi が承認）'],
      ['run', '›', 'code: 12 ファイルを変更中'],
      ['ok', '✓', 'unit test 148 件 すべて成功'],
      ['wait', '◆', 'review: 金額計算に 1 件の指摘'],
      ['ok', '✓', '修正を適用し再テスト完了'],
      ['run', '›', 'preview 環境へデプロイ中…'],
      ['ok', '✓', 'deploy 完了 · 42s']
    ];
    var i = 0, timer = null;
    function push() {
      var l = lines[i % lines.length];
      var li = document.createElement('li');
      li.innerHTML = '<span class="t">' + clock() + '</span> <span class="' + l[0] + '">' + l[1] + '</span> ';
      li.appendChild(document.createTextNode(l[2]));
      list.appendChild(li);
      while (list.children.length > 5) list.removeChild(list.firstChild);
      i++;
    }
    for (var k = 0; k < 4; k++) push();
    if (reduceMotion()) return;
    watchVisibility(list, function (v) {
      clearInterval(timer);
      if (v) timer = setInterval(push, 1600);
    });
  }

  /* ---------------------------------------------------------
     Logo marquee (seamless loop)
     --------------------------------------------------------- */
  function initMarquee() {
    var track = $('.marquee__track');
    if (!track) return;
    $$('.logo', track).forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('data-clone', '');
      clone.removeAttribute('aria-label');
      track.appendChild(clone);
    });
  }

  /* ---------------------------------------------------------
     Count-up metrics
     --------------------------------------------------------- */
  function initCounters() {
    var nums = $$('[data-count]');
    function render(el, v) {
      var d = parseInt(el.getAttribute('data-decimals') || '0', 10);
      el.textContent = (el.getAttribute('data-prefix') || '') + fmt(v, d) + (el.getAttribute('data-suffix') || '');
    }
    if (reduceMotion() || !('IntersectionObserver' in window)) return;
    nums.forEach(function (el) { render(el, 0); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        io.unobserve(entry.target);
        var el = entry.target;
        var target = parseFloat(el.getAttribute('data-count'));
        var t0 = performance.now();
        var dur = 1800;
        (function tick(now) {
          var t = Math.min(1, (now - t0) / dur);
          var eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
          render(el, target * eased);
          if (t < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.4 });
    nums.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     Feature tabs
     --------------------------------------------------------- */
  var panelHooks = {};
  function initTabs() {
    var tabs = $$('[role="tab"]');
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute('aria-controls'));
        panel.hidden = !on;
        var hook = panelHooks[panel.id];
        if (hook) hook(on);
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var idx = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') idx = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') idx = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = tabs.length - 1;
        if (idx !== null) { e.preventDefault(); select(tabs[idx], true); }
      });
    });
  }

  /* A: Workflow demo */
  function initFlowDemo() {
    var btn = $('#flow-run');
    var steps = $$('#flow-steps li');
    var bar = $('#flow-bar');
    var result = $('#flow-result');
    if (!btn) return;
    var label = $('span', btn);
    var timers = [];
    var runningFlow = false;
    function reset() {
      timers.forEach(clearTimeout); timers = [];
      steps.forEach(function (s) { s.className = ''; $('.flow__time', s).textContent = ''; });
      bar.style.transform = 'scaleX(0)';
      result.classList.remove('is-done');
    }
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    btn.addEventListener('click', function () {
      if (runningFlow) return;
      reset();
      runningFlow = true;
      btn.disabled = true;
      label.textContent = '実行中…';
      result.textContent = 'エージェントが作業中…';
      var t = 0;
      var total = 0;
      steps.forEach(function (s, i) {
        var dur = parseFloat(s.getAttribute('data-time')) * 650;
        var gate = s.getAttribute('data-gate') === 'true';
        at(t, function () {
          s.classList.add('is-running');
          if (gate) {
            s.classList.add('is-gate');
            $('.flow__time', s).textContent = '承認待ち';
            result.textContent = '承認ゲート：リードの確認を待っています…';
          }
        });
        t += dur + (gate ? 700 : 0);
        total += parseFloat(s.getAttribute('data-time'));
        at(t, function () {
          s.classList.remove('is-running', 'is-gate');
          s.classList.add('is-done');
          $('.flow__time', s).textContent = gate ? '✓ 遠藤' : s.getAttribute('data-time');
          bar.style.transform = 'scaleX(' + ((i + 1) / steps.length) + ')';
          if (gate) result.textContent = '承認されました。デプロイを続行します…';
        });
      });
      at(t + 200, function () {
        runningFlow = false;
        btn.disabled = false;
        label.textContent = 'もう一度実行';
        result.classList.add('is-done');
        result.textContent = '✓ 完了 · 実行 ' + total.toFixed(1) + 's（デモ用に短縮）· プレビュー URL を Issue に投稿しました';
      });
    });
  }

  /* B: Realtime design demo */
  function initDesignDemo() {
    var wire = $('#wire');
    if (!wire) return;
    var blocks = $$('.wire__block', wire);
    var chips = $$('.chip[data-layout]');
    var prompt = $('#design-prompt');
    var status = $('#design-status');
    var cursorAI = $('#cursor-ai');
    var cursorHuman = $('#cursor-human');
    var LAYOUTS = {
      dashboard: {
        prompt: '「売上と稼働状況が一目でわかるダッシュボード」',
        status: '6 コンポーネント · Sidebar / KPI × 3 / Chart',
        blocks: [[3, 5, 18, 90, ''], [24, 5, 73, 12, ''], [24, 21, 23, 21, ''], [49, 21, 23, 21, ''], [74, 21, 23, 21, 'accent'], [24, 46, 73, 49, 'chart']]
      },
      settings: {
        prompt: '「チーム権限と通知を管理できる設定画面」',
        status: '6 コンポーネント · Nav / FormGroup × 3 / Button',
        blocks: [[3, 5, 26, 90, ''], [32, 5, 65, 13, ''], [32, 22, 65, 17, ''], [32, 42, 65, 17, ''], [32, 62, 65, 17, ''], [70, 83, 27, 12, 'accent']]
      },
      onboarding: {
        prompt: '「3 ステップで迷わないオンボーディング」',
        status: '6 コンポーネント · Hero / Title / Step × 3 / Progress',
        blocks: [[18, 6, 64, 38, 'accent'], [26, 49, 48, 10, ''], [6, 64, 28, 26, ''], [36, 64, 28, 26, ''], [66, 64, 28, 26, ''], [40, 93, 20, 3, '']]
      }
    };
    var order = ['dashboard', 'settings', 'onboarding'];
    var current = 'dashboard';
    var timers = [];
    var autoTimer = null;
    var humanTimer = null;
    var active = false;
    var userPicked = false;

    function moveCursor(el, xPct, yPct) {
      var w = wire.clientWidth, h = wire.clientHeight;
      el.style.transform = 'translate(' + Math.round(w * xPct / 100) + 'px,' + Math.round(h * yPct / 100) + 'px)';
    }
    function apply(name, instant) {
      var L = LAYOUTS[name];
      current = name;
      timers.forEach(clearTimeout); timers = [];
      prompt.textContent = L.prompt;
      status.textContent = 'Kairo が構成を生成中…';
      chips.forEach(function (c) {
        var on = c.getAttribute('data-layout') === name;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      blocks.forEach(function (b, i) {
        var spec = L.blocks[i];
        var run = function () {
          b.style.left = spec[0] + '%';
          b.style.top = spec[1] + '%';
          b.style.width = spec[2] + '%';
          b.style.height = spec[3] + '%';
          b.classList.toggle('is-accent', spec[4] === 'accent');
          b.classList.toggle('is-chart', spec[4] === 'chart');
          b.classList.remove('is-flash');
          void b.offsetWidth;
          b.classList.add('is-flash');
          moveCursor(cursorAI, spec[0] + spec[2] * 0.7, spec[1] + spec[3] * 0.6);
        };
        if (instant) run(); else timers.push(setTimeout(run, i * 110));
      });
      timers.push(setTimeout(function () {
        status.textContent = L.status + ' · トークン適用済み';
      }, instant ? 0 : blocks.length * 110 + 500));
    }
    function wanderHuman() {
      moveCursor(cursorHuman, 15 + Math.random() * 70, 15 + Math.random() * 70);
    }
    function setActive(on) {
      active = on;
      clearInterval(autoTimer); clearInterval(humanTimer);
      if (!on || reduceMotion()) return;
      humanTimer = setInterval(wanderHuman, 1700);
      autoTimer = setInterval(function () {
        if (userPicked) return;
        apply(order[(order.indexOf(current) + 1) % order.length]);
      }, 5200);
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        userPicked = true;
        apply(c.getAttribute('data-layout'));
      });
    });
    apply('dashboard', true);
    moveCursor(cursorHuman, 60, 70);
    panelHooks['panel-design'] = function (on) {
      if (on) { apply(current, true); wanderHuman(); }
      setActive(on);
    };
    window.addEventListener('resize', function () { if (!wire.closest('[hidden]')) apply(current, true); });
  }

  /* C: Code review demo */
  function initReviewDemo() {
    var run = $('#review-run');
    if (!run) return;
    var label = $('span', run);
    var line = $('#review-line');
    var fix = $('#review-fix');
    var last = $('#review-last');
    var comment = $('#review-comment');
    var apply = $('#review-apply');
    var status = $('#review-status');
    var tag = $('.tag', comment);
    var state = 'idle';
    function reset() {
      state = 'idle';
      line.classList.remove('is-flagged', 'is-removed');
      fix.hidden = true;
      last.textContent = '44';
      comment.hidden = true;
      apply.disabled = false;
      apply.textContent = '修正を適用';
      tag.className = 'tag tag--warn';
      tag.textContent = '金額の誤差';
      label.textContent = 'レビューを依頼';
      status.textContent = '差分 1 ファイル · レビュー待ち';
    }
    run.addEventListener('click', function () {
      if (state === 'busy') return;
      if (state !== 'idle') { reset(); return; }
      state = 'busy';
      run.disabled = true;
      label.textContent = '解析中…';
      status.textContent = '呼び出し元 14 か所と障害履歴を確認中…';
      setTimeout(function () {
        state = 'reviewed';
        run.disabled = false;
        label.textContent = 'リセット';
        line.classList.add('is-flagged');
        comment.hidden = false;
        status.textContent = '指摘 1 件 · 重要度: 高 · 根拠 3 件';
      }, reduceMotion() ? 0 : 1100);
    });
    apply.addEventListener('click', function () {
      line.classList.remove('is-flagged');
      line.classList.add('is-removed');
      fix.hidden = false;
      last.textContent = '46';
      apply.disabled = true;
      apply.textContent = '適用済み';
      tag.className = 'tag tag--ok';
      tag.textContent = '解決済み';
      status.textContent = '✓ 修正を適用 · 関連テスト 24 件 成功';
      state = 'applied';
    });
  }

  /* D: Observability demo */
  function initObserveDemo() {
    var svg = $('#obs-chart');
    if (!svg) return;
    var line = $('#obs-line');
    var area = $('#obs-area');
    var head = $('#obs-head');
    var gridLines = $$('.chart__grid line', svg);
    var running = $('#obs-running');
    var success = $('#obs-success');
    var p95 = $('#obs-p95');
    var trace = $('#obs-trace');
    var N = 40;
    var data = [];
    var v = 80;
    for (var i = 0; i < N; i++) { v = next(v); data.push(v); }
    function next(prev) { return Math.max(25, Math.min(130, prev + (Math.random() - 0.48) * 22)); }
    var agents = ['agent.spec', 'agent.design', 'agent.code', 'agent.review', 'agent.deploy'];
    var tools = ['git.diff', 'tests.run', 'figma.read', 'search.code', 'k8s.apply', 'llm.plan'];
    var timer = null;

    function render() {
      var w = Math.max(200, Math.round(svg.clientWidth || 400));
      var h = 150;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      gridLines.forEach(function (l) { l.setAttribute('x2', w); });
      var step = w / (N - 1);
      var pts = data.map(function (d, i) { return [i * step, h - d]; });
      var dPath = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L');
      line.setAttribute('d', dPath);
      area.setAttribute('d', dPath + ' L' + w + ' ' + h + ' L0 ' + h + ' Z');
      var lp = pts[pts.length - 1];
      head.setAttribute('cx', lp[0] - 4);
      head.setAttribute('cy', lp[1]);
    }
    function tick() {
      v = next(v);
      data.push(v); data.shift();
      render();
      running.textContent = String(Math.round(v / 4));
      success.textContent = (97.6 + Math.random() * 2).toFixed(1) + '%';
      p95.textContent = (1.4 + Math.random() * 0.8).toFixed(2) + 's';
      var row = document.createElement('div');
      row.innerHTML = clock() + ' <b>' + agents[Math.floor(Math.random() * agents.length)] + '</b> ▸ tool:' +
        tools[Math.floor(Math.random() * tools.length)] + ' ' + Math.round(80 + Math.random() * 400) + 'ms';
      trace.appendChild(row);
      while (trace.children.length > 3) trace.removeChild(trace.firstChild);
    }
    panelHooks['panel-observe'] = function (on) {
      clearInterval(timer);
      if (on) {
        requestAnimationFrame(render);
        if (!reduceMotion()) timer = setInterval(tick, 900);
        else tick();
      }
    };
    window.addEventListener('resize', function () { if (!svg.closest('[hidden]')) render(); });
  }

  /* ---------------------------------------------------------
     Pricing toggle
     --------------------------------------------------------- */
  function initPricing() {
    var sw = $('#billing-switch');
    if (!sw) return;
    var lblM = $('#label-monthly');
    var lblY = $('#label-yearly');
    var save = $('#billing-save');
    var plans = $$('.plan');
    function animateNumber(el, from, to) {
      if (reduceMotion() || from === to) { el.textContent = '¥' + fmt(to); return; }
      el.classList.remove('is-tick'); void el.offsetWidth; el.classList.add('is-tick');
      var t0 = performance.now(), dur = 420;
      (function f(now) {
        var t = Math.min(1, (now - t0) / dur);
        var e = 1 - Math.pow(1 - t, 3);
        el.textContent = '¥' + fmt(Math.round((from + (to - from) * e) / 10) * 10);
        if (t < 1) requestAnimationFrame(f); else el.textContent = '¥' + fmt(to);
      })(t0);
    }
    function update(yearly) {
      sw.setAttribute('aria-checked', yearly ? 'true' : 'false');
      lblM.classList.toggle('is-active', !yearly);
      lblY.classList.toggle('is-active', yearly);
      save.classList.toggle('is-on', yearly);
      save.textContent = yearly ? '年額割引を適用中' : '年額で最大 25% お得';
      plans.forEach(function (plan) {
        var amt = $('.plan__amount', plan);
        var m = parseInt(amt.getAttribute('data-monthly'), 10);
        var y = parseInt(amt.getAttribute('data-yearly'), 10);
        var from = parseInt(amt.textContent.replace(/[^\d]/g, ''), 10) || 0;
        animateNumber(amt, from, yearly ? y : m);
        var off = $('.plan__off', plan);
        if (off) off.hidden = !yearly;
        var note = $('[data-billing-note]', plan);
        if (!note || note.getAttribute('data-free') === 'true') return;
        var suffix = plan.querySelector('.plan__name').textContent === 'Enterprise' ? ' · 20 ユーザーから' : '';
        if (yearly) {
          var disc = off ? off.getAttribute('data-discount') : Math.round((1 - y / m) * 100);
          note.innerHTML = '<s>¥' + fmt(m) + '</s> → 年 ¥' + fmt(y * 12) + ' を一括請求（' + disc + '% オフ・年 ¥' + fmt((m - y) * 12) + ' お得）' + suffix;
        } else {
          note.textContent = '月ごとの請求' + suffix;
        }
      });
    }
    sw.addEventListener('click', function () { update(sw.getAttribute('aria-checked') !== 'true'); });
    lblM.addEventListener('click', function () { update(false); });
    lblY.addEventListener('click', function () { update(true); });
    update(false);
  }

  /* ---------------------------------------------------------
     FAQ accordion
     --------------------------------------------------------- */
  function initAccordion() {
    $$('.acc__btn').forEach(function (btn, i) {
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      function set(open) {
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        panel.classList.toggle('is-open', open);
        panel.setAttribute('aria-hidden', open ? 'false' : 'true');
        // 閉じた中身にフォーカスが残らないよう、非表示時は inert にする
        if ('inert' in panel) panel.inert = !open;
      }
      set(i === 0);
      btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
    });
  }

  /* ---------------------------------------------------------
     Waitlist form
     --------------------------------------------------------- */
  function initWaitlist() {
    var form = $('#waitlist-form');
    if (!form) return;
    var success = $('#waitlist-success');
    var wrap = $('.final__form-wrap');
    var countEl = $('#waitlist-count');
    var email = $('#wl-email');
    var name = $('#wl-name');
    var size = $('#wl-size');
    var agree = $('#wl-agree');
    var count = 1283;
    var touched = {};

    var rules = {
      'wl-email': function () {
        var v = email.value.trim();
        if (!v) return 'メールアドレスを入力してください。';
        if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(v)) return 'メールアドレスの形式が正しくありません（例: you@company.co.jp）。';
        return '';
      },
      'wl-name': function () {
        var v = name.value.trim();
        if (!v) return 'お名前を入力してください。';
        if (v.length > 40) return 'お名前は 40 文字以内で入力してください。';
        return '';
      },
      'wl-size': function () { return size.value ? '' : 'チーム規模を選択してください。'; },
      'wl-agree': function () { return agree.checked ? '' : '登録にはプライバシーポリシーへの同意が必要です。'; }
    };
    function validate(id) {
      var el = document.getElementById(id);
      var msg = rules[id]();
      var err = document.getElementById(id + '-err');
      err.textContent = msg;
      el.setAttribute('aria-invalid', msg ? 'true' : 'false');
      var field = el.closest('.field');
      if (field) field.classList.toggle('is-valid', !msg && el.type !== 'checkbox');
      return !msg;
    }
    Object.keys(rules).forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('blur', function () { touched[id] = true; validate(id); });
      el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', function () {
        if (touched[id] || el.type === 'checkbox' || el.tagName === 'SELECT') { touched[id] = true; validate(id); }
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      Object.keys(rules).forEach(function (id) {
        touched[id] = true;
        if (!validate(id) && !firstInvalid) firstInvalid = document.getElementById(id);
      });
      if (firstInvalid) {
        firstInvalid.focus();
        if (!reduceMotion()) { wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake'); }
        return;
      }
      // ダミー送信（外部通信なし）
      form.classList.add('is-loading');
      $('.form__submit-text', form).textContent = '登録しています…';
      setTimeout(function () {
        form.classList.remove('is-loading');
        $('.form__submit-text', form).textContent = 'ウェイトリストに登録する';
        count += 1;
        $('#success-name').textContent = name.value.trim();
        $('#success-email').textContent = email.value.trim();
        $('#success-rank').textContent = '#' + fmt(count);
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
        animateCount(countEl, count - 1, count);
        burstConfetti($('#success-burst'));
      }, reduceMotion() ? 200 : 1100);
    });

    $('#waitlist-reset').addEventListener('click', function () {
      form.reset();
      touched = {};
      Object.keys(rules).forEach(function (id) {
        var el = document.getElementById(id);
        el.removeAttribute('aria-invalid');
        document.getElementById(id + '-err').textContent = '';
        var field = el.closest('.field');
        if (field) field.classList.remove('is-valid');
      });
      success.hidden = true;
      form.hidden = false;
      email.focus();
    });

    function animateCount(el, from, to) {
      el.textContent = fmt(to);
      if (reduceMotion()) return;
      el.animate([{ transform: 'translateY(-6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
    }

    // CTA から来たときはメール欄へフォーカスし、プランを選択しておく
    $$('[data-focus-waitlist]').forEach(function (a) {
      a.addEventListener('click', function () {
        var plan = a.getAttribute('data-plan');
        if (plan) {
          var radio = form.querySelector('input[name="plan"][value="' + plan + '"]');
          if (radio) radio.checked = true;
        }
        setTimeout(function () {
          if (!form.hidden) email.focus({ preventScroll: true });
        }, reduceMotion() ? 0 : 650);
      });
    });
  }

  /* 登録完了の演出: 回路のかけらが弾ける */
  function burstConfetti(canvas) {
    if (!canvas || reduceMotion()) return;
    var ctx = canvas.getContext('2d');
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = rect.width, H = rect.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var cs = getComputedStyle(document.documentElement);
    var palette = ['--accent', '--accent-2', '--accent-3', '--warn'].map(function (k) { return cs.getPropertyValue(k).trim(); });
    var cx = W / 2, cy = H * 0.32;
    var parts = [];
    for (var i = 0; i < 90; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 2 + Math.random() * 6;
      parts.push({
        x: cx, y: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        w: 3 + Math.random() * 7, h: 2 + Math.random() * 3,
        shape: Math.random() < 0.3 ? 'dot' : 'bar',
        c: palette[i % palette.length]
      });
    }
    var t0 = performance.now();
    (function frame(now) {
      var t = (now - t0) / 1800;
      ctx.clearRect(0, 0, W, H);
      if (t >= 1) return;
      parts.forEach(function (p) {
        p.vy += 0.16; p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = p.c;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.shape === 'dot') { ctx.beginPath(); ctx.arc(0, 0, p.h, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      requestAnimationFrame(frame);
    })(t0);
  }

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  function boot() {
    initTheme();
    initNav();
    initMarquee();
    initReveal();
    initHeroCanvas();
    initAgentLog();
    initCounters();
    initFlowDemo();
    initDesignDemo();
    initReviewDemo();
    initObserveDemo();
    initTabs();
    initPricing();
    initAccordion();
    initWaitlist();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
