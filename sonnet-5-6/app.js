/* ナビ、テーマ、機能デモ、料金、FAQ、ウェイトリスト。外部への通信はしない。 */
(function () {
  'use strict';

  var root = document.documentElement;
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var yen = function (n) { return n.toLocaleString('ja-JP'); };

  /* ───────── テーマ ───────── */
  var THEME_KEY = 'sonnet-5-6-theme';
  var themeBtn = $('#themeToggle');
  function labelTheme() {
    themeBtn.setAttribute('aria-label', root.getAttribute('data-theme') === 'dark' ? 'ライトテーマに切り替える' : 'ダークテーマに切り替える');
  }
  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    labelTheme();
    document.dispatchEvent(new CustomEvent('themechange'));
  }
  themeBtn.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* 保存できなくても切り替えは有効 */ }
  });
  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light')) applyTheme(e.newValue);
  });
  labelTheme();

  /* ───────── モバイルメニュー ───────── */
  var burger = $('#burger');
  var menu = $('#menu');
  var main = $('#main');
  var footer = $('.footer');
  function setMenu(open) {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    main.inert = open;
    footer.inert = open;
  }
  burger.addEventListener('click', function () {
    setMenu(burger.getAttribute('aria-expanded') !== 'true');
  });
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  $('.brand').addEventListener('click', function () { setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      burger.focus();
    }
  });
  window.matchMedia('(min-width: 900px)').addEventListener('change', function (e) {
    if (e.matches) setMenu(false);
  });

  /* ───────── スクロール進捗と出現 ───────── */
  var progress = $('#progress');
  var ticking = false;
  function onScroll() {
    ticking = false;
    var max = root.scrollHeight - window.innerHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  function countUp(el) {
    var target = parseFloat(el.dataset.count);
    var decimals = parseInt(el.dataset.decimals || '0', 10);
    var prefix = el.dataset.prefix || '';
    var start = null;
    function fmt(v) {
      return prefix + v.toLocaleString('ja-JP', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    }
    function step(t) {
      if (start === null) start = t;
      var k = Math.min(1, (t - start) / 1400);
      el.textContent = fmt(target * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(step);
    }
    if (reduced.matches) el.textContent = fmt(target);
    else requestAnimationFrame(step);
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        $$('[data-count]', entry.target).forEach(countUp);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  /* ───────── 機能タブ ───────── */
  var tabs = $$('[role="tab"]');
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      selectTab(tabs[next], true);
    });
  });

  /* ───────── A: ワークフロー ───────── */
  var flowRun = $('#flowRun');
  var flowTerm = $('#flowTerm');
  function setStep(name, cls, text) {
    var li = $('#flowSteps [data-step="' + name + '"]');
    li.className = cls;
    $('small', li).textContent = text;
  }
  function term(text, cls) {
    var p = document.createElement('p');
    if (cls) p.className = cls;
    p.textContent = text;
    flowTerm.appendChild(p);
    flowTerm.scrollTop = flowTerm.scrollHeight;
  }
  flowRun.addEventListener('click', function () {
    var fail = $('#flowFail').checked;
    var seq = [
      [0, function () { setStep('plan', 'is-run', '調査中'); term('$ kairo run "Apple Pay を追加"'); }],
      [700, function () { setStep('plan', 'is-done', '変更 5 ファイル'); term('計画: 決済モジュールと画面の 5 ファイル'); setStep('code', 'is-run', '実装中'); }],
      [1000, function () { setStep('code', 'is-done', '+212 / −18'); term('実装が完了 (+212 / −18)'); setStep('test', 'is-run', '実行中'); }]
    ];
    if (fail) {
      seq.push(
        [900, function () { setStep('test', 'is-fail', '1 件失敗'); term('✗ checkout.spec: 通貨が JPY のとき金額が 100 倍になる', 'term__bad'); }],
        [800, function () { setStep('code', 'is-run', '原因を修正中'); term('原因: 最小通貨単位の変換。通貨ごとの桁数を参照するよう修正'); }],
        [1100, function () { setStep('code', 'is-done', '修正済み'); setStep('test', 'is-run', '再実行中'); }]
      );
    }
    seq.push(
      [900, function () { setStep('test', 'is-done', '184 件成功'); term('✓ 184 件のテストが成功', 'term__ok'); setStep('review', 'is-run', '確認中'); }],
      [800, function () { setStep('review', 'is-done', '指摘なし'); setStep('pr', 'is-run', '作成中'); }],
      [700, function () {
        setStep('pr', 'is-done', '#319 を作成');
        term('✓ PR #319 を作成し、レビューを依頼しました', 'term__ok');
        flowRun.disabled = false;
        flowRun.textContent = '↻ もう一度実行';
      }]
    );

    flowRun.disabled = true;
    flowRun.textContent = '実行中…';
    flowTerm.textContent = '';
    ['plan', 'code', 'test', 'review', 'pr'].forEach(function (s) { setStep(s, '', '待機中'); });
    var i = 0;
    (function next() {
      if (i >= seq.length) return;
      var item = seq[i++];
      setTimeout(function () { item[1](); next(); }, reduced.matches ? 0 : item[0]);
    })();
  });

  /* ───────── B: リアルタイム設計 ───────── */
  var NS = 'http://www.w3.org/2000/svg';
  var BASE = {
    client: { x: 200, y: 30, name: 'Web / App', sub: 'client' },
    gw: { x: 200, y: 108, name: 'API Gateway', sub: 'edge' },
    app: { x: 200, y: 196, name: 'App Service', sub: 'core', core: true },
    db: { x: 200, y: 284, name: 'PostgreSQL', sub: 'primary' }
  };
  var REQS = {
    auth: {
      nodes: { idp: { x: 58, y: 108, name: '認証', sub: 'auth service' }, sess: { x: 58, y: 30, name: 'Sessions', sub: 'kv store' } },
      edges: [['gw', 'idp'], ['idp', 'sess']],
      adr: 'セッションは短命トークンと更新トークンに分ける', files: 6
    },
    pay: {
      nodes: { pay: { x: 342, y: 196, name: '決済', sub: 'payment' }, psp: { x: 342, y: 284, name: '決済代行', sub: 'external' } },
      edges: [['app', 'pay'], ['pay', 'psp']],
      adr: '二重課金を防ぐため、冪等キーを必須にする', files: 9
    },
    notify: {
      nodes: { queue: { x: 342, y: 108, name: 'Queue', sub: 'async' }, mail: { x: 342, y: 30, name: '通知', sub: 'mail / push' } },
      edges: [['app', 'queue'], ['queue', 'mail']],
      adr: '通知は非同期にし、失敗は 3 回まで再送する', files: 5
    },
    search: {
      nodes: { search: { x: 58, y: 196, name: '検索', sub: 'search api' }, idx: { x: 58, y: 284, name: 'Index', sub: 'full-text' } },
      edges: [['app', 'search'], ['search', 'idx'], ['db', 'idx']],
      adr: '索引は DB の変更イベントから非同期で更新する', files: 7
    }
  };
  var chips = $$('.chip');
  var shown = {};

  function el(tag, attrs, parent) {
    var node = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  // ノードの辺から辺へ、直角に折れる線を引く
  function edgePath(a, b) {
    if (a.y === b.y) {
      var dir = b.x > a.x ? 1 : -1;
      return 'M' + (a.x + 54 * dir) + ' ' + a.y + 'H' + (b.x - 54 * dir);
    }
    if (a.x === b.x) {
      var v = b.y > a.y ? 1 : -1;
      return 'M' + a.x + ' ' + (a.y + 22 * v) + 'V' + (b.y - 22 * v);
    }
    // 斜めの関係（DB → Index）
    return 'M' + (a.x - 54) + ' ' + a.y + 'H' + (b.x + 54);
  }

  function renderArch(initial) {
    var active = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; }).map(function (c) { return c.dataset.req; });
    var nodes = {};
    var edges = [['client', 'gw'], ['gw', 'app'], ['app', 'db']];
    var files = 3;
    Object.keys(BASE).forEach(function (k) { nodes[k] = BASE[k]; });
    active.forEach(function (key) {
      var r = REQS[key];
      Object.keys(r.nodes).forEach(function (k) { nodes[k] = r.nodes[k]; nodes[k].added = true; });
      edges = edges.concat(r.edges);
      files += r.files;
    });

    var gE = $('#archEdges'), gN = $('#archNodes');
    gE.textContent = '';
    gN.textContent = '';
    edges.forEach(function (e) {
      var d = edgePath(nodes[e[0]], nodes[e[1]]);
      el('path', { d: d, class: 'a-edge' }, gE);
      el('path', { d: d, class: 'a-flow' }, gE);
    });
    var next = {};
    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k];
      next[k] = true;
      var g = el('g', { class: 'a-node' + (n.core ? ' a-node--core' : '') + (n.added ? ' a-node--new' : '') }, gN);
      if (initial || shown[k]) g.style.animation = 'none';
      el('rect', { x: n.x - 54, y: n.y - 23, width: 108, height: 46, rx: 10 }, g);
      el('text', { x: n.x, y: n.y }, g).textContent = n.name;
      el('text', { x: n.x, y: n.y + 16, class: 'a-sub' }, g).textContent = n.sub;
    });
    shown = next;

    var list = $('#adr');
    list.textContent = '';
    active.forEach(function (key, i) {
      var li = document.createElement('li');
      var b = document.createElement('b');
      b.textContent = 'ADR-' + String(i + 1).padStart(2, '0');
      li.appendChild(b);
      li.appendChild(document.createTextNode(REQS[key].adr));
      list.appendChild(li);
    });
    $('#archMeta').textContent = 'コンポーネント ' + Object.keys(nodes).length + ' ・ 想定変更ファイル ' + files + ' ・ ADR ' + active.length;
  }
  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      chip.setAttribute('aria-pressed', String(chip.getAttribute('aria-pressed') !== 'true'));
      renderArch(false);
    });
  });
  renderArch(true);

  /* ───────── C: レビュー ───────── */
  var findings = $$('.finding');
  var reviewState = $('#reviewState');
  function updateReview() {
    var open = findings.filter(function (f) { return !f.classList.contains('is-fixed'); }).length;
    reviewState.classList.toggle('is-clear', open === 0);
    reviewState.textContent = '';
    if (open) {
      var b = document.createElement('b');
      b.textContent = open + ' 件';
      reviewState.append('未解決の指摘が ', b, ' あります');
    } else {
      reviewState.textContent = '✓ すべて解決しました。承認できます';
    }
  }
  function setFixed(f, fixed) {
    f.classList.toggle('is-fixed', fixed);
    $$('.d-old', f).forEach(function (s) { s.hidden = fixed; });
    $$('.d-new', f).forEach(function (s) { s.hidden = !fixed; });
    var btn = $('.apply', f);
    btn.textContent = fixed ? '✓ 適用済み' : '修正を適用';
    btn.setAttribute('aria-disabled', String(fixed));
    btn.classList.toggle('btn--solid', !fixed);
    btn.classList.toggle('btn--ghost', fixed);
    updateReview();
  }
  findings.forEach(function (f) {
    $('.apply', f).addEventListener('click', function () { setFixed(f, true); });
  });
  $('#reviewReset').addEventListener('click', function () {
    findings.forEach(function (f) { setFixed(f, false); });
  });

  /* ───────── D: ガードレール ───────── */
  var LEVELS = ['提案のみ', 'PR まで', '検証環境', '本番'];
  // 各レベルでの扱い。0: 禁止 / 1: 要承認 / 2: 自動
  var PERMS = [
    ['コードを読んで提案する', [2, 2, 2, 2]],
    ['ブランチを作りテストを実行する', [1, 2, 2, 2]],
    ['Pull Request を作成する', [0, 2, 2, 2]],
    ['検証環境に反映する', [0, 1, 2, 2]],
    ['本番環境に反映する', [0, 0, 1, 2]],
    ['データベースの定義を変更する', [0, 0, 1, 1]]
  ];
  var TAGS = [['禁止', 'no'], ['要承認', 'ask'], ['自動', 'auto']];
  var level = $('#level');
  function renderPerms() {
    var v = Number(level.value);
    $('#levelName').textContent = LEVELS[v];
    level.setAttribute('aria-valuetext', LEVELS[v]);
    var list = $('#perms');
    list.textContent = '';
    PERMS.forEach(function (p) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      var tag = document.createElement('span');
      var t = TAGS[p[1][v]];
      name.textContent = p[0];
      tag.textContent = t[0];
      tag.className = 'tag tag--' + t[1];
      li.append(name, tag);
      list.appendChild(li);
    });
  }
  level.addEventListener('input', renderPerms);
  renderPerms();

  /* ───────── 料金 ───────── */
  var seats = $('#seats');
  function renderPricing(animate) {
    var yearly = $('input[name="billing"]:checked').value === 'yearly';
    var n = Number(seats.value);
    $('#seatsOut').textContent = n + ' 人';
    $('#freeTotal').textContent = n <= 3 ? n + ' 人なら Free で利用できます' : 'Free は 3 人まで。' + n + ' 人の場合は Pro 以上をご検討ください';

    $$('.plan[data-monthly]').forEach(function (plan) {
      var m = Number(plan.dataset.monthly);
      var y = Number(plan.dataset.yearly);
      var price = yearly ? y : m;
      var off = Math.round((1 - y / m) * 100);
      var ent = !plan.classList.contains('plan--pro');
      var from = ent ? '〜' : '';

      var num = $('[data-price]', plan);
      if (num.textContent !== yen(price)) {
        num.textContent = yen(price);
        if (animate) {
          num.classList.remove('is-flip');
          void num.offsetWidth;
          num.classList.add('is-flip');
        }
      }

      var sub = $('[data-sub]', plan);
      sub.textContent = '';
      if (yearly) {
        var badge = document.createElement('span');
        badge.className = 'off';
        badge.textContent = off + '% OFF';
        var was = document.createElement('s');
        was.textContent = '¥' + yen(m);
        sub.append(badge, was, '年払い', document.createElement('br'), '1 人あたり年額 ¥' + yen(y * 12) + from);
      } else {
        sub.textContent = (ent ? '月払い。要件に応じてお見積り' : '月払い。いつでも解約できます') + '（年払いなら ' + off + '% OFF）';
      }

      var total = $('[data-total]', plan);
      total.textContent = '';
      var b = document.createElement('b');
      if (yearly) {
        b.textContent = '¥' + yen(y * 12 * n) + from;
        total.append(n + ' 人の年額 ', b, document.createElement('br'), '月払いより ¥' + yen((m - y) * 12 * n) + ' お得');
      } else {
        b.textContent = '¥' + yen(m * n) + from;
        total.append(n + ' 人の月額 ', b, document.createElement('br'), '12 か月で ¥' + yen(m * 12 * n) + from);
      }
    });
  }
  $$('input[name="billing"]').forEach(function (r) {
    r.addEventListener('change', function () { renderPricing(true); });
  });
  seats.addEventListener('input', function () { renderPricing(false); });
  renderPricing(false);

  $$('[data-plan]').forEach(function (a) {
    a.addEventListener('click', function () { $('#plan').value = a.dataset.plan; });
  });

  /* ───────── FAQ ───────── */
  $$('.qa').forEach(function (qa) {
    var btn = $('button', qa);
    var body = $('.qa__body', qa);
    body.classList.toggle('is-open', btn.getAttribute('aria-expanded') === 'true');
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      body.classList.toggle('is-open', open);
    });
  });

  /* ───────── ウェイトリスト（ダミー送信） ───────── */
  var form = $('#waitForm');
  var done = $('#done');
  var submitBtn = $('#submitBtn');
  var RULES = {
    email: function (f) {
      var v = f.value.trim();
      if (!v) return 'メールアドレスを入力してください';
      if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/.test(v)) return 'メールアドレスの形式を確認してください';
      return '';
    },
    name: function (f) { return f.value.trim() ? '' : 'お名前を入力してください'; },
    team: function (f) { return f.value ? '' : 'チームの人数を選んでください'; },
    agree: function (f) { return f.checked ? '' : '登録には同意が必要です'; }
  };
  function validate(id) {
    var field = document.getElementById(id);
    var msg = RULES[id](field);
    document.getElementById(id + 'Err').textContent = msg;
    field.setAttribute('aria-invalid', String(!!msg));
    return !msg;
  }
  Object.keys(RULES).forEach(function (id) {
    var field = document.getElementById(id);
    // 一度エラーになった欄は、直した瞬間にエラーを消す
    var recheck = function () { if (field.getAttribute('aria-invalid') === 'true') validate(id); };
    field.addEventListener('input', recheck);
    field.addEventListener('change', recheck);
    field.addEventListener('blur', function () { if (field.type !== 'checkbox' && field.value.trim()) validate(id); });
  });

  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var bad = Object.keys(RULES).filter(function (id) { return !validate(id); });
    if (bad.length) {
      document.getElementById(bad[0]).focus();
      return;
    }
    sending = true;
    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    $('.btn__label', submitBtn).textContent = '回路に接続中…';
    setTimeout(function () {
      var email = $('#email').value.trim();
      var hash = 0;
      for (var i = 0; i < email.length; i++) hash = (hash * 31 + email.charCodeAt(i)) >>> 0;
      $('#ticket').textContent = 'KR-' + String(1000 + (hash % 9000));
      $('#doneMsg').textContent = $('#name').value.trim() + ' さん、' + $('#plan').value + ' プランの招待リストに登録しました。';
      var sparks = $('.sparks', done);
      sparks.textContent = '';
      for (var k = 0; k < 16; k++) {
        var s = document.createElement('b');
        s.style.setProperty('--a', (k * 22.5) + 'deg');
        s.style.setProperty('--d', (80 + (k % 3) * 22) + 'px');
        sparks.appendChild(s);
      }
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'center' });
    }, 900);
  });
  $('#again').addEventListener('click', function () {
    form.reset();
    Object.keys(RULES).forEach(function (id) {
      document.getElementById(id).removeAttribute('aria-invalid');
      document.getElementById(id + 'Err').textContent = '';
    });
    sending = false;
    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading');
    $('.btn__label', submitBtn).textContent = 'ウェイトリストに登録';
    done.hidden = true;
    form.hidden = false;
    $('#email').focus();
  });
})();
