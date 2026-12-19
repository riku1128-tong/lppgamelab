/* LPP GAME LAB リニューアル案：全ページ共通の動き
   （スクロールで出てくる演出・ST ゲージ・スマホのメニュー・追従の「遊ぶ」ボタン）
   ページ専用の JS（top.js / page.js）より「あと」に読み込む。data-reveal を付け終わってから監視するため。 */
(() => {
  'use strict';
  const d = document;
  const root = d.documentElement;
  root.classList.add('js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- スクロールで出てくる演出 ---------- */
  const settle = (el) => {
    const delay = parseFloat(getComputedStyle(el).getPropertyValue('--d')) || 0;
    setTimeout(() => el.classList.add('is-settled'), delay * 1000 + 950);
  };
  const revealIO = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      settle(e.target);
      revealIO.unobserve(e.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  d.querySelectorAll('[data-reveal]').forEach((el) => revealIO.observe(el));

  /* ---------- スクロール量を ST ゲージで表示 ---------- */
  const gauge = d.querySelector('.st-gauge');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const max = root.scrollHeight - innerHeight;
    if (gauge) gauge.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : '0');
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- スマホのメニュー ---------- */
  const menuBtn = d.querySelector('.menu-btn');
  const gnav = d.getElementById('gnav');
  if (menuBtn && gnav) {
    const setMenu = (open) => {
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
      gnav.classList.toggle('is-open', open);
    };
    menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
    gnav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- 追従の「遊ぶ」ボタン ----------
     少しスクロールしてから出す。data-hide-float の付いた場所（表紙・ラストの呼びかけ・ガード体験）が見えている間は隠す */
  const floatBtn = d.querySelector('.float-play');
  if (floatBtn) {
    const hiders = new Set();
    let scrolled = false;
    const update = () => floatBtn.classList.toggle('is-show', scrolled && hiders.size === 0);
    const hideIO = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) hiders.add(e.target); else hiders.delete(e.target);
      }
      update();
    }, { threshold: 0.05 });
    d.querySelectorAll('[data-hide-float]').forEach((el) => hideIO.observe(el));
    addEventListener('scroll', () => {
      const s = scrollY > 360;
      if (s !== scrolled) { scrolled = s; update(); }
    }, { passive: true });
  }

  /* ---------- アプリ配信までの日数 ---------- */
  d.querySelectorAll('[data-countdown]').forEach((el) => {
    const out = el.querySelector('[data-days]');
    const t = Date.parse(el.dataset.countdown);
    if (!out || isNaN(t)) return;
    const left = Math.ceil((t - Date.now()) / 86400000);
    if (left > 0) out.textContent = String(left);
    else el.textContent = '配信月になりました！';
  });

  /* ---------- 見出しの強調にキラッと光る線（スクロールで出たとき） ---------- */
  const shineIO = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-shine'); shineIO.unobserve(e.target); }
  }, { threshold: 0.6 });
  d.querySelectorAll('.sec-title, .final__title, .ahead h1').forEach((el) => shineIO.observe(el));

  window.LPP = { reduce };
})();
