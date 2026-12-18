/* rAIn Consulting — scripts.js */

// A reload always starts at the top of the page
(function () {
  var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var reload = nav ? nav.type === 'reload' : (performance.navigation && performance.navigation.type === 1);
  if ('scrollRestoration' in history) history.scrollRestoration = reload ? 'manual' : 'auto';
  if (reload) {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    window.scrollTo(0, 0);
    window.addEventListener('load', function () { window.scrollTo(0, 0); });
  }
})();

document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE = () => window.innerWidth <= 960;

  /* ---- Footer year ---- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---- Headline: split into lines that rise once fonts are in ---- */
  document.querySelectorAll('.hero h1, .page-hero h1').forEach(h1 => {
    if (h1.querySelector('.line')) return;
    const parts = h1.innerHTML.split(/<br\s*\/?>/i);
    h1.innerHTML = parts.map((p, i) => `<span class="line" style="--i:${i}"><span>${p.trim()}</span></span>`).join('');
  });
  const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
  (window.__fontsReady || Promise.resolve()).then(ready, ready);

  /* ---- Rain ---- */
  function Rain(host, density) {
    const canvas = document.createElement('canvas');
    canvas.className = 'rain';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, drops = [], rings = [], raf = 0, running = false, last = 0;
    let wind = 0.12, windTarget = 0.12;
    const LAYERS = [
      { speed: 520, len: 12, alpha: .10, width: 1 },
      { speed: 820, len: 22, alpha: .17, width: 1 },
      { speed: 1250, len: 38, alpha: .26, width: 1.25 }
    ];
    function seed() {
      const count = Math.min(420, Math.round(w * h / 5200 * density));
      drops = Array.from({ length: count }, () => {
        const r = Math.random();
        return { x: Math.random() * (w + 400) - 200, y: Math.random() * h, l: r < .5 ? 0 : r < .85 ? 1 : 2, j: .75 + Math.random() * .5 };
      });
      rings = [];
    }
    function resize() {
      const r = host.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (!running) draw(0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      wind += (windTarget - wind) * Math.min(1, dt * 2.5);
      for (let li = 0; li < 3; li++) {
        const L = LAYERS[li];
        ctx.beginPath();
        ctx.lineWidth = L.width;
        ctx.strokeStyle = `rgba(214, 232, 230, ${L.alpha})`;
        for (const d of drops) {
          if (d.l !== li) continue;
          const v = L.speed * d.j;
          d.y += v * dt; d.x += v * wind * dt;
          if (d.y > h + 40) {
            if (li === 2 && rings.length < 26 && Math.random() < .5) rings.push({ x: d.x, y: h - Math.random() * h * .1 - 6, t: 0 });
            d.y = -40 - Math.random() * 80; d.x = Math.random() * (w + 400) - 200;
          }
          const len = L.len * d.j;
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - len * wind, d.y - len);
        }
        ctx.stroke();
      }
      // where the heavier drops land
      ctx.lineWidth = 1;
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]; r.t += dt * 1.6;
        if (r.t >= 1) { rings.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.strokeStyle = `rgba(242, 180, 92, ${(1 - r.t) * .35})`;
        ctx.ellipse(r.x, r.y, 4 + r.t * 26, 1 + r.t * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    function frame(t) {
      const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
      draw(dt);
      raf = requestAnimationFrame(frame);
    }
    function start() { if (running || reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }
    new ResizeObserver(resize).observe(host);
    new IntersectionObserver(es => es.forEach(e => (e.isIntersecting && !document.hidden) ? start() : stop())).observe(host);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (host.getBoundingClientRect().bottom > 0 && host.getBoundingClientRect().top < innerHeight) start(); });
    // the wind leans toward the pointer
    host.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = host.getBoundingClientRect();
      windTarget = ((e.clientX - r.left) / r.width - .5) * .9;
      host.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      host.style.setProperty('--my', (e.clientY - r.top) + 'px');
      host.classList.add('is-lit');
    });
    host.addEventListener('pointerleave', () => { windTarget = .12; host.classList.remove('is-lit'); });
  }
  if ('ResizeObserver' in window && 'IntersectionObserver' in window) {
    document.querySelectorAll('.hero').forEach(el => Rain(el, 1));
    document.querySelectorAll('.page-hero').forEach(el => Rain(el, .7));
    document.querySelectorAll('.cta-band').forEach(el => Rain(el, .45));
  }

  /* ---- Header: glass once you leave the top, out of the way while reading down ---- */
  const header = document.querySelector('.site-header');
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  let lastY = window.scrollY, ticking = false;
  function onScroll() {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.setProperty('--progress', max > 0 ? Math.min(1, y / max) : 0);
    if (header) {
      header.classList.toggle('is-solid', y > 24);
      const menuOpen = root.classList.contains('menu-locked') || header.querySelector('.menu-dropdown.open');
      if (!menuOpen && Math.abs(y - lastY) > 6) header.classList.toggle('is-hidden', y > lastY && y > 320);
    }
    lastY = y; ticking = false;
  }
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  if (header) header.addEventListener('focusin', () => header.classList.remove('is-hidden'));

  /* ---- Mobile nav toggle ---- */
  const toggle = document.querySelector('.nav-toggle');
  const menu   = document.querySelector('.menu');
  function closeMenu() {
    menu.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    root.classList.remove('menu-locked');
  }
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open);
      root.classList.toggle('menu-locked', open);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) closeMenu(); });
    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => { if (MOBILE()) closeMenu(); });
    });
    window.addEventListener('resize', () => { if (!MOBILE() && menu.classList.contains('open')) closeMenu(); });
  }

  /* ---- Dropdown menus ---- */
  const dropdowns = document.querySelectorAll('.menu-dropdown');
  const setOpen = (dd, open) => {
    dd.classList.toggle('open', open);
    const c = dd.querySelector('.menu-caret');
    if (c) c.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  dropdowns.forEach(dd => {
    const caret = dd.querySelector('.menu-caret');
    if (!caret) return;
    let closeTimer = null;
    dd.addEventListener('mouseenter', () => {
      if (MOBILE()) return;
      clearTimeout(closeTimer);
      dropdowns.forEach(o => { if (o !== dd) setOpen(o, false); });
      setOpen(dd, true);
    });
    dd.addEventListener('mouseleave', () => {
      if (MOBILE()) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => setOpen(dd, false), 180);
    });
    // Mobile: tapping the label opens the submenu instead of leaving the page
    const label = dd.querySelector('.menu-link');
    if (label) label.addEventListener('click', e => {
      if (MOBILE()) { e.preventDefault(); e.stopImmediatePropagation(); caret.click(); }
    }, true);
    caret.addEventListener('click', e => {
      e.stopPropagation();
      const isOpen = dd.classList.contains('open');
      dropdowns.forEach(o => { if (o !== dd) setOpen(o, false); });
      setOpen(dd, !isOpen);
    });
    document.addEventListener('click', e => { if (!MOBILE() || !menu || !menu.contains(e.target)) setOpen(dd, false); });
    dd.addEventListener('keydown', e => { if (e.key === 'Escape') { setOpen(dd, false); caret.focus(); } });
  });

  /* ---- Same-page anchor links ---- */
  function scrollToHash(hash, instant) {
    let target = null;
    try { target = document.querySelector(hash); } catch (e) {}
    if (!target) return;
    const top = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: (instant || reduced) ? 'instant' : 'smooth' });
  }
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      const hash = a.getAttribute('href');
      if (hash && hash.length > 1 && document.getElementById(hash.slice(1))) {
        e.preventDefault();
        scrollToHash(hash, false);
        history.pushState(null, '', hash);
      }
    });
  });
  if (window.location.hash) setTimeout(() => scrollToHash(window.location.hash, true), 50);

  /* ---- Thank-you message after form redirect ---- */
  const params = new URLSearchParams(window.location.search);
  if (params.get('sent') === '1') {
    const status = document.getElementById('form-status');
    if (status) { status.textContent = '✓ Message sent. We\'ll be in touch soon.'; status.classList.remove('error'); }
    const contactSection = document.getElementById('contact');
    if (contactSection) setTimeout(() => contactSection.scrollIntoView({ behavior: 'smooth' }), 300);
    window.history.replaceState({}, '', window.location.pathname);
  }

  /* ---- Active nav link ---- */
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  const whatWeDo = ['ai.html', 'supply-chain.html', 'project-management.html', 'strategy-operations.html', 'technology.html', 'footwear-apparel.html'];
  const whoWeAre = ['our-mission.html', 'meet-the-team.html'];
  const navLinks = document.querySelectorAll('.menu > li > a.menu-link');
  const setActive = fn => navLinks.forEach(l => l.classList.toggle('nav-active', !!fn(l.getAttribute('href') || '')));
  setActive(href => {
    if (href.includes('#services')) return whatWeDo.includes(currentPage);
    if (href.includes('#how-we-work')) return currentPage === 'success-stories.html' || currentPage.startsWith('story-');
    if (href === 'our-mission.html') return whoWeAre.includes(currentPage);
    return false;
  });
  if ((currentPage === 'index.html' || currentPage === '') && 'IntersectionObserver' in window) {
    const map = { services: h => h.includes('#services'), 'how-we-work': h => h.includes('#how-we-work'), about: h => h === 'our-mission.html' };
    const so = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && map[e.target.id]) setActive(map[e.target.id]); }), { threshold: .3 });
    Object.keys(map).forEach(id => { const el = document.getElementById(id); if (el) so.observe(el); });
  }

  /* ---- Content rises as it arrives ---- */
  if ('IntersectionObserver' in window && !reduced) {
    const groups = [
      '.section-head', '.practice__head', '.svc-row', '.result', '.step', '.about__grid > *',
      '.split > div:not(.media-wrap)', '.media-wrap', '.contact-info', '.contact-form',
      '.lab-card', '.story-card', '.team-card', '.cta-band .container > *',
      '.story-meta-bar', '.story-headline-stat', '.container--narrow.text-center > *'
    ];
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll(groups.join(',')).forEach(el => {
      const sibs = Array.from(el.parentElement.children).filter(s => s.matches(groups.join(',')));
      el.style.setProperty('--d', Math.min(sibs.indexOf(el), 5) % 6);
      el.classList.add('rv');
      io.observe(el);
    });
    const steps = document.querySelector('.steps');
    if (steps) new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { steps.classList.add('in'); o.disconnect(); } }), { threshold: .3 }).observe(steps);
    // filtered cards must not stay hidden if they were never scrolled to
    document.querySelectorAll('.filter-btn').forEach(b => b.addEventListener('click', () =>
      document.querySelectorAll('.story-card.rv, .lab-card.rv').forEach(c => c.classList.add('in'))));
  } else {
    const steps = document.querySelector('.steps');
    if (steps) steps.classList.add('in');
  }

  /* ---- Numbers count to their value ---- */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduced) {
    const fmt = (n, dec) => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const co = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      co.unobserve(e.target);
      const el = e.target, to = parseFloat(el.dataset.count), from = parseFloat(el.dataset.from || '0');
      const dec = (el.dataset.count.split('.')[1] || '').length, dur = 1600, t0 = performance.now();
      (function tick(t) {
        const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(from + (to - from) * k, dec);
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    }), { threshold: .6 });
    counters.forEach(el => { el.textContent = (parseFloat(el.dataset.from || '0')).toLocaleString('en-US'); co.observe(el); });
  }

  /* ---- Light follows the pointer across cards ---- */
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.story-card, .team-card, .story-next a').forEach(card => {
      card.classList.add('glow');
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* ---- The time in Portland ---- */
  const clocks = document.querySelectorAll('.pdx-time');
  if (clocks.length) {
    const tf = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
    const tickClock = () => clocks.forEach(c => { c.textContent = tf.format(new Date()); });
    tickClock(); setInterval(tickClock, 15000);
  }
});

// Contact form: return to whatever address the site is served from
(function () {
  var next = document.querySelector('#contact-form input[name="_next"]');
  if (next && /^https?:/.test(location.protocol)) {
    next.value = location.origin + location.pathname + '?sent=1#contact';
  }
})();
