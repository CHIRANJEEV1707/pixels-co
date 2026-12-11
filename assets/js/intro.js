/*
 * Intro: the Pixels&Co mark assembles like a sliding-tile puzzle, the wordmark
 * slides out from behind it, and the lockup lands on the nav brand while the
 * homepage fades in. Every tile has one Web Animations track, so skipping is
 * just finishing them all.
 *
 * Browsers only allow sound after the visitor clicks, taps or presses a key, so
 * the intro opens on a start screen: a wall of black tiles that catches a blue,
 * pixelated light under the cursor. A click collapses the wall from the logo's
 * centre outward, and the tile over the seed shrinks into the seed itself.
 */
(function () {
  'use strict';

  const root = document.documentElement;
  const intro = document.querySelector('.intro');
  // The inline script in <head> sets intro-on unless the visitor prefers reduced motion.
  if (!intro || !root.classList.contains('intro-on')) return;

  const SEED = { at: 150, duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' };
  const GATE_AT = 690; // the seed has grown; the first wave starts at 700
  const WAVES = [700, 1200, 1700];
  const SLIDE = 460;
  const SLIDE_EASE = 'cubic-bezier(.83,0,.17,1)';
  const ROUND = { at: 1850, duration: 650, easing: 'cubic-bezier(.65,0,.35,1)' };
  const MELT = { at: 1950, duration: 700 };
  const WORD = { at: 2350, duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' };
  const HANDOFF = { at: 3750, duration: 1000, easing: 'cubic-bezier(.65,0,.35,1)' };
  const REVEAL = { after: 450, stagger: 70, duration: 900, easing: 'cubic-bezier(.16,1,.3,1)' };

  // The start screen's wall. Rings are counted outward from the tile over the seed.
  const WALL = {
    gap: 2, // px of black joint between tiles
    reach: 3.2, // radius of the cursor's light, in tiles
    rise: 0.35, // how quickly a tile lights up, per frame
    fade: 0.045, // how slowly it lets go: the trail the cursor leaves
    drift: 3000, // ms without movement before the light starts wandering on its own
    build: { step: 36, tile: 460 }, // ms between rings, ms per tile, as the wall goes up
    // ms between rings, ms a tile lights before dropping, ms to drop, and how bright it gets:
    // a band of blue that travels outward with the tiles behind it gone.
    fall: { step: 46, flash: 90, drop: 340, light: 0.75 },
    // The 3D wall: how far lit tiles rise toward you (in tiles), how far they turn
    // to face the light (radians), and how quickly they rise and settle back.
    lift: { height: 0.5, tilt: 0.3, rise: 0.22, settle: 0.05 },
    wait: 1200, // ms the start screen may wait for the 3D wall before using the flat one
  };

  // Cell (column, row) and the tile each one slides out from under.
  const TILES = {
    G: [1, 2, null],
    F: [0, 2, 'G'],
    J: [1, 3, 'G'],
    C: [1, 1, 'G'],
    H: [2, 2, 'G'],
    I: [0, 3, 'F'],
    A: [1, 0, 'C'],
    D: [2, 1, 'H'],
    B: [2, 0, 'D'],
    E: [3, 1, 'D'],
  };

  // assets/img/pixelsco-logo.png measured in its own pixels: the mark's 4×4 tile
  // grid (its cells are slightly taller than wide) and where the separate
  // divider-and-wordmark image begins.
  const LOGO = { w: 784, h: 192, grid: { x: 15.31, y: 8.67, w: 152.96, h: 163.32 }, word: { x: 203, w: 581 } };

  const fly = intro.querySelector('.intro__fly');
  const lockup = intro.querySelector('.intro__lockup');
  const mark = intro.querySelector('.intro__mark');
  const word = intro.querySelector('.intro__word');
  const startButton = intro.querySelector('.gate__start');
  const navLogo = document.querySelector('.brand-logo');
  const page = ['.skip', '.nav', '#menu', '#main', '.footer'].map((s) => document.querySelector(s)).filter(Boolean);
  const canHover = window.matchMedia('(hover: hover)').matches;
  const tile = (id) => mark.querySelector(`[data-tile="${id}"]`);

  // The start screen's wall: in 3D once three.js has loaded (see the import map
  // in index.html), otherwise flat. Both answer to the same calls.
  const flatWall = createWall(intro.querySelector('.wall'));
  const deepWall = Promise.all([import('three'), import('three/addons/geometries/RoundedBoxGeometry.js')])
    .then(([three, rounded]) => createDeepWall(three, rounded.RoundedBoxGeometry))
    .catch(() => null);
  const wall = (() => {
    let active = flatWall;
    return {
      use(w) {
        active = w;
      },
      raise: (rect) => active.raise(rect),
      collapse: () => active.collapse(),
      press: (on) => active.press(on),
      point: (x, y) => active.point(x, y),
      resize: (rect) => active.resize(rect),
      remove: () => active.remove(),
    };
  })();

  let phase = 'idle'; // seed → gate → assemble → handoff → idle
  let anims = [];
  let clock = null;
  let gateStop = null;
  let resumeTimer = 0;
  let sound = null;

  function chain(id) {
    const path = [id];
    while (TILES[path[0]][2]) path.unshift(TILES[path[0]][2]);
    return path;
  }

  // One track per tile: stacked under the seed, riding along with each
  // ancestor's slide, then making its own one-cell slide.
  function track(id) {
    const [col, row] = TILES[id];
    const path = chain(id);
    const depth = path.length - 1;
    const end = WAVES[depth - 1] + SLIDE;
    const at = (cell) => {
      const [c, r] = TILES[cell];
      return `translate(${(c - col) * 100}%, ${(r - row) * 100}%)`;
    };
    // A tile stays transparent while it rides under its parent: an exactly
    // covered tile would only show as an anti-aliased fringe around the parent.
    // Stationary segments step, so it switches on the moment its own slide starts.
    const frames = [{ offset: 0, transform: at('G'), opacity: 0, easing: 'steps(1, end)' }];
    for (let d = 1; d <= depth; d++) {
      const start = WAVES[d - 1];
      const own = d === depth ? 1 : 0;
      frames.push({ offset: start / end, transform: at(path[d - 1]), opacity: own, easing: SLIDE_EASE });
      frames.push({ offset: (start + SLIDE) / end, transform: at(path[d]), opacity: own, easing: 'steps(1, end)' });
    }
    return tile(id).animate(frames, { duration: end, fill: 'both' });
  }

  // Lays the intro lockup out as the logo image at scale s, with the animated
  // mark on the image's tile grid, so it can land exactly on the nav logo.
  function size() {
    const short = Math.min(window.innerWidth, window.innerHeight);
    const markHeight = Math.min(150, Math.max(96, short * 0.2));
    const s = Math.min(markHeight / LOGO.grid.h, (window.innerWidth * 0.86) / LOGO.w);
    const px = (v) => `${v * s}px`;
    Object.assign(lockup.style, { width: px(LOGO.w), height: px(LOGO.h) });
    Object.assign(mark.style, { left: px(LOGO.grid.x), top: px(LOGO.grid.y), width: px(LOGO.grid.w), height: px(LOGO.grid.h) });
    Object.assign(word.style, { left: px(LOGO.word.x), width: px(LOGO.word.w) });
    intro.style.setProperty('--mark-h', px(LOGO.grid.h));
    return s;
  }

  // Keep keyboard focus and screen readers on the intro until the page is shown.
  function setInert(on) {
    page.forEach((el) => {
      el.inert = on;
    });
  }

  function run() {
    root.classList.add('intro-running');
    setInert(true);
    window.scrollTo(0, 0);

    const s = size();
    // Until the wordmark arrives, the mark itself sits at the centre of the screen.
    const centreX = (LOGO.w / 2 - (LOGO.grid.x + LOGO.grid.w / 2)) * s;
    const centreY = (LOGO.h / 2 - (LOGO.grid.y + LOGO.grid.h / 2)) * s;
    const list = [];

    list.push(
      tile('G').animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
        delay: SEED.at,
        duration: SEED.duration,
        easing: SEED.easing,
        fill: 'both',
      })
    );
    list.push(
      tile('G')
        .querySelector('.tile__ink')
        .animate([{ opacity: 1 }, { opacity: 0 }], { delay: WAVES[0], duration: 520, fill: 'both' })
    );
    Object.keys(TILES).forEach((id) => {
      if (id !== 'G') list.push(track(id));
    });

    // An ellipse, since the logo's cells are slightly taller than wide.
    list.push(
      tile('I')
        .querySelector('.tile__round')
        .animate([{ clipPath: 'ellipse(142% 142% at 100% 100%)' }, { clipPath: 'ellipse(100% 100% at 100% 100%)' }], {
          delay: ROUND.at,
          duration: ROUND.duration,
          easing: ROUND.easing,
          fill: 'both',
        })
    );

    // Pixels melting into light: A and J arrive solid, then only their glow remains.
    mark.querySelectorAll('.tile__solid').forEach((el) => {
      list.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { delay: MELT.at, duration: MELT.duration, fill: 'both' }));
    });

    const wordTiming = { delay: WORD.at, duration: WORD.duration, easing: WORD.easing, fill: 'both' };
    list.push(
      word.animate(
        [
          { clipPath: 'inset(0 100% 0 0)', transform: `translateX(${-40 * s}px)` },
          { clipPath: 'inset(0 0 0 0)', transform: 'translateX(0)' },
        ],
        wordTiming
      )
    );
    // Keep the lockup centred while the wordmark grows out of the mark.
    list.push(
      lockup.animate(
        [{ transform: `translate(${centreX}px, ${centreY}px)` }, { transform: `translate(0, ${centreY}px)` }],
        wordTiming
      )
    );

    clock = intro.animate([], { duration: HANDOFF.at });
    list.push(clock);
    anims = list;
    clock.finished.then(handoff).catch(() => {});

    phase = 'seed';
    gateStop = intro.animate([], { duration: GATE_AT });
    gateStop.finished.then(openGate).catch(() => {});
  }

  function openGate() {
    if (phase !== 'seed') return;
    phase = 'gate';
    anims.forEach((a) => {
      a.pause();
      a.currentTime = GATE_AT;
    });
    // The seed holds on cream until the 3D wall is ready, or briefly at most.
    Promise.race([deepWall, new Promise((resolve) => setTimeout(resolve, WALL.wait))]).then((deep) => {
      if (phase !== 'gate') return;
      wall.use(deep || flatWall);
      intro.classList.add('is-gate');
      wall.raise(tile('G').getBoundingClientRect());
    });
  }

  function start() {
    if (phase !== 'seed' && phase !== 'gate') return;
    phase = 'assemble';
    gateStop.cancel();
    intro.classList.remove('is-gate');
    // This runs inside the visitor's click or key press, so audio is allowed to start.
    sound = createSound();

    const go = () => {
      wall.remove();
      // A skip during the collapse has already finished everything; play() would rewind it.
      anims.forEach((a) => {
        if (a.playState === 'paused') a.play();
      });
      if (sound) sound.sync();
    };
    const falling = wall.collapse();
    if (!falling) return go();
    if (sound) sound.cascade(falling.rings);
    resumeTimer = setTimeout(go, falling.duration);
  }

  function skip() {
    if (phase !== 'assemble') return;
    clearTimeout(resumeTimer);
    wall.remove();
    if (sound) sound.skip();
    // Finishing the clock as well starts the handoff on the next microtask.
    anims.forEach((a) => a.finish());
  }

  function handoff() {
    if (phase !== 'assemble') return;
    phase = 'handoff';
    intro.classList.add('is-handoff');
    setInert(false);

    // Land the intro mark exactly on the nav logo's tile grid, measured from the scaling origin.
    const box = fly.getBoundingClientRect();
    const from = mark.getBoundingClientRect();
    const logo = navLogo.getBoundingClientRect();
    const k = logo.width / LOGO.w;
    const to = { left: logo.left + LOGO.grid.x * k, top: logo.top + LOGO.grid.y * k, width: LOGO.grid.w * k };
    const s = to.width / from.width;
    const dx = to.left - box.left - (from.left - box.left) * s;
    const dy = to.top - box.top - (from.top - box.top) * s;

    const flight = fly.animate(
      [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }],
      { duration: HANDOFF.duration, easing: HANDOFF.easing, fill: 'forwards' }
    );
    anims.push(flight);
    reveal();

    flight.finished
      .then(() => {
        root.classList.remove('intro-hide-brand');
        const fade = intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
        anims.push(fade);
        return fade.finished;
      })
      .then(done)
      .catch(() => {});
  }

  function reveal() {
    const items = [...document.querySelectorAll('[data-reveal]')]
      .filter((el) => el.getClientRects().length)
      .sort((a, b) => Number(a.dataset.reveal) - Number(b.dataset.reveal));
    const list = items.map((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { delay: REVEAL.after + i * REVEAL.stagger, duration: REVEAL.duration, easing: REVEAL.easing, fill: 'both' }
      )
    );
    // The animations hold the hidden state through their delays, so the class can go now.
    root.classList.remove('intro-hide-content');
    Promise.all(list.map((a) => a.finished))
      .then(() => list.forEach((a) => a.cancel()))
      .catch(() => {});
  }

  function done() {
    phase = 'idle';
    anims.forEach((a) => a.cancel());
    anims = [];
    wall.remove();
    intro.classList.remove('is-handoff');
    root.classList.remove('intro-on', 'intro-running');
    if (sound) sound.release();
    sound = null;
  }

  /*
   * The start screen's wall of tiles, drawn on one canvas. raise() builds it
   * outward from the tile over the seed; collapse() drops it the same way and
   * shrinks that tile onto the seed, then reports how long that takes.
   */
  function createWall(canvas) {
    const ctx = canvas.getContext('2d');
    const light = { x: 0, y: 0, tx: 0, ty: 0, live: false, movedAt: -Infinity };
    let W = 0;
    let H = 0;
    let C = 0;
    let tiles = [];
    let lastRing = 0;
    let seed = null;
    let mode = 'off'; // up, idle, falling, off
    let startedAt = 0;
    let fallEnd = 0;
    let press = 0;
    let pressed = false;
    let raf = 0;

    const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const easeIn = (t) => t * t * t;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    function layout(seedRect) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      C = Math.round(Math.min(112, Math.max(56, Math.min(W, H) / 7.5)));
      seed = { x: seedRect.left, y: seedRect.top, w: seedRect.width, h: seedRect.height };
      const ax = seed.x + seed.w / 2;
      const ay = seed.y + seed.h / 2;
      tiles = [];
      for (let j = -Math.ceil((ay + C) / C); j <= Math.ceil((H - ay + C) / C); j++) {
        for (let i = -Math.ceil((ax + C) / C); i <= Math.ceil((W - ax + C) / C); i++) {
          if (i === 0 && j === 0) continue;
          tiles.push({ x: ax + i * C, y: ay + j * C, ring: Math.hypot(i, j), jitter: Math.random(), glow: 0, k: 0, k0: 0 });
        }
      }
      lastRing = tiles.reduce((m, tl) => Math.max(m, tl.ring), 0);
      light.x = light.tx = W / 2;
      light.y = light.ty = H / 2;
      // The prompt sits centred under the tile over the seed.
      intro.style.setProperty('--gate-x', `${ax}px`);
      intro.style.setProperty('--gate-y', `${ay + C / 2 + 30}px`);
    }

    // A black joint, then the glass face, its top edge catching a little light,
    // and over it the logo's blue gradient as far as the tile is lit.
    function drawTile(cx, cy, size, glow) {
      const half = size / 2;
      ctx.fillStyle = '#000';
      ctx.fillRect(cx - half, cy - half, size, size);
      const g = WALL.gap * (size / C);
      const x = cx - half + g / 2;
      const y = cy - half + g / 2;
      const s = size - g;
      if (s <= 0) return;
      ctx.fillStyle = '#0b0b13';
      ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x, y, s, 1);
      if (glow > 0.01) {
        const grad = ctx.createLinearGradient(x, y, x + s, y + s);
        grad.addColorStop(0, '#2cb9ff');
        grad.addColorStop(1, '#0032ff');
        ctx.globalAlpha = glow > 1 ? 1 : glow;
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, s, s);
        ctx.globalAlpha = 1;
      }
    }

    function frame(now) {
      const t = now - startedAt;
      ctx.clearRect(0, 0, W, H);

      // The light follows the cursor, or wanders slowly when nobody is pointing.
      if (!light.live || now - light.movedAt > WALL.drift) {
        light.tx = W / 2 + W * 0.3 * Math.sin(now * 0.00029);
        light.ty = H / 2 + H * 0.26 * Math.sin(now * 0.00041 + 1.3);
      }
      light.x += (light.tx - light.x) * 0.12;
      light.y += (light.ty - light.y) * 0.12;
      const reach = WALL.reach * C;

      for (const tl of tiles) {
        let flash = 0;
        if (mode === 'up') {
          // Each tile arrives with a flash of blue that trails outward behind the ring.
          const p = clamp((t - tl.ring * WALL.build.step - tl.jitter * 40) / WALL.build.tile);
          tl.k = easeOut(p);
          if (p > 0 && p < 1) flash = 0.8 * (1 - p);
        } else if (mode === 'falling') {
          const p = t - (tl.ring * WALL.fall.step + tl.jitter * 50);
          if (p >= 0) {
            flash = WALL.fall.light;
            tl.k = tl.k0 * (1 - easeIn(clamp((p - WALL.fall.flash) / WALL.fall.drop)));
          }
        }
        const d = Math.hypot(tl.x - light.x, tl.y - light.y);
        const lit = Math.max(0, 1 - d / reach);
        const goal = Math.max(lit * lit * 0.9, flash);
        tl.glow += (goal - tl.glow) * (goal > tl.glow ? WALL.rise : WALL.fade);
        if (tl.k > 0.002) drawTile(tl.x, tl.y, C * tl.k, tl.glow);
      }

      // The tile over the seed: it rises first, gives under a press, and on the
      // way down shrinks into the seed, flat ink like the seed itself.
      press += ((pressed ? 1 : 0) - press) * 0.3;
      const cx = seed.x + seed.w / 2;
      const cy = seed.y + seed.h / 2;
      if (mode === 'falling') {
        // Full cell size, joint included, so no gap opens around it as its neighbours go.
        const q = easeInOut(clamp(t / fallEnd));
        const w = C * (1 - q) + seed.w * q;
        const h = C * (1 - q) + seed.h * q;
        ctx.fillStyle = '#05050d';
        ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
        if (t >= fallEnd) {
          mode = 'off';
          return;
        }
      } else {
        const k = mode === 'up' ? easeOut(clamp(t / WALL.build.tile)) : 1;
        drawTile(cx, cy, C * k, 0);
        // A press sinks the face into its joint.
        if (press > 0.01) {
          const s = (C - WALL.gap) * k;
          const inset = s * 0.05 * press;
          ctx.fillStyle = '#000';
          ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
          ctx.fillStyle = '#0b0b13';
          ctx.fillRect(cx - s / 2 + inset, cy - s / 2 + inset, s - 2 * inset, s - 2 * inset);
        }
        if (mode === 'up' && t > lastRing * WALL.build.step + 40 + WALL.build.tile) mode = 'idle';
      }
      raf = requestAnimationFrame(frame);
    }

    return {
      raise(seedRect) {
        layout(seedRect);
        canvas.hidden = false;
        mode = 'up';
        startedAt = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      // Returns the collapse's length and the moment each ring drops, or null if the wall isn't up.
      collapse() {
        if (mode !== 'up' && mode !== 'idle') return null;
        tiles.forEach((tl) => {
          tl.k0 = tl.k;
        });
        const last = Math.ceil(lastRing);
        fallEnd = last * WALL.fall.step + 50 + WALL.fall.flash + WALL.fall.drop;
        mode = 'falling';
        pressed = false;
        startedAt = performance.now();
        const rings = [];
        for (let r = 1; r <= last; r++) rings.push((r * WALL.fall.step + WALL.fall.flash) / 1000);
        return { duration: fallEnd, rings };
      },
      press(on) {
        pressed = on;
      },
      point(x, y) {
        light.tx = x;
        light.ty = y;
        light.live = true;
        light.movedAt = performance.now();
      },
      resize(seedRect) {
        if (mode !== 'up' && mode !== 'idle') return;
        layout(seedRect);
        tiles.forEach((tl) => {
          tl.k = 1;
        });
        mode = 'idle';
      },
      remove() {
        mode = 'off';
        cancelAnimationFrame(raf);
        canvas.hidden = true;
      },
    };
  }

  /*
   * The same wall in 3D: glass tiles with black joints behind them. Tiles near
   * the light rise toward you and turn to face it, then settle back slowly, so
   * the cursor (or the drifting light) leaves a wake of lifted, lit tiles.
   * World units are CSS pixels, and the tiles' front faces sit on the plane the
   * camera sees at true size, so the tile over the seed lands exactly on it.
   */
  function createDeepWall(THREE, RoundedBoxGeometry) {
    const canvas = document.createElement('canvas');
    canvas.className = 'wall';
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');
    intro.querySelector('.wall').after(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    // No tone mapping: its toe crushes the glass (#0b0b13) into the black joints,
    // and the colours here are already in range, as on the flat wall.
    renderer.toneMapping = THREE.NoToneMapping;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);

    // A dark studio: black, with softboxes high above and off to the side. A tile
    // facing the viewer mirrors only the black, so it stays dark glass; its rounded
    // edges, and the faces of tiles tilting up toward the light, catch long soft
    // highlights instead of a point light's pinprick.
    scene.environment = (() => {
      const studio = new THREE.Scene();
      studio.background = new THREE.Color('#000000');
      const softbox = (w, h, color, strength, x, y, z) => {
        const panel = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide })
        );
        panel.position.set(x, y, z);
        panel.lookAt(0, 0, 0);
        studio.add(panel);
      };
      softbox(16, 6, '#ffffff', 2.4, -3, 10, 2);
      softbox(4, 14, '#8fc4ff', 1.1, 10, 3, 1);
      softbox(14, 3, '#ffffff', 0.5, 0, -10, 1);
      // Very faint and very large, behind and above the viewer: the faces' glassy sheen.
      softbox(40, 18, '#cfe0ff', 0.09, 0, 7, 12);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const texture = pmrem.fromScene(studio, 0.02).texture;
      pmrem.dispose();
      return texture;
    })();
    // Flat light that shows the glass at its own colour, a shade above the black joints
    // (an ambient of π returns a surface's albedo exactly).
    scene.add(new THREE.AmbientLight('#ffffff', Math.PI));

    const uniforms = { uFace: { value: 100 } };
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#0b0b13',
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.11,
      envMapIntensity: 1,
    });
    // Smoked glass with depth: each tile a touch lighter toward its top. Lit tiles glow
    // from inside in the logo's gradient, pooled at the centre and brighter where the
    // rounded edges turn away from the viewer, the way light gathers inside glass.
    glass.onBeforeCompile = (shader) => {
      shader.uniforms.uFace = uniforms.uFace;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec2 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvLocal = position.xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uFace;\nvarying float vGlow;\nvarying vec2 vLocal;')
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb *= 0.8 + 0.55 * smoothstep(-0.55, 0.5, vLocal.y / uFace);'
        )
        .replace(
          '#include <emissivemap_fragment>',
          [
            '#include <emissivemap_fragment>',
            'vec2 cellUv = vLocal / (0.5 * uFace);',
            'float diag = clamp(0.5 + (cellUv.x - cellUv.y) * 0.25, 0.0, 1.0);',
            'vec3 tint = mix(vec3(0.025, 0.48, 1.0), vec3(0.0, 0.031, 1.0), diag);',
            'float pool = 1.0 - smoothstep(0.0, 1.45, length(cellUv));',
            'float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.0);',
            'totalEmissiveRadiance += tint * vGlow * (0.32 + 0.95 * pool + 1.4 * rim);',
          ].join('\n')
        );
    };
    // Joints are black, except under a lifted, lit tile, where its light leaks into the gap.
    const joint = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    const jointBlack = new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false });
    const leakTint = new THREE.Color(0.012, 0.24, 1);
    const leak = new THREE.Color();
    const seedGlass = glass.clone();
    seedGlass.onBeforeCompile = () => {};
    const seedFlat = new THREE.MeshBasicMaterial({ color: '#05050d', toneMapped: false });

    const light = { x: 0, y: 0, tx: 0, ty: 0, live: false, movedAt: -Infinity };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    let W = 0;
    let H = 0;
    let C = 0;
    let depth = 0;
    let cells = [];
    let lastRing = 0;
    let seed = null;
    let tiles = null;
    let joints = null;
    let seedTile = null;
    let seedJoint = null;
    let glowAttr = null;
    let mode = 'off'; // up, idle, falling, off
    let startedAt = 0;
    let fallEnd = 0;
    let press = 0;
    let pressed = false;
    let raf = 0;

    const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
    const easeOut = (t) => 1 - Math.pow(1 - t, 3);
    const easeIn = (t) => t * t * t;
    const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    // Screen pixels to world: origin at the centre, y up.
    const wx = (x) => x - W / 2;
    const wy = (y) => H / 2 - y;

    function clear() {
      [tiles, joints, seedTile, seedJoint].forEach((mesh) => {
        if (!mesh) return;
        scene.remove(mesh);
        mesh.geometry.dispose();
      });
    }

    function layout(seedRect) {
      W = window.innerWidth;
      H = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(W, H, false);
      camera.aspect = W / H;
      // At this distance the plane z = 0 is seen at exactly one pixel per unit.
      camera.position.set(0, 0, H / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      camera.far = camera.position.z * 3;
      camera.updateProjectionMatrix();

      C = Math.round(Math.min(112, Math.max(56, Math.min(W, H) / 7.5)));
      depth = C * 0.34;
      seed = { x: seedRect.left, y: seedRect.top, w: seedRect.width, h: seedRect.height };
      const ax = seed.x + seed.w / 2;
      const ay = seed.y + seed.h / 2;
      cells = [];
      for (let j = -Math.ceil((ay + C) / C); j <= Math.ceil((H - ay + C) / C); j++) {
        for (let i = -Math.ceil((ax + C) / C); i <= Math.ceil((W - ax + C) / C); i++) {
          if (i === 0 && j === 0) continue;
          cells.push({ x: ax + i * C, y: ay + j * C, ring: Math.hypot(i, j), jitter: Math.random(), glow: 0, lift: 0, k: 0, k0: 0, sink: 0 });
        }
      }
      lastRing = cells.reduce((mx, c) => Math.max(mx, c.ring), 0);
      intro.style.setProperty('--gate-x', `${ax}px`);
      intro.style.setProperty('--gate-y', `${ay + C / 2 + 30}px`);

      clear();
      const face = C - WALL.gap;
      uniforms.uFace.value = face;
      // Generously rounded, smooth bevels: they carry the studio's highlights.
      const box = () => new RoundedBoxGeometry(face, face, depth, 6, Math.min(face * 0.12, 14));
      const tileGeometry = box();
      glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(cells.length), 1);
      glowAttr.setUsage(THREE.DynamicDrawUsage);
      tileGeometry.setAttribute('aGlow', glowAttr);
      tiles = new THREE.InstancedMesh(tileGeometry, glass, cells.length);
      tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Joints sit behind the tiles; a little oversized so perspective leaves no seams.
      joints = new THREE.InstancedMesh(new THREE.PlaneGeometry(C * 1.04, C * 1.04), joint, cells.length);
      joints.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      cells.forEach((cell, i) => joints.setColorAt(i, leak.setRGB(0, 0, 0)));
      joints.instanceColor.setUsage(THREE.DynamicDrawUsage);
      seedTile = new THREE.Mesh(box(), seedGlass);
      seedJoint = new THREE.Mesh(new THREE.PlaneGeometry(C * 1.04, C * 1.04), jointBlack);
      scene.add(joints, seedJoint, tiles, seedTile);
      light.x = light.tx = W / 2;
      light.y = light.ty = H / 2;
    }

    function frame(now) {
      const t = now - startedAt;
      if (!light.live || now - light.movedAt > WALL.drift) {
        light.tx = W / 2 + W * 0.3 * Math.sin(now * 0.00029);
        light.ty = H / 2 + H * 0.26 * Math.sin(now * 0.00041 + 1.3);
      }
      light.x += (light.tx - light.x) * 0.12;
      light.y += (light.ty - light.y) * 0.12;
      const reach = WALL.reach * C;

      cells.forEach((cell, i) => {
        let flash = 0;
        if (mode === 'up') {
          const p = clamp((t - cell.ring * WALL.build.step - cell.jitter * 40) / WALL.build.tile);
          cell.k = easeOut(p);
          if (p > 0 && p < 1) flash = 0.8 * (1 - p);
        } else if (mode === 'falling') {
          const p = t - (cell.ring * WALL.fall.step + cell.jitter * 50);
          if (p >= 0) {
            flash = WALL.fall.light;
            cell.sink = easeIn(clamp((p - WALL.fall.flash) / WALL.fall.drop));
            cell.k = cell.k0 * (1 - cell.sink);
          }
        }
        const dx = light.x - cell.x;
        const dy = cell.y - light.y;
        const near = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
        const lit = near * near;
        const glowGoal = Math.max(lit * 0.9, flash);
        cell.glow += (glowGoal - cell.glow) * (glowGoal > cell.glow ? WALL.rise : WALL.fade);
        cell.lift += (lit - cell.lift) * (lit > cell.lift ? WALL.lift.rise : WALL.lift.settle);
        glowAttr.array[i] = cell.glow;

        // Rise toward the viewer and turn to face the light; falling tiles sink away.
        const turn = cell.lift * WALL.lift.tilt;
        e.set((-dy / reach) * turn, (dx / reach) * turn, 0);
        q.setFromEuler(e);
        const z = -depth / 2 + cell.lift * C * WALL.lift.height - cell.sink * C * 0.35 - (1 - (mode === 'falling' ? 1 : cell.k)) * C * 0.6;
        at.set(wx(cell.x), wy(cell.y), z);
        size.set(cell.k || 0.0001, cell.k || 0.0001, cell.k || 0.0001);
        m.compose(at, q, size);
        tiles.setMatrixAt(i, m);
        // The joint stays put under a lifted tile, leaving a gap its light leaks into,
        // but goes down with a falling one. A leaking joint sits a pixel forward so it
        // wins over the dark neighbours it overlaps.
        const spill = cell.glow * cell.lift;
        at.set(wx(cell.x), wy(cell.y), Math.min(-depth - 2, z - depth / 2 - 2) + (spill > 0.01 ? 1 : 0));
        size.set(cell.k || 0.0001, cell.k || 0.0001, 1);
        m.compose(at, q.identity(), size);
        joints.setMatrixAt(i, m);
        joints.setColorAt(i, leak.copy(leakTint).multiplyScalar(spill * 1.1));
      });
      tiles.instanceMatrix.needsUpdate = true;
      joints.instanceMatrix.needsUpdate = true;
      joints.instanceColor.needsUpdate = true;
      glowAttr.needsUpdate = true;

      // The tile over the seed: rises first, sinks under a press, and on the way
      // down shrinks and flattens into the seed itself.
      press += ((pressed ? 1 : 0) - press) * 0.3;
      const face = C - WALL.gap;
      const sx = seed.x + seed.w / 2;
      const sy = seed.y + seed.h / 2;
      if (mode === 'falling') {
        const k = easeInOut(clamp(t / fallEnd));
        const w = face * (1 - k) + seed.w * k;
        const h = face * (1 - k) + seed.h * k;
        const flat = 1 - k * 0.97;
        seedTile.material = k > 0.92 ? seedFlat : seedGlass;
        seedTile.scale.set(w / face, h / face, flat);
        seedTile.position.set(wx(sx), wy(sy), (-depth / 2) * flat);
        seedJoint.scale.set((C * (1 - k) + seed.w * k) / C, (C * (1 - k) + seed.h * k) / C, 1);
        seedJoint.visible = k < 0.92;
      } else {
        const k = mode === 'up' ? easeOut(clamp(t / WALL.build.tile)) : 1;
        seedTile.material = seedGlass;
        seedTile.scale.set(k || 0.0001, k || 0.0001, k || 0.0001);
        seedTile.position.set(wx(sx), wy(sy), -depth / 2 - press * C * 0.14);
        seedJoint.scale.set(k || 0.0001, k || 0.0001, 1);
        seedJoint.position.set(wx(sx), wy(sy), -depth - 2);
        seedJoint.visible = true;
        if (mode === 'up' && t > lastRing * WALL.build.step + 40 + WALL.build.tile) mode = 'idle';
      }
      renderer.render(scene, camera);

      if (mode === 'falling' && t >= fallEnd) {
        mode = 'off';
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    return {
      raise(seedRect) {
        layout(seedRect);
        canvas.hidden = false;
        mode = 'up';
        startedAt = performance.now();
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
      },
      // Returns the collapse's length and the moment each ring drops, or null if the wall isn't up.
      collapse() {
        if (mode !== 'up' && mode !== 'idle') return null;
        cells.forEach((cell) => {
          cell.k0 = cell.k;
        });
        const last = Math.ceil(lastRing);
        fallEnd = last * WALL.fall.step + 50 + WALL.fall.flash + WALL.fall.drop;
        mode = 'falling';
        pressed = false;
        startedAt = performance.now();
        const rings = [];
        for (let r = 1; r <= last; r++) rings.push((r * WALL.fall.step + WALL.fall.flash) / 1000);
        return { duration: fallEnd, rings };
      },
      press(on) {
        pressed = on;
      },
      point(x, y) {
        light.tx = x;
        light.ty = y;
        light.live = true;
        light.movedAt = performance.now();
      },
      resize(seedRect) {
        if (mode !== 'up' && mode !== 'idle') return;
        layout(seedRect);
        cells.forEach((cell) => {
          cell.k = 1;
        });
        mode = 'idle';
      },
      remove() {
        mode = 'off';
        cancelAnimationFrame(raf);
        canvas.hidden = true;
      },
    };
  }

  /*
   * Sound cues sit on the intro's timeline. The seed's blip answers the click
   * that started the intro. If audio is still locked (Escape, for one, doesn't
   * count as a gesture), the next click, tap or key press unlocks it and the
   * cues still ahead play from there.
   */
  function createSound() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    let ctx;
    try {
      ctx = new Ctx();
    } catch (e) {
      return null;
    }

    let out = ctx.createGain();
    out.connect(ctx.destination);

    const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.06), ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    const envelope = (gain, at, peak, attack, decay) => {
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(peak, at + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    };
    const tone = (freq, at, peak, attack, decay) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      envelope(gain, at, peak, attack, decay);
      osc.connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + attack + decay + 0.05);
    };
    const tick = (freq, at, peak = 0.5) => {
      const src = ctx.createBufferSource();
      const band = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      src.buffer = noise;
      band.type = 'bandpass';
      band.frequency.value = freq;
      band.Q.value = 8;
      envelope(gain, at, peak, 0.002, 0.045);
      src.connect(band).connect(gain).connect(out);
      src.start(at);
      src.stop(at + 0.06);
    };

    // Seed blip, a tick as each wave of tiles locks in, and a low settle as the wordmark slides out.
    const blip = (at) => tone(880, at, 0.07, 0.006, 0.16);
    const settle = (at) => {
      tone(110, at, 0.09, 0.03, 1.1);
      tone(220, at, 0.045, 0.03, 0.9);
    };
    let pending = [
      { now: true, fire: blip },
      ...[2600, 3000, 3400].map((freq, i) => ({ ms: WAVES[i] + SLIDE, fire: (at) => tick(freq, at) })),
      { ms: WORD.at, fire: settle },
    ];

    // Plays the cues meant for right now, and schedules the rest at their moment
    // on the timeline once it is running. A cue whose moment has already passed
    // is dropped rather than played out of sync.
    const flush = () => {
      if (ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.005;
      const running = clock.playState === 'running';
      const elapsed = clock.currentTime || 0;
      pending = pending.filter((cue) => {
        if (cue.now) {
          cue.fire(now);
          return false;
        }
        if (!running) return true;
        const ahead = cue.ms - elapsed;
        if (ahead > -40) cue.fire(now + Math.max(0, ahead) / 1000);
        return false;
      });
    };

    const gestures = ['pointerdown', 'keydown', 'touchend'];
    const forget = () => gestures.forEach((type) => window.removeEventListener(type, unlock, true));
    const unlock = () => {
      forget();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    };
    gestures.forEach((type) => window.addEventListener(type, unlock, true));
    ctx.onstatechange = flush;
    if (ctx.state === 'running') forget();
    else ctx.resume().catch(() => {});
    flush();

    return {
      sync: flush,
      // The wall coming down: a soft tick as each ring drops, rising in pitch and fading with distance.
      cascade(rings) {
        if (ctx.state !== 'running') return;
        const now = ctx.currentTime + 0.005;
        rings.forEach((at, i) => {
          const p = rings.length > 1 ? i / (rings.length - 1) : 0;
          tick(2200 + 2200 * p + Math.random() * 200, now + at, 0.28 * (1 - 0.7 * p));
        });
      },
      // Skipping brings the wordmark out at once: the ticks still waiting are
      // cut and the settle tone plays now.
      skip() {
        if ((clock.currentTime || 0) >= WORD.at) return;
        const old = out;
        old.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
        setTimeout(() => old.disconnect(), 200);
        out = ctx.createGain();
        out.connect(ctx.destination);
        pending = [{ now: true, fire: settle }];
        flush();
      },
      release() {
        forget();
        pending = [];
        // Let the settle tone ring out before closing.
        setTimeout(() => ctx.close().catch(() => {}), 1500);
      },
    };
  }

  /* Wiring */

  // A click anywhere on the start screen starts the intro.
  intro.addEventListener('click', () => {
    if (phase === 'seed' || phase === 'gate') start();
    else skip();
  });

  document.addEventListener('keydown', (e) => {
    if (phase === 'seed' || phase === 'gate') {
      // The focused start button activates itself.
      if (e.target.closest && e.target.closest('button')) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        start();
      }
      return;
    }
    if (phase === 'assemble' && (e.key === 'Escape' || e.key === ' ')) {
      e.preventDefault();
      skip();
    }
  });

  if (!canHover) startButton.querySelector('span').textContent = 'Tap to start';

  window.addEventListener(
    'pointermove',
    (e) => {
      if (phase === 'gate') wall.point(e.clientX, e.clientY);
    },
    { passive: true }
  );

  // Pressing pushes the tile over the seed in; the click that follows starts the intro.
  intro.addEventListener('pointerdown', (e) => {
    if (phase !== 'gate') return;
    wall.point(e.clientX, e.clientY);
    wall.press(true);
  });
  ['pointercancel', 'pointerleave'].forEach((type) => intro.addEventListener(type, () => wall.press(false)));

  window.addEventListener('resize', () => {
    if (phase === 'gate') wall.resize(tile('G').getBoundingClientRect());
  });

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  Promise.race([Promise.all([word.decode(), navLogo.decode()]), new Promise((resolve) => setTimeout(resolve, 1500))])
    .catch(() => {})
    .then(run);
})();
