/* ナビ、テーマ、配線、料金、FAQ、先行登録 */
(function () {
  'use strict';
  var root = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function all(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ── テーマ ──
  var KEY = 'opus-5-6-theme', themeBtn = $('theme'), themeTimer = 0;
  function applyTheme(t) {
    root.dataset.theme = t;
    themeBtn.setAttribute('aria-label', t === 'dark' ? 'ライトテーマに切り替える' : 'ダークテーマに切り替える');
    document.querySelector('meta[name="theme-color"]').content = t === 'dark' ? '#073d31' : '#00493a';
  }
  applyTheme(root.dataset.theme);
  themeBtn.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e) {}
    // 切り替えのあいだだけ色を遷移させる（View Transition は再生中の操作を受け付けないため使わない）
    root.classList.add('is-theming');
    clearTimeout(themeTimer);
    themeTimer = setTimeout(function () { root.classList.remove('is-theming'); }, 360);
    applyTheme(next);
  });

  // ── ナビ ──
  var nav = document.querySelector('.nav'), burger = $('burger');
  function menu(open) {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
  }
  burger.addEventListener('click', function () { menu(!nav.classList.contains('is-open')); });
  all('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { menu(false); burger.focus(); }
  });
  document.addEventListener('pointerdown', function (e) { if (!nav.contains(e.target)) menu(false); });
  matchMedia('(min-width: 821px)').addEventListener('change', function () { menu(false); });

  // ── ページを貫く配線。ランプから出て、章の境目で左右に渡り、最後のスイッチに届く ──
  var line = $('mainline'), base = line.querySelector('.ml-base'), onBoard = line.querySelector('.ml-board'), live = line.querySelector('.ml-live'), tip = line.querySelector('.ml-tip');
  var pts = [], len = [], total = 0, cur = 0, raf = 0;
  function buildLine() {
    var lamp = document.querySelector('.lamp'), k = $('kanji');
    if (!lamp || !k) return;
    var oy = document.body.getBoundingClientRect().top, vw = root.clientWidth;
    var wrap = document.querySelector('.proof .wrap').getBoundingClientRect();
    var off = vw >= 1000 ? 36 : Math.min(14, wrap.left - 9);
    var L = wrap.left - off, R = wrap.right + off;
    var a = lamp.getBoundingClientRect(), secs = all('main > section'), board = $('board').getBoundingClientRect();
    var p = [[a.left + a.width / 2, a.bottom - oy]];
    var y = board.bottom - oy + 28, x = R;
    p.push([p[0][0], y], [x, y]);
    for (var i = 2; i < secs.length; i++) {
      y = secs[i].getBoundingClientRect().top - oy - (i === secs.length - 1 ? 44 : 0);
      p.push([x, y]);
      x = x === R ? L : R;
      p.push([x, y]);
    }
    var kr = k.getBoundingClientRect(), s = kr.width / 484, ey = kr.top - oy + 100 * s;
    p.push([x, ey], [kr.left + 5 * s, ey]);
    // 角を45度に落とす
    var c = vw >= 1000 ? 36 : 14, out = [p[0]];
    for (var j = 1; j < p.length - 1; j++) {
      var A = p[j - 1], B = p[j], C = p[j + 1];
      var l1 = Math.abs(B[0] - A[0]) + Math.abs(B[1] - A[1]), l2 = Math.abs(C[0] - B[0]) + Math.abs(C[1] - B[1]);
      var q = Math.min(c, l1 / 2, l2 / 2);
      if (!l1 || !l2) { out.push(B); continue; }
      out.push([B[0] + (A[0] - B[0]) / l1 * q, B[1] + (A[1] - B[1]) / l1 * q], [B[0] + (C[0] - B[0]) / l2 * q, B[1] + (C[1] - B[1]) / l2 * q]);
    }
    out.push(p[p.length - 1]);
    pts = out; len = [0]; total = 0;
    for (var m = 1; m < pts.length; m++) { total += Math.hypot(pts[m][0] - pts[m - 1][0], pts[m][1] - pts[m - 1][1]); len.push(total); }
    var d = 'M' + pts.map(function (v) { return v[0].toFixed(1) + ' ' + v[1].toFixed(1); }).join('L');
    base.setAttribute('d', d); live.setAttribute('d', d); onBoard.setAttribute('d', d);
    // 緑の面に乗っている区間だけ、配線の地の色を変える
    var h1 = lengthAt(secs[1].getBoundingClientRect().top - oy), h2 = lengthAt(secs[secs.length - 1].getBoundingClientRect().top - oy);
    onBoard.style.strokeDasharray = [h1, h2 - h1, total - h2 + 9, 0].map(function (v) { return v.toFixed(1); }).join(' ');
    drawLine(); kick();
  }
  function goal() {
    if (!pts.length) return 0;
    if (scrollY + innerHeight >= root.scrollHeight - 60) return total;
    return lengthAt(scrollY + innerHeight * .62);
  }
  function lengthAt(y) {
    var i = 1;
    if (y <= pts[0][1]) return 0;
    while (i < pts.length && pts[i][1] <= y) i++;
    if (i >= pts.length) return total;
    var a = pts[i - 1], b = pts[i];
    return len[i - 1] + (b[1] > a[1] ? (y - a[1]) / (b[1] - a[1]) : 0) * (len[i] - len[i - 1]);
  }
  function drawLine() {
    cur = Math.min(cur, total);
    live.style.strokeDasharray = cur.toFixed(1) + ' ' + (total + 50).toFixed(1);
    live.style.opacity = cur > 1 ? 1 : 0;
    tip.style.opacity = cur > 1 && cur < total ? 1 : 0;
    var i = 1;
    while (i < len.length - 1 && len[i] < cur) i++;
    if (!pts[i]) return;
    var t = (cur - len[i - 1]) / ((len[i] - len[i - 1]) || 1);
    tip.setAttribute('cx', pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t);
    tip.setAttribute('cy', pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
  }
  function tick() {
    var g = goal(), gap = g - cur;
    cur = calm.matches || Math.abs(gap) < 1 ? g : cur + gap * .13;
    drawLine();
    raf = cur === g ? 0 : requestAnimationFrame(tick);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  addEventListener('scroll', function () { nav.classList.toggle('is-stuck', scrollY > 8); kick(); }, { passive: true });
  new ResizeObserver(buildLine).observe(document.body);
  addEventListener('load', buildLine);
  buildLine();

  // ── 数字の帯 ──
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { threshold: .4 });
  io.observe($('runs'));

  // ── 料金 ──
  var PLANS = { free: { m: 0, off: 0, max: 3 }, pro: { m: 2900, off: 20 }, ent: { m: 7800, off: 25 } };
  var seats = $('seat-range');
  function yen(n) { return '¥' + n.toLocaleString('ja-JP'); }
  function pop(n) { n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); }
  function price(animate) {
    var year = document.querySelector('[name="bill"]:checked').value === 'year', n = +seats.value;
    $('seat-n').textContent = n;
    seats.style.setProperty('--v', (n - seats.min) / (seats.max - seats.min) * 100 + '%');
    $('bill-note').textContent = year ? 'Pro は20%、Enterprise は25%割引中' : '年額にすると最大25%割引';
    all('.plan').forEach(function (card) {
      var p = PLANS[card.dataset.plan], unit = year ? p.m * (100 - p.off) / 100 : p.m;
      var b = card.querySelector('[data-price]'), off = card.querySelector('[data-off]'), sum = card.querySelector('[data-total]');
      b.textContent = unit.toLocaleString('ja-JP');
      if (animate && p.m) pop(b);
      off.innerHTML = !p.m ? 'いつまでも無料' : year ? '<mark>' + p.off + '%割引</mark><s>' + yen(p.m) + '</s>' : '月ごとに支払い';
      if (!p.m) sum.textContent = n > p.max ? n + '人では使えません（' + p.max + '人まで）' : n + '人で使えます（' + p.max + '人まで）';
      else if (year) sum.textContent = n + '人で年 ' + yen(unit * 12 * n) + '。月額より ' + yen((p.m - unit) * 12 * n) + ' お得';
      else sum.textContent = n + '人で月 ' + yen(unit * n);
    });
  }
  all('[name="bill"]').forEach(function (r) { r.addEventListener('change', function () { price(true); }); });
  seats.addEventListener('input', function () { price(false); });
  price(false);

  // ── FAQ ──
  all('.q button').forEach(function (b) {
    var panel = $(b.getAttribute('aria-controls'));
    function set(open) { b.setAttribute('aria-expanded', String(open)); panel.classList.toggle('is-open', open); }
    set(b.getAttribute('aria-expanded') === 'true');
    b.addEventListener('click', function () { set(b.getAttribute('aria-expanded') !== 'true'); });
  });

  // ── 「回路」の文字を配線として描く ──
  var STROKES = [
    'M20 100V32L32 20H168L180 32V168L168 180H32L20 168Z',
    'M65 100V73L73 65H127L135 73V127L127 135H73L65 127Z',
    'M231 48V30L239 22H284L292 30V66L284 74H239L231 66Z',
    'M262 74V178', 'M262 122H296', 'M233 108V178', 'M222 178H302',
    'M340 18L312 56', 'M328 36H372L380 44L312 112', 'M330 54L390 114',
    'M326 154V136L334 128H376L384 136V172L376 180H334L326 172Z'
  ];
  STROKES.forEach(function (d, i) {
    ['kanji-base', 'kanji-live'].forEach(function (g) {
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d); p.setAttribute('pathLength', '1'); p.style.setProperty('--i', i);
      $(g).appendChild(p);
    });
  });

  // ── 先行登録（ダミー。通信も保存もしない） ──
  var form = $('form'), email = $('email'), plan = $('plan'), join = $('waitlist'), grid = join.querySelector('.join-grid'), btn = $('submit'), tried = false, sending = false;
  var NAMES = { free: 'Free', pro: 'Pro', ent: 'Enterprise' };
  function mailError(v) {
    v = v.trim();
    if (!v) return 'メールアドレスを入力してください';
    if (/[^\x21-\x7e]/.test(v)) return '全角文字や空白が入っています。半角で入力してください';
    if (v.indexOf('@') < 0) return '「@」が入っていません';
    if (!/^[^\s@]+@[^\s@]+$/.test(v)) return '「@」の前後を確認してください';
    if (!/^[^@]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(v)) return '「@」の後ろを確認してください（例: example.com）';
    return '';
  }
  function show(input, text) {
    var e = $(input.id + '-err');
    if (e.textContent !== text) e.textContent = text;
    if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    return !text;
  }
  function checkMail() { return show(email, mailError(email.value)); }
  function checkPlan() { return show(plan, plan.value ? '' : 'プランを選んでください'); }
  email.addEventListener('input', function () { if (tried) checkMail(); });
  email.addEventListener('blur', function () { if (email.value) checkMail(); });
  plan.addEventListener('change', function () { if (tried || plan.value) checkPlan(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    tried = true;
    var a = checkMail(), b = checkPlan();
    if (!a || !b) { (a ? plan : email).focus(); return; }
    sending = true;
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'つないでいます';
    setTimeout(function () {
      $('done-msg').textContent = email.value.trim() + ' を ' + NAMES[plan.value] + ' で受け付けました。招待の順番が来たらお知らせします。（デモのため、実際には送信していません）';
      // 高さを保ち、完了したときにページが跳ねないようにする
      grid.style.minHeight = grid.offsetHeight + 'px';
      $('join-ask').hidden = true; $('join-done').hidden = false;
      join.classList.add('is-joined');
      $('done-h').focus({ preventScroll: true });
      var k = $('kanji').getBoundingClientRect();
      if (k.top < 68 || k.bottom > innerHeight) $('kanji').scrollIntoView({ block: 'center' });
    }, 650);
  });
  $('again').addEventListener('click', function () {
    form.reset(); tried = sending = false;
    show(email, ''); show(plan, '');
    btn.removeAttribute('aria-disabled'); btn.textContent = '先行登録する';
    join.classList.remove('is-joined');
    $('join-done').hidden = true; $('join-ask').hidden = false; grid.style.minHeight = '';
    email.focus();
  });
  all('[data-join]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (a.dataset.join && !sending) { plan.value = a.dataset.join; show(plan, ''); }
      setTimeout(function () { if (!$('join-ask').hidden) email.focus({ preventScroll: true }); }, calm.matches ? 0 : 700);
    });
  });
})();
