/* LPP GAME LAB リニューアル案：下層ページの動き
   （出てくる演出の目印付け・もくじの現在地・画像の拡大・横に流れる表の案内）
   common.js より「まえ」に読み込む（ここで付けた data-reveal を common.js が監視する） */
(() => {
  'use strict';
  const d = document;

  /* ---------- スクロールで出てくる演出の目印 ---------- */
  const mark = (sel, type, step) => {
    d.querySelectorAll(sel).forEach((el, i) => {
      el.setAttribute('data-reveal', type);
      if (step) el.style.setProperty('--d', `${((i % 4) * step).toFixed(2)}s`);
    });
  };
  mark('.acontent h2', '');
  mark('.acontent figure', 'pop');
  mark('.acontent .tablewrap', '');
  mark('.related li', 'pop', 0.06);
  mark('.acontent .cards li', '', 0.05);
  mark('.pager a', '', 0.08);

  /* ---------- もくじの現在地 ---------- */
  const toc = d.querySelector('.toc');
  const links = [...d.querySelectorAll('.toc a[href^="#"]')];
  const map = new Map();
  for (const a of links) {
    const s = d.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (s) map.set(s, a);
  }
  if (toc && map.size) {
    const visible = new Set();
    let current = null;
    const setCurrent = (a) => {
      if (a === current) return;
      current = a;
      links.forEach((l) => (l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
      // もくじが横に貼りついているときだけ、もくじの中を今の項目までずらす（ページ自体は動かさない）
      if (getComputedStyle(toc).position === 'sticky' && toc.scrollHeight > toc.clientHeight) {
        const top = a.offsetTop;
        if (top < toc.scrollTop + 40 || top > toc.scrollTop + toc.clientHeight - 60) toc.scrollTop = top - toc.clientHeight / 3;
      }
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target);
      }
      for (const s of map.keys()) {
        if (visible.has(s)) { setCurrent(map.get(s)); break; }
      }
    }, { rootMargin: '-22% 0px -68% 0px' });
    map.forEach((_, s) => io.observe(s));
  }

  /* ---------- 画像の拡大表示 ---------- */
  const imgs = [...d.querySelectorAll('.acontent figure img')];
  if (imgs.length) {
    const lb = d.createElement('div');
    lb.className = 'lb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', '画像の拡大表示');
    lb.inert = true;
    const close = d.createElement('button');
    close.className = 'lb__close';
    close.type = 'button';
    close.setAttribute('aria-label', '閉じる');
    close.textContent = '×';
    const big = d.createElement('img');
    big.alt = '';
    const cap = d.createElement('p');
    cap.className = 'lb__cap';
    lb.append(close, big, cap);
    d.body.appendChild(lb);
    let opener = null;
    const open = (img) => {
      opener = img;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      const fc = img.closest('figure') && img.closest('figure').querySelector('figcaption');
      cap.textContent = fc ? fc.textContent : '';
      lb.inert = false;
      lb.classList.add('is-open');
      d.body.style.overflow = 'hidden';
      close.focus();
    };
    const shut = () => {
      if (!lb.classList.contains('is-open')) return;
      lb.classList.remove('is-open');
      lb.inert = true;
      d.body.style.overflow = '';
      if (opener) opener.focus();
    };
    imgs.forEach((img) => {
      img.tabIndex = 0;
      img.setAttribute('role', 'button');
      img.setAttribute('aria-label', `${img.alt || '画像'}（拡大する）`);
      img.addEventListener('click', () => open(img));
      img.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
      });
    });
    lb.addEventListener('click', (e) => { if (e.target !== big) shut(); });
    d.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
  }

  /* ---------- 横にはみ出す表に「横にスクロールできます」を出す ---------- */
  const wraps = [...d.querySelectorAll('.acontent .tablewrap')];
  const hints = wraps.map((w) => {
    const p = d.createElement('p');
    p.className = 'scroll-hint';
    p.textContent = '← 表は横にスクロールできます →';
    p.hidden = true;
    w.before(p);
    return p;
  });
  const checkWide = () => wraps.forEach((w, i) => { hints[i].hidden = w.scrollWidth <= w.clientWidth + 2; });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(checkWide, 150); }, { passive: true });
  checkWide();
})();
