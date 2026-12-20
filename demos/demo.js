/*
 * Shared by the product demos. When a demo runs inside the Pixels&Co site it
 * tells the site which page is showing and asks it to close on Escape. It also
 * gives each demo toasts and a few small helpers.
 */
(function () {
  'use strict';

  const framed = window.parent !== window;
  const send = (message) => {
    if (framed) window.parent.postMessage({ source: 'pixels-demo', ...message }, '*');
  };

  // Escape closes the demo, unless a dialog inside the demo is open (Escape closes that first).
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (document.querySelector('dialog[open], [data-modal]:not([hidden])')) return;
    send({ action: 'close' });
  });

  let toastEl = null;
  let toastTimer = 0;

  window.Demo = {
    $: (selector, el = document) => el.querySelector(selector),
    $$: (selector, el = document) => [...el.querySelectorAll(selector)],
    mobile: window.matchMedia('(max-width: 720px)'),
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,

    // Shows the page's address in the site's browser bar.
    route(path) {
      send({ action: 'route', path });
    },

    toast(text) {
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'toast';
        toastEl.setAttribute('role', 'status');
        document.body.append(toastEl);
      }
      toastEl.textContent = text;
      toastEl.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2800);
    },

    escape(text) {
      return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    },

    // A repeatable random number generator, so sample data is the same on every visit.
    seeded(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    daysFrom(days, base = new Date()) {
      const d = new Date(base);
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() + days);
      return d;
    },
  };
})();
