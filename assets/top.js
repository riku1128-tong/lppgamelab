/* LPP GAME LAB トップページ リニューアル案：トップだけの動きとガード体験（共通の動きは common.js） */
(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const raf = requestAnimationFrame;

  /* ---------- 数字のカウントアップ ---------- */
  const countUp = (el) => {
    const to = Number(el.dataset.count);
    if (reduce || !to) { el.textContent = String(to); return; }
    const t0 = performance.now();
    const dur = 1100 + Math.min(to, 60) * 8;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf(step);
    };
    el.textContent = '0';
    raf(step);
  };
  const countIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      countUp(e.target);
      countIO.unobserve(e.target);
    }
  }, { threshold: 0.6 });
  d.querySelectorAll('[data-count]').forEach((el) => countIO.observe(el));

  /* ---------- スクロール連動（背景文字・地図） ---------- */
  const ghosts = [...d.querySelectorAll('.ghost')];
  const worldsBg = d.querySelector('.worlds-bg');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const vh = innerHeight;
    if (reduce) return;
    for (const g of ghosts) {
      const r = g.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) continue;
      const prog = (r.top + r.height / 2 - vh / 2) / vh;
      g.style.setProperty('--gx', `${(prog * 160).toFixed(1)}px`);
    }
    if (worldsBg) {
      const r = worldsBg.parentElement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) worldsBg.style.setProperty('--py', `${(-r.top * 0.12).toFixed(1)}px`);
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; raf(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- 表紙のスクショをマウスに合わせて動かす ---------- */
  const hero = d.querySelector('.hero');
  const visual = d.querySelector('.hero__visual');
  if (hero && visual && !reduce && matchMedia('(pointer: fine)').matches) {
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect();
      visual.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      visual.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    hero.addEventListener('pointerleave', () => {
      visual.style.setProperty('--mx', '0');
      visual.style.setProperty('--my', '0');
    });
  }

  /* ---------- 目次のカテゴリ絞り込み ---------- */
  const tabs = [...d.querySelectorAll('.tab')];
  const items = [...d.querySelectorAll('.toc__list li')];
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const f = tab.dataset.filter;
      tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      let i = 0;
      for (const li of items) {
        const show = f === 'all' || li.dataset.cat === f;
        li.hidden = !show;
        li.classList.remove('is-show');
        if (show) li.style.setProperty('--i', String(i++));
      }
      void d.body.offsetWidth; // アニメーションを最初から流し直す
      items.forEach((li) => { if (!li.hidden) li.classList.add('is-show'); });
    });
  });

  /* =========================================================
     ガード体験（ノーマル相当）
     「!!」から判定まで 62F。攻撃は 58F で当たって見え、判定は 4F あと。
     判定の 0〜3F 前：ミラクル / 4〜9F 前：ジャスト / 10〜29F 前：ガード / それ以外：失敗
     ========================================================= */
  const game = d.querySelector('[data-guard]');
  if (!game) return;

  const F = 1000 / 60;
  const JUDGE = 62;
  const HIT = 58;
  const SHOT_FROM = 34;
  const AXIS = 70;
  const screen = game.querySelector('.gscreen');
  const startBtn = game.querySelector('[data-start]');
  const startLabel = game.querySelector('.gstart__label');
  const guardBtn = game.querySelector('[data-guard-btn]');
  const result = game.querySelector('.gresult');
  const rMain = game.querySelector('.gresult__main');
  const rSub = game.querySelector('.gresult__sub');
  const hint = game.querySelector('.ghint');
  const shot = game.querySelector('.gshot');
  const floatTxt = game.querySelector('.gfloat');
  const tl = game.querySelector('.gtl');
  const marker = game.querySelector('.gtl__marker');
  const hpBar = game.querySelector('.gbar--hp i');
  const stBar = game.querySelector('.gbar--st i');
  const tallyEls = {};
  game.querySelectorAll('[data-t]').forEach((el) => { tallyEls[el.dataset.t] = el; });

  const tally = { miracle: 0, just: 0, guard: 0, miss: 0 };
  let state = 'idle';
  let t0 = 0;
  let tPress = null;
  let loopId = 0;
  let waitTimer = 0;
  let stanceTimer = 0;
  let hitShown = false;
  let doneAt = 0;
  let hp = 1;
  let st = 0.4;
  let inView = false;

  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.35 }).observe(game);

  const setState = (s) => { state = s; game.dataset.state = s; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const setBars = () => {
    hpBar.style.width = `${Math.round(hp * 100)}%`;
    stBar.style.setProperty('--v', st.toFixed(2));
  };
  const popFloat = (text, cls) => {
    floatTxt.className = 'gfloat';
    floatTxt.textContent = text;
    void floatTxt.offsetWidth;
    floatTxt.classList.add('is-on', cls);
  };

  const start = () => {
    clearTimeout(waitTimer);
    clearTimeout(stanceTimer);
    cancelAnimationFrame(loopId);
    tPress = null;
    hitShown = false;
    screen.classList.remove('is-warn', 'is-hit', 'is-guarding', 'r-miracle', 'r-miss');
    result.className = 'gresult';
    rMain.textContent = '';
    rSub.textContent = '';
    shot.style.opacity = '0';
    tl.classList.remove('is-show', 'has-mark');
    setState('wait');
    hint.textContent = '「!!」が出たら、攻撃が当たる瞬間にガード！';
    waitTimer = setTimeout(warn, 900 + Math.random() * 1500);
  };

  const warn = () => {
    t0 = performance.now();
    setState('warn');
    screen.classList.add('is-warn');
    loopId = raf(loop);
  };

  const loop = (now) => {
    const f = (now - t0) / F;
    if (f >= SHOT_FROM && f < HIT) {
      const p = (f - SHOT_FROM) / (HIT - SHOT_FROM);
      const e = p * p;
      shot.style.opacity = '1';
      shot.style.left = `${lerp(57, 26, e)}%`;
      shot.style.top = `${lerp(53, 60, e)}%`;
    }
    if (f >= HIT && !hitShown) {
      hitShown = true;
      shot.style.opacity = '0';
      screen.classList.add('is-hit');
    }
    if (f >= JUDGE) { resolve(); return; }
    loopId = raf(loop);
  };

  const press = (ts) => {
    if (state === 'wait') {
      hint.textContent = 'まだ！「!!」が出てから押してね';
      return;
    }
    if (state !== 'warn' || tPress !== null) return;
    if (ts > t0 + JUDGE * F) return; // 判定のあと：間に合っていない
    tPress = ts;
    screen.classList.add('is-guarding');
    // 構えはノーマルで 30F で解ける
    stanceTimer = setTimeout(() => screen.classList.remove('is-guarding'), Math.max(0, tPress + 30 * F - performance.now()));
  };

  const RESULTS = {
    miracle: { main: 'MIRACLE GUARD!!', sub: (fb) => `判定の ${fb}F 前！ダメージ 0・HP 回復・ST 満タン` },
    just: { main: 'JUST GUARD!!', sub: (fb) => `判定の ${fb}F 前。ダメージ 9 割カット・ST +2` },
    guard: { main: 'GUARD', sub: (fb) => `判定の ${fb}F 前。もう少し引きつけると JUST！` },
    early: { main: '早すぎ…！', sub: (fb) => `判定の ${fb}F 前。構えが解けてしまいました` },
    late: { main: 'おそい…！', sub: () => '攻撃が盾に当たって見えた瞬間に押そう' },
  };

  const resolve = () => {
    setState('done');
    doneAt = performance.now();
    const tJudge = t0 + JUDGE * F;
    let kind = 'late';
    let fb = null;
    if (tPress !== null) {
      fb = Math.floor((tJudge - tPress) / F);
      if (fb < 0) kind = 'late';
      else if (fb <= 3) kind = 'miracle';
      else if (fb <= 9) kind = 'just';
      else if (fb <= 29) kind = 'guard';
      else kind = 'early';
    }
    const miss = kind === 'early' || kind === 'late';
    const key = miss ? 'miss' : kind;
    tally[key] += 1;
    const tEl = tallyEls[key];
    tEl.textContent = String(tally[key]);
    tEl.classList.remove('is-up'); void tEl.offsetWidth; tEl.classList.add('is-up');

    if (kind === 'miracle') { hp = 1; st = 1; screen.classList.add('r-miracle'); popFloat('HP +15', 'is-hp'); }
    else if (kind === 'just') { st = Math.min(1, st + 0.2); popFloat('ST +2', 'is-st'); }
    else if (kind === 'guard') { hp = Math.max(0.15, hp - 0.08); }
    else { hp = Math.max(0.15, hp - 0.3); screen.classList.add('r-miss'); popFloat('ダメージ！', 'is-dmg'); }
    setBars();

    const r = RESULTS[kind];
    rMain.textContent = r.main;
    rSub.textContent = r.sub(fb);
    result.className = `gresult is-on k-${kind}`;

    tl.classList.add('is-show');
    if (tPress !== null && kind !== 'late') {
      const pressFrame = Math.max(0, Math.min(AXIS, (tPress - t0) / F));
      marker.style.setProperty('--m', pressFrame.toFixed(2));
      tl.classList.add('has-mark');
    }
    startLabel.textContent = 'もう一回！';
    hint.textContent = kind === 'miracle' ? 'おみごと！ ボタンかスペースキーでもう一回' : 'ボタンかスペースキーでもう一回';
  };

  const act = (ts) => {
    if (state === 'wait' || state === 'warn') press(ts);
    else if (state === 'idle' || performance.now() - doneAt > 700) start(); // 遅れて押した指で次の回が始まらないように
  };
  const stamp = (e) => {
    const now = performance.now();
    return e && e.timeStamp > 0 && Math.abs(now - e.timeStamp) < 1000 ? e.timeStamp : now;
  };

  screen.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('[data-start]')) return;
    act(stamp(e));
  });
  startBtn.addEventListener('click', () => { if (state === 'idle' || state === 'done') start(); });
  guardBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    guardBtn.classList.add('is-press');
    act(stamp(e));
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => guardBtn.addEventListener(t, () => guardBtn.classList.remove('is-press')));

  d.addEventListener('keydown', (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (e.repeat || !inView) return;
    const a = d.activeElement;
    const focusOk = !a || a === d.body || game.contains(a);
    if (!focusOk) return;
    if (e.key === 'Enter' && a && a !== d.body && !game.contains(a)) return;
    e.preventDefault();
    guardBtn.classList.add('is-press');
    setTimeout(() => guardBtn.classList.remove('is-press'), 120);
    act(stamp(e));
  });

  setBars();
})();
