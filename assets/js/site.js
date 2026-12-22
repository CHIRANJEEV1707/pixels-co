/*
 * Page behaviour outside the intro: smooth scrolling, headings that rise into
 * view, the marquee band, the stacking case studies with their tilting product
 * screens and their live demos, the process steps, the video testimonials,
 * the brief form, magnetic buttons, the pixel cursor and the background
 * pixels that light up around it.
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

  // A text field with more text than fits keeps the wheel until it reaches its end, then the page
  // scrolls on smoothly. An empty or short field never takes the wheel, so it can't stall the page.
  function fieldTakesWheel(node, dy) {
    const field = node instanceof Element && node.closest('textarea');
    if (!field || field.scrollHeight <= field.clientHeight) return false;
    const room = dy > 0 ? field.scrollHeight - field.clientHeight - field.scrollTop : field.scrollTop;
    return room > 1;
  }

  function initScroll() {
    if (reduced) return;
    import('lenis')
      .then(({ default: Lenis }) => {
        lenis = new Lenis({
          lerp: 0.09,
          smoothWheel: true,
          virtualScroll: ({ deltaY, event }) => !fieldTakesWheel(event.target, deltaY),
        });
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
    // Cards stack only when a whole one fits on screen (styles.css matches this).
    const stacking = window.matchMedia('(min-width: 1101px) and (min-height: 700px)');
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
    const fitScreens = () => {
      screens.forEach((ui) => {
        const room = ui.parentElement.clientWidth;
        ui.style.setProperty('--fit', String(Math.min(1.1, room / DESIGN_WIDTH)));
      });
    };
    new ResizeObserver(fitScreens).observe(document.querySelector('.stack'));
    fitScreens();

    // Screens lean toward the cursor and catch the light.
    document.querySelectorAll('.case__shot').forEach((shot) => {
      const screen = shot.querySelector('.ui');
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
   * reads it from data-p, and the step counter and rail follow it here.
   */
  function initBuild() {
    const build = document.querySelector('.build');
    if (!build) return;
    const stage = build.querySelector('.build__stage');
    const list = build.querySelector('.build__steps');
    const steps = [...list.querySelectorAll('.step')];
    const count = build.querySelector('[data-step]');
    const last = steps.length - 1;
    // The stage sits on top of the steps on narrow screens, unless the screen is short (styles.css matches this).
    const stacked = window.matchMedia('(max-width: 900px) and (min-height: 561px)');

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
      count.textContent = String(active + 1).padStart(2, '0');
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

  /*
   * Live demos. Each case study opens its product (demos/*.html) in a window
   * that grows out of the card's screen. Larger screens get the desktop app
   * with a switch to a phone; phones get the demo full screen, so it shows
   * its phone layout. The demo reports its address and asks to close on Escape.
   */
  const DEMOS = {
    ledgerline: { name: 'Ledgerline', host: 'app.ledgerline.com', bg: '#ffffff', chrome: '#f6f7f9', status: '#ffffff', ink: '#14141c', accent: '#0a4dff', glow: 'rgba(10, 77, 255, 0.55)' },
    quillon: { name: 'Quillon', host: 'app.quillon.ai', bg: '#0f1016', chrome: '#16171f', status: '#13141c', ink: '#e9e9f0', accent: '#8f7bff', glow: 'rgba(143, 123, 255, 0.55)' },
    dockyard: { name: 'Dockyard', host: 'dockyard.app', bg: '#ffffff', chrome: '#f6f7f9', status: '#ffffff', ink: '#14141c', accent: '#12b5ad', glow: 'rgba(18, 181, 173, 0.5)' },
    keystone: { name: 'Keystone', host: 'keystone.brixt.in', bg: '#ffffff', chrome: '#f6f7f9', status: '#ffffff', ink: '#15151b', accent: '#d97706', glow: 'rgba(217, 119, 6, 0.5)' },
  };
  const PHONE = { w: 414, h: 868 };

  function initDemos() {
    const dialog = document.querySelector('.demo');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const win = dialog.querySelector('.demo__window');
    const frame = dialog.querySelector('.demo__frame');
    const stage = dialog.querySelector('.demo__stage');
    const top = dialog.querySelector('.demo__top');
    const url = dialog.querySelector('[data-demo-url]');
    const full = window.matchMedia('(max-width: 760px)');
    let current = null;
    let source = null;
    let trigger = null;
    let closing = false;

    // The phone view keeps its true size and scales down to fit the stage.
    const fitPhone = () => {
      const r = stage.getBoundingClientRect();
      const cs = getComputedStyle(stage);
      const w = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      dialog.style.setProperty('--k', String(clamp(Math.min(h / PHONE.h, w / PHONE.w), 0.3, 1)));
    };

    const setView = (view) => {
      dialog.dataset.view = view;
      dialog.querySelectorAll('[data-demo-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.demoView === view)));
      fitPhone();
    };

    const flipFrom = (el) => {
      const from = el && el.getBoundingClientRect();
      const to = win.getBoundingClientRect();
      if (!from || !from.width || !to.width) return null;
      return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    };

    function open(key, shotEl, button) {
      const d = DEMOS[key];
      if (!d || dialog.open) return;
      current = key;
      source = shotEl;
      trigger = button;
      closing = false;
      const vars = { '--demo-bg': d.bg, '--demo-chrome': d.chrome, '--demo-status': d.status, '--demo-status-ink': d.ink, '--demo-accent': d.accent, '--demo-glow': d.glow };
      Object.entries(vars).forEach(([k, v]) => dialog.style.setProperty(k, v));
      dialog.querySelector('#demo-name').textContent = d.name;
      url.textContent = d.host;
      frame.title = `${d.name} demo`;
      dialog.classList.remove('is-ready', 'is-closing');

      let loaded = false;
      let opened = false;
      const reveal = () => loaded && opened && dialog.classList.add('is-ready');
      frame.onload = () => {
        if (frame.getAttribute('src') === 'about:blank') return;
        loaded = true;
        reveal();
      };
      frame.src = `demos/${key}.html`;

      setView(full.matches ? 'phone' : 'desktop');
      dialog.showModal();
      root.classList.add('demo-open');
      if (lenis) lenis.stop();
      fitPhone();

      const start = !reduced && flipFrom(source);
      if (start) {
        const grow = win.animate([{ transform: start, opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        top.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 220, easing: 'ease-out', fill: 'backwards' });
        grow.finished.then(() => ((opened = true), reveal()));
      } else {
        opened = true;
        reveal();
      }
    }

    function close() {
      if (!dialog.open || closing) return;
      closing = true;
      dialog.classList.add('is-closing');
      // Shrink back into the card's screen if it is still in view, otherwise fade.
      const r = source && source.getBoundingClientRect();
      const visible = r && r.bottom > 0 && r.top < window.innerHeight;
      const end = !reduced && visible && flipFrom(source);
      const anim = end
        ? win.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 0 }], { duration: 460, easing: 'cubic-bezier(0.7, 0, 0.84, 0)', fill: 'forwards' })
        : win.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.98)' }], { duration: reduced ? 1 : 260, fill: 'forwards' });
      top.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
      anim.finished.then(() => dialog.close());
    }

    // Runs however the dialog closes, including a second Escape that skips the animation.
    dialog.addEventListener('close', () => {
      win.getAnimations().forEach((a) => a.cancel());
      top.getAnimations().forEach((a) => a.cancel());
      dialog.classList.remove('is-ready', 'is-closing');
      frame.onload = null;
      frame.src = 'about:blank';
      root.classList.remove('demo-open');
      if (lenis) lenis.start();
      if (trigger) trigger.focus({ preventScroll: true });
      current = null;
      closing = false;
    });

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    dialog.querySelector('[data-demo-close]').addEventListener('click', close);
    // A click on the dark backdrop around the window closes it.
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog || e.target === stage) close();
    });

    dialog.querySelectorAll('[data-demo-view]').forEach((b) =>
      b.addEventListener('click', () => {
        if (dialog.dataset.view === b.dataset.demoView) return;
        setView(b.dataset.demoView);
        if (!reduced) win.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      })
    );

    window.addEventListener('resize', () => {
      if (!dialog.open) return;
      if (full.matches && dialog.dataset.view !== 'phone') setView('phone');
      fitPhone();
    });

    window.addEventListener('message', (e) => {
      if (e.source !== frame.contentWindow || !e.data || e.data.source !== 'pixels-demo' || !current) return;
      if (e.data.action === 'close') close();
      if (e.data.action === 'route' && typeof e.data.path === 'string') url.textContent = DEMOS[current].host + e.data.path;
    });

    document.querySelectorAll('[data-demo]').forEach((el) => {
      if (el.closest('.demo')) return;
      el.addEventListener('click', () => {
        const card = el.closest('.case');
        const shot = card && card.querySelector('[data-demo-shot]');
        open(el.dataset.demo, (shot && shot.querySelector('.ui')) || el, el.matches('button') ? el : card.querySelector('.case__try'));
      });
    });
  }

  /* Buttons that lean toward the cursor */

  function initMagnets() {
    if (!fine || reduced) return;
    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      btn.style.transition = 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.35s cubic-bezier(0.16, 1, 0.3, 1), filter 0.2s ease';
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

  /* Buttons: a light follows the pointer across the face (styles.css draws it from --mx/--my). */
  function initButtonLight() {
    if (!fine) return;
    document.querySelectorAll('.btn, .case__try').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--mx', `${e.clientX - r.left}px`);
        btn.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* The pixel cursor */

  const TEXT_FIELDS = 'textarea, select, input:not([type="radio"], [type="checkbox"], [type="button"], [type="submit"], [type="file"])';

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
      el.classList.toggle('is-link', !!e.target.closest('a, button, [data-magnetic], [data-demo]'));
      // Over a text field the normal text cursor shows where the caret will land.
      el.classList.toggle('is-text', !!e.target.closest(TEXT_FIELDS));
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

  /* Video testimonials: a muted preview on hover, the full video in a player on click */

  // "16/9" or "0.8" as a width-over-height number.
  const ratioOf = (value, fallback) => {
    const [a, b] = String(value || '').split('/').map(Number);
    return a > 0 && b > 0 ? a / b : a > 0 ? a : fallback;
  };

  function initReels() {
    const cards = document.querySelectorAll('[data-reel]');
    if (!cards.length) return;

    // Previews only where there is a mouse to hover with.
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    cards.forEach((card) => {
      const video = card.querySelector('.reel-card__preview');
      if (!video) return;
      let raf = 0;
      let rewind = 0;
      const track = () => {
        if (video.duration) card.style.setProperty('--p', String(video.currentTime / video.duration));
        raf = requestAnimationFrame(track);
      };
      video.addEventListener('playing', () => card.classList.add('is-previewing'));
      card.addEventListener('pointerenter', () => {
        if (!canHover.matches || reduced) return;
        clearTimeout(rewind);
        cancelAnimationFrame(raf);
        video.play().then(track, () => {});
      });
      card.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        card.classList.remove('is-previewing');
        video.pause();
        // Back to the start once the poster has faded in over it.
        rewind = setTimeout(() => {
          video.currentTime = 0;
          card.style.setProperty('--p', '0');
        }, 400);
      });
    });

    const dialog = document.querySelector('.reel');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    const media = dialog.querySelector('[data-reel-media]');
    const bar = dialog.querySelector('.reel__bar');
    let trigger = null;
    let closing = false;

    // The player for a card: a video file, or a YouTube or Vimeo embed.
    const build = (card) => {
      const d = card.dataset;
      const title = `${d.name || 'Client'} video testimonial`;
      if (d.youtube || d.vimeo) {
        const frame = document.createElement('iframe');
        frame.src = d.youtube
          ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(d.youtube)}?autoplay=1&rel=0&playsinline=1`
          : `https://player.vimeo.com/video/${encodeURIComponent(d.vimeo)}?autoplay=1&dnt=1`;
        frame.title = title;
        frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
        frame.allowFullscreen = true;
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        return { el: frame, ratio: ratioOf(d.ratio, 16 / 9) };
      }
      const video = document.createElement('video');
      const poster = card.querySelector('.reel-card__poster');
      video.src = d.src;
      if (poster) video.poster = poster.currentSrc || poster.src;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute('aria-label', title);
      // Fit the player to the file's own shape once it is known.
      video.addEventListener('loadedmetadata', () => {
        if (!d.ratio && video.videoWidth) dialog.style.setProperty('--r', String(video.videoWidth / video.videoHeight));
      });
      return { el: video, ratio: ratioOf(d.ratio, 4 / 5) };
    };

    const flipTo = (el) => {
      const from = el && el.getBoundingClientRect();
      const to = media.getBoundingClientRect();
      if (!from || !from.width || !to.width) return null;
      return `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    };

    function open(card) {
      if (dialog.open) return;
      trigger = card;
      closing = false;
      const preview = card.querySelector('.reel-card__preview');
      if (preview) preview.pause();
      const { el, ratio } = build(card);
      dialog.style.setProperty('--r', String(ratio));
      dialog.querySelector('#reel-name').textContent = card.dataset.name || '';
      dialog.querySelector('[data-reel-role]').textContent = card.dataset.role || '';
      media.replaceChildren(el);
      dialog.classList.remove('is-closing');
      dialog.showModal();
      root.classList.add('reel-open');
      if (lenis) lenis.stop();

      // Grow out of the card that was clicked.
      const start = !reduced && flipTo(card);
      if (start) {
        media.animate([{ transform: start }, { transform: 'none' }], { duration: 680, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        bar.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 280, easing: 'ease-out', fill: 'backwards' });
      }
    }

    function close() {
      if (!dialog.open || closing) return;
      closing = true;
      dialog.classList.add('is-closing');
      const playing = media.querySelector('video');
      if (playing) playing.pause();
      // Shrink back into the card if it is still on screen, otherwise fade.
      const r = trigger && trigger.getBoundingClientRect();
      const visible = r && r.bottom > 0 && r.top < window.innerHeight;
      const end = !reduced && visible && flipTo(trigger);
      const anim = end
        ? media.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 1, offset: 0.8 }, { transform: end, opacity: 0 }], { duration: 480, easing: 'cubic-bezier(0.7, 0, 0.84, 0)', fill: 'forwards' })
        : media.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.98)' }], { duration: reduced ? 1 : 260, fill: 'forwards' });
      bar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      anim.finished.then(() => dialog.close());
    }

    // Runs however the dialog closes. Removing the player stops the sound.
    dialog.addEventListener('close', () => {
      media.getAnimations().forEach((a) => a.cancel());
      bar.getAnimations().forEach((a) => a.cancel());
      media.replaceChildren();
      dialog.classList.remove('is-closing');
      root.classList.remove('reel-open');
      if (lenis) lenis.start();
      if (trigger) trigger.focus({ preventScroll: true });
      closing = false;
    });

    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      close();
    });
    dialog.querySelector('[data-reel-close]').addEventListener('click', close);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) close();
    });
    cards.forEach((card) => card.addEventListener('click', () => open(card)));
  }

  /* The brief: written or as a voice note, then a call */

  function initBrief() {
    const box = document.querySelector('.brief');
    if (!box) return;
    const form = box.querySelector('.brief__form');
    const done = box.querySelector('.brief__done');
    const status = box.querySelector('.brief__status');
    const submit = form.querySelector('[type="submit"]');
    const submitLabel = submit.querySelector('[data-label]') || submit;
    const steps = box.querySelectorAll('.brief__progress li');
    const MAX_SECONDS = 300;
    const MAX_BYTES = 20 * 1024 * 1024;
    const email = 'hello@pixelsandco.in';

    const mode = () => form.querySelector('[name="mode"]:checked').value;
    const errorFor = (name) => form.querySelector(`[data-error="${name}"]`);
    const setError = (name, text) => {
      const slot = errorFor(name);
      if (slot) slot.textContent = text || '';
      const input = form.querySelector(`[name="${name}"]`);
      if (input) input.setAttribute('aria-invalid', text ? 'true' : 'false');
    };

    // Write it, or say it.
    form.querySelectorAll('[name="mode"]').forEach((radio) =>
      radio.addEventListener('change', () => {
        form.querySelectorAll('[data-panel]').forEach((panel) => (panel.hidden = panel.dataset.panel !== mode()));
      })
    );

    /* Voice note: record in the browser, or upload a file */
    const rec = form.querySelector('[data-rec]');
    const toggle = form.querySelector('[data-rec-toggle]');
    const toggleText = toggle.querySelector('span');
    const time = form.querySelector('[data-rec-time]');
    const bars = [...form.querySelectorAll('.rec__meter i')];
    const take = form.querySelector('[data-rec-take]');
    const player = form.querySelector('[data-rec-audio]');
    const fileName = form.querySelector('[data-rec-name]');
    const alt = form.querySelector('[data-rec-alt]');
    const fileInput = form.querySelector('[data-rec-file]');
    let recorder = null;
    let stream = null;
    let audioCtx = null;
    let raf = 0;
    let ticker = 0;
    let audio = null; // the recorded or uploaded File
    let starting = false;
    let url = '';

    const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const pickType = () =>
      ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(
        (t) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)
      ) || '';

    player.addEventListener('loadedmetadata', () => {
      if (player.duration !== Infinity) return;
      player.addEventListener('durationchange', () => (player.currentTime = 0), { once: true });
      player.currentTime = 1e9;
    });

    const showTake = (file, label) => {
      audio = file;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(file);
      player.src = url;
      fileName.textContent = label || '';
      rec.hidden = true;
      alt.hidden = true;
      take.hidden = false;
      setError('audio', '');
      recount();
    };

    const resetTake = () => {
      audio = null;
      if (url) URL.revokeObjectURL(url);
      url = '';
      player.removeAttribute('src');
      player.load();
      fileInput.value = '';
      take.hidden = true;
      rec.hidden = false;
      alt.hidden = false;
      time.textContent = '0:00';
    };

    const stopMeter = () => {
      cancelAnimationFrame(raf);
      clearInterval(ticker);
      bars.forEach((b) => b.style.removeProperty('--l'));
      if (audioCtx) audioCtx.close().catch(() => {});
      audioCtx = null;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    };

    async function startRecording() {
      if (starting) return;
      setError('audio', '');
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
        setError('audio', 'This browser can’t record audio. Upload a voice note from your phone instead.');
        return;
      }
      starting = true;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        setError('audio', 'We couldn’t use your microphone. Allow microphone access in your browser, or upload an audio file instead.');
        return;
      } finally {
        starting = false;
      }
      const type = pickType();
      const chunks = [];
      // Speech needs far less than music: 64 kbps keeps five minutes near 2.4 MB, so it sends quickly.
      recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 64000 });
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        const kind = (recorder.mimeType || type || 'audio/webm').split(';')[0];
        const ext = kind.includes('mp4') ? 'm4a' : kind.includes('ogg') ? 'ogg' : 'webm';
        recorder = null;
        stopMeter();
        rec.classList.remove('is-recording');
        toggleText.textContent = 'Start recording';
        if (chunks.length) showTake(new File(chunks, `voice-brief.${ext}`, { type: kind }), '');
      };
      recorder.start(1000);
      rec.classList.add('is-recording');
      toggleText.textContent = 'Stop recording';

      // The bars follow the voice.
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        audioCtx = new AC();
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        audioCtx.createMediaStreamSource(stream).connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const draw = () => {
          analyser.getByteFrequencyData(data);
          const step = Math.floor(data.length / bars.length) || 1;
          bars.forEach((b, i) => b.style.setProperty('--l', String(Math.max(0.12, Math.min(1, data[i * step] / 200)))));
          raf = requestAnimationFrame(draw);
        };
        draw();
      }
      const t0 = Date.now();
      ticker = setInterval(() => {
        const s = (Date.now() - t0) / 1000;
        time.textContent = clock(s);
        if (s >= MAX_SECONDS && recorder) recorder.stop();
      }, 250);
    }

    toggle.addEventListener('click', () => {
      if (recorder && recorder.state === 'recording') recorder.stop();
      else startRecording();
    });
    form.querySelector('[data-rec-redo]').addEventListener('click', resetTake);
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith('audio/')) {
        fileInput.value = '';
        setError('audio', 'That file isn’t audio. Choose a voice note or audio recording.');
        return;
      }
      if (file.size > MAX_BYTES) {
        fileInput.value = '';
        setError('audio', 'That file is over 20 MB. Send a shorter recording, or write your brief instead.');
        return;
      }
      const mb = file.size / (1024 * 1024);
      showTake(file, `${file.name}, ${mb < 1 ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : mb.toFixed(1) + ' MB'}`);
    });

    /* Checking and sending */
    const value = (name) => (form.elements[name] ? String(form.elements[name].value || '').trim() : '');

    function check() {
      const problems = [];
      const flag = (name, text) => {
        setError(name, text);
        if (text) problems.push(name);
      };
      if (mode() === 'text') {
        flag('message', value('message').length >= 10 ? '' : 'Tell us a little about what you’d like to fix or build.');
        setError('audio', '');
      } else {
        setError('message', '');
        if (recorder) flag('audio', 'Stop the recording first, then send.');
        else flag('audio', audio ? '' : 'Record a voice note or upload an audio file.');
      }
      flag('name', value('name') ? '' : 'Tell us your name.');
      flag('company', value('company') ? '' : 'Tell us your company’s name.');
      flag('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email')) ? '' : 'Enter an email address, like name@company.com.');
      flag('phone', value('phone').replace(/\D/g, '').length >= 8 ? '' : 'Enter a phone number we can call or WhatsApp.');
      return problems;
    }

    // Fix-as-you-go: an error clears as soon as the field is corrected.
    const recount = () => {
      if (!status.classList.contains('is-error')) return;
      const left = [...form.querySelectorAll('.field__error')].filter((el) => el.textContent && el.offsetParent).length;
      status.textContent = left ? (left === 1 ? 'One thing to fix above.' : `${left} things to fix above.`) : '';
      if (!left) status.classList.remove('is-error');
    };
    form.addEventListener('input', (e) => {
      const name = e.target.name;
      if (name && errorFor(name) && errorFor(name).textContent) setError(name, '');
      recount();
    });
    form.addEventListener('change', recount);

    const local = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);

    // The voice note travels as base64 text inside the brief, which Google Apps Script reads reliably.
    const toBase64 = (file) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });

    /*
     * Sends the brief to data-endpoint: the Google Sheets web app in setup/brief-to-google-sheets.gs.
     * It goes as JSON in a plain-text body, which needs no CORS preflight, and the reply says whether it was saved.
     */
    async function send(brief) {
      const endpoint = box.dataset.endpoint;
      if (endpoint) {
        const body = { ...brief };
        if (brief.mode === 'voice') body.audio = { name: audio.name, type: audio.type || 'audio/webm', data: await toBase64(audio) };
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
        const reply = await res.json().catch(() => null);
        if (!res.ok || !reply || !reply.ok) throw new Error((reply && reply.error) || `HTTP ${res.status}`);
        return;
      }
      if (local) {
        // Not connected yet: show the flow without sending anything.
        console.info('[brief] No data-endpoint set, so nothing was sent.', { ...brief, ...(brief.mode === 'voice' && { audio: `${audio.name} (${audio.size} bytes)` }) });
        await new Promise((r) => setTimeout(r, 700));
        return;
      }
      // Live but not connected: a written brief can still go by email.
      if (brief.mode === 'text') {
        const body = `${brief.message}\n\n${brief.name}, ${brief.company}\n${brief.email} | ${brief.phone}${brief.scale ? `\nScale: ${brief.scale}` : ''}`;
        window.location.href = `mailto:${email}?subject=${encodeURIComponent(`Brief from ${brief.company}`)}&body=${encodeURIComponent(body)}`;
        return;
      }
      throw new Error('not-connected');
    }

    function finish() {
      const first = value('name').split(/\s+/)[0];
      done.querySelector('[data-done-name]').textContent = first ? `, ${first}` : '';
      const link = done.querySelector('[data-booking-link]');
      const booking = box.dataset.booking;
      if (booking) {
        const u = new URL(booking, location.href);
        u.searchParams.set('name', value('name'));
        u.searchParams.set('email', value('email'));
        link.href = u.toString();
        link.hidden = false;
      } else {
        const fallback = done.querySelector('[data-booking-fallback]');
        if (fallback) fallback.hidden = false;
      }
      steps[0].classList.remove('is-current');
      steps[0].classList.add('is-done');
      steps[0].removeAttribute('aria-current');
      steps[1].classList.add('is-current');
      steps[1].setAttribute('aria-current', 'step');
      form.hidden = true;
      done.hidden = false;
      if (!reduced) done.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      done.querySelector('h3').focus({ preventScroll: true });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      status.classList.remove('is-error');
      status.textContent = '';
      const problems = check();
      if (problems.length) {
        const first = problems[0] === 'audio' ? toggle : form.elements[problems[0]];
        if (first) first.focus();
        status.classList.add('is-error');
        status.textContent = problems.length === 1 ? 'One thing to fix above.' : `${problems.length} things to fix above.`;
        return;
      }
      const brief = { mode: mode(), website: value('website') };
      ['name', 'company', 'email', 'phone', 'scale'].forEach((k) => (brief[k] = value(k)));
      if (brief.mode === 'text') brief.message = value('message');

      submit.disabled = true;
      submitLabel.textContent = 'Sending…';
      try {
        await send(brief);
        finish();
      } catch (err) {
        status.classList.add('is-error');
        status.textContent =
          err.message === 'not-connected'
            ? 'Voice notes can’t be sent from here yet. Write your brief instead.'
            : 'Your brief didn’t send. Check your connection and try again.';
      } finally {
        submit.disabled = false;
        submitLabel.textContent = 'Send brief';
      }
    });
  }

  /* Atmosphere: the grid's pixels light up around the cursor */

  function initAtmos() {
    const layer = document.querySelector('.atmos');
    const spot = layer && layer.querySelector('.atmos__spot');
    if (!spot || reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const half = spot.offsetWidth / 2;
    let x = -1000;
    let y = -1000;
    let tx = x;
    let ty = y;
    let raf = 0;
    const tick = () => {
      x += (tx - x) * 0.14;
      y += (ty - y) * 0.14;
      const left = x - half;
      const top = y - half;
      spot.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      // Keep the lit pixels on the same grid as the faint ones.
      spot.style.backgroundPosition = `${-left}px ${-top}px, 0 0`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0;
    };
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        tx = e.clientX;
        ty = e.clientY;
        if (x < -900) {
          x = tx;
          y = ty;
        }
        layer.classList.add('is-lit');
        if (!raf) raf = requestAnimationFrame(tick);
      },
      { passive: true }
    );
    document.documentElement.addEventListener('pointerleave', () => layer.classList.remove('is-lit'));
  }

  /* Wiring */

  document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = new Date().getFullYear()));
  initNav();
  initRise();
  initBand();
  initWork();
  initBuild();
  initDemos();
  initReels();
  initBrief();
  initMagnets();
  initButtonLight();
  afterIntro(() => {
    initScroll();
    initCursor();
    initAtmos();
  });
})();
