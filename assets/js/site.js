/*
 * Page behaviour outside the intro: smooth scrolling, headings that rise into
 * view, the marquee band, the stacking case studies with their tilting product
 * screens, the process steps, magnetic buttons and the pixel cursor.
 * Everything waits for the intro to hand the page over.
 */
(function () {
  'use strict';

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const ease = (a, b, k) => a + (b - a) * k;
  const navHeight = () => document.querySelector('.nav').offsetHeight;
  const introDone = () => !root.classList.contains('intro-on');

  // Runs fn once the intro has finished (or straight away if there is none).
  function afterIntro(fn) {
    if (introDone()) return fn();
    const watch = new MutationObserver(() => {
      if (!introDone()) return;
      watch.disconnect();
      fn();
    });
    watch.observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* Smooth scrolling */

  let lenis = null;
  function initScroll() {
    if (reduced) return;
    import('lenis')
      .then(({ default: Lenis }) => {
        lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
        const raf = (t) => {
          lenis.raf(t);
          requestAnimationFrame(raf);
        };
        requestAnimationFrame(raf);
      })
      .catch(() => {});
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !lenis) return;
    const id = a.getAttribute('href');
    const el = id.length > 1 && document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: id === '#top' ? 0 : -navHeight() });
  });

  /* Headings that rise into place */

  function initRise() {
    const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const items = [...document.querySelectorAll('.rise')];
    items.forEach((el) => {
      const words = el.textContent.trim().split(/\s+/);
      el.innerHTML = words.map((w, i) => `<span class="w"><span style="--i:${i}">${escape(w)}</span></span>`).join(' ');
    });
    if (reduced) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const seen = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          seen.unobserve(entry.target);
        });
      },
      { threshold: 0.35 }
    );
    items.forEach((el) => seen.observe(el));
  }

  /* The band: steady drift that quickens with the scroll */

  function initBand() {
    const track = document.querySelector('.band__track');
    if (!track || reduced) return;
    const drift = track.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }], {
      duration: 42000,
      iterations: Infinity,
    });
    let lastY = window.scrollY;
    let speed = 1;
    const tick = () => {
      const v = Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      speed = ease(speed, 1 + Math.min(v, 90) * 0.14, 0.08);
      drift.playbackRate = speed;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* Work: cards stack; the one being covered sinks back */

  function initWork() {
    const cases = [...document.querySelectorAll('.case')];
    const stacking = window.matchMedia('(min-width: 1101px)');
    const update = () => {
      cases.forEach((c, i) => {
        const card = c.querySelector('.case__card');
        const next = cases[i + 1];
        if (!next || !stacking.matches || reduced) {
          card.style.transform = '';
          card.style.filter = '';
          return;
        }
        const top = navHeight() + 20;
        const p = clamp(1 - (next.getBoundingClientRect().top - top) / c.offsetHeight);
        card.style.transform = `translateY(${-p * 18}px) scale(${1 - p * 0.06})`;
        card.style.filter = `brightness(${1 - p * 0.45})`;
      });
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();

    // Product screens keep their design width and scale to fit the card.
    const DESIGN_WIDTH = 680;
    const screens = [...document.querySelectorAll('.case__shot .ui')];
    const fitScreens = () =>
      screens.forEach((ui) => {
        const room = ui.parentElement.clientWidth;
        ui.style.setProperty('--fit', String(Math.min(1.1, room / DESIGN_WIDTH)));
      });
    new ResizeObserver(fitScreens).observe(document.querySelector('.stack'));
    fitScreens();

    // Screens lean toward the cursor and catch the light.
    document.querySelectorAll('.case__shot').forEach((shot) => {
      const screen = shot.firstElementChild;
      const glare = screen.querySelector('.ui__glare');
      shot.addEventListener('pointermove', (e) => {
        const r = shot.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        screen.style.setProperty('--ry', `${(x - 0.5) * 16 - 5}deg`);
        screen.style.setProperty('--rx', `${(0.5 - y) * 12 + 3}deg`);
        if (glare) {
          // The glare sits inside the scaled screen, so its position is in unscaled pixels.
          const s = screen.getBoundingClientRect();
          const k = Number(screen.style.getPropertyValue('--fit')) || 1;
          glare.style.setProperty('--gx', `${(e.clientX - s.left) / k}px`);
          glare.style.setProperty('--gy', `${(e.clientY - s.top) / k}px`);
        }
      });
      shot.addEventListener('pointerleave', () => {
        screen.style.removeProperty('--ry');
        screen.style.removeProperty('--rx');
      });
    });
  }

  /*
   * Process: whichever step sits at the reading line is active. Progress runs
   * from 0 at the first step to 4 at the last; the stage's 3D mark (gl.js)
   * reads it from data-p, and the week counter and rail follow it here.
   */
  function initBuild() {
    const build = document.querySelector('.build');
    if (!build) return;
    const stage = build.querySelector('.build__stage');
    const list = build.querySelector('.build__steps');
    const steps = [...list.querySelectorAll('.step')];
    const week = build.querySelector('[data-week]');
    const STARTS = [1, 2, 4, 11, 12]; // the week each step begins
    const last = steps.length - 1;
    const stacked = window.matchMedia('(max-width: 900px)');

    const update = () => {
      // Where a step counts as "being read": mid-screen, or mid-way below the stage when it sits on top.
      const line = stacked.matches
        ? stage.getBoundingClientRect().bottom + (window.innerHeight - stage.getBoundingClientRect().bottom) * 0.45
        : window.innerHeight * 0.5;
      const centres = steps.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      let p = 0;
      if (line >= centres[last]) p = last;
      else if (line > centres[0]) {
        const i = centres.findIndex((c, k) => line >= c && line < centres[k + 1]);
        p = i + (line - centres[i]) / (centres[i + 1] - centres[i]);
      }
      build.dataset.p = p.toFixed(3);
      const active = Math.round(p);
      steps.forEach((s, i) => {
        s.classList.toggle('is-active', i === active);
        s.classList.toggle('is-reached', i <= active);
      });
      list.style.setProperty('--fill', String(p / last));
      const i = Math.min(last - 1, Math.floor(p));
      const w = Math.round(STARTS[i] + (STARTS[i + 1] - STARTS[i]) * (p - i));
      week.textContent = String(w).padStart(2, '0') + (p > last - 0.15 ? '+' : '');
    };

    // The rail runs from the first step's centre to the last's.
    const measure = () => {
      const top = steps[0].offsetTop + steps[0].offsetHeight / 2;
      const end = steps[last].offsetTop + steps[last].offsetHeight / 2;
      list.style.setProperty('--rail-top', `${top}px`);
      list.style.setProperty('--rail-bottom', `${list.offsetHeight - end}px`);
      update();
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    if (document.fonts) document.fonts.ready.then(measure);
  }

  /* Buttons that lean toward the cursor */

  function initMagnets() {
    if (!fine || reduced) return;
    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      btn.style.transition = 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), background-color 0.25s ease, color 0.25s ease, box-shadow 0.3s ease';
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        btn.style.transform = `translate(${dx * 0.22}px, ${dy * 0.32}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* The pixel cursor */

  function initCursor() {
    if (!fine || reduced) return;
    const el = document.querySelector('.cursor');
    const dot = el.querySelector('.cursor__dot');
    const ring = el.querySelector('.cursor__ring');
    let x = -100;
    let y = -100;
    let rx = x;
    let ry = y;
    window.addEventListener(
      'pointermove',
      (e) => {
        x = e.clientX;
        y = e.clientY;
        dot.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      },
      { passive: true }
    );
    document.addEventListener('pointerover', (e) => {
      el.classList.toggle('is-link', !!e.target.closest('a, button, [data-magnetic]'));
    });
    const tick = () => {
      rx = ease(rx, x, 0.2);
      ry = ease(ry, y, 0.2);
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    root.classList.add('has-cursor');
  }

  /* Navigation */

  function initNav() {
    const nav = document.querySelector('.nav');
    const toggle = nav.querySelector('.nav__menu');
    const menu = document.getElementById('menu');
    let queued = false;
    const update = () => {
      queued = false;
      nav.classList.toggle('is-scrolled', window.scrollY > 8 || !menu.hidden);
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();

    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Close' : 'Menu';
      menu.hidden = !open;
      update();
    };
    toggle.addEventListener('click', () => setOpen(menu.hidden));
    menu.addEventListener('click', (e) => {
      if (e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /* Wiring */

  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
  initNav();
  initRise();
  initBand();
  initWork();
  initBuild();
  initMagnets();
  afterIntro(() => {
    initScroll();
    initCursor();
  });
})();
