/*
 * The site's 3D, rendered with three.js (loaded from a CDN through the import
 * map in index.html). Without it the page still reads, minus these scenes.
 *
 *   Hero      the logo mark as physical blocks: glossy ink, porcelain and lit
 *             blue glass. It leans toward the cursor and comes apart on scroll.
 *   Services  a wall of glass tiles receding into the dark; the cursor is a blue
 *             light that pulls tiles toward it, and a hovered service lights its row.
 *   Footer    the wordmark as a field of blocks that push out under the cursor.
 */
(async function () {
  'use strict';

  let THREE;
  let RoundedBoxGeometry;
  let RoomEnvironment;
  try {
    const [three, rounded, room] = await Promise.all([
      import('three'),
      import('three/addons/geometries/RoundedBoxGeometry.js'),
      import('three/addons/environments/RoomEnvironment.js'),
    ]);
    THREE = three;
    RoundedBoxGeometry = rounded.RoundedBoxGeometry;
    RoomEnvironment = room.RoomEnvironment;
  } catch (e) {
    return;
  }

  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointer = { x: window.innerWidth * 0.7, y: window.innerHeight * 0.45, seen: false };
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.seen = true;
    },
    { passive: true }
  );
  // While the intro covers the page there is nothing to draw.
  const covered = () => root.classList.contains('intro-hide-content');
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const ease = (a, b, k) => a + (b - a) * k;

  function makeRenderer(canvas, alpha) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    // Neutral keeps the logo's saturated blues; ACES would wash them to pastel.
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    return renderer;
  }

  // A soft studio to reflect: the highlights along every bevel come from here.
  function studio(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return texture;
  }

  // Gradients from the logo, painted once and used as colour and glow.
  function paint(draw, size = 256) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function linear(stops, x1, y1, x2, y2) {
    return paint((g, s) => {
      const grad = g.createLinearGradient(x1 * s, y1 * s, x2 * s, y2 * s);
      stops.forEach(([o, c]) => grad.addColorStop(o, c));
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });
  }

  function radial(stops, cx, cy, r) {
    return paint((g, s) => {
      const grad = g.createRadialGradient(cx * s, cy * s, 0, cx * s, cy * s, r * s);
      stops.forEach(([o, c]) => grad.addColorStop(o, c));
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    });
  }

  // Draws a scene only while its element is on screen.
  function whileVisible(el, frame) {
    let on = false;
    let raf = 0;
    let last = 0;
    const tick = (now) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frame(now / 1000, dt);
      if (on && !reduced) raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(
      ([entry]) => {
        on = entry.isIntersecting;
        if (on && !raf) {
          last = performance.now();
          raf = requestAnimationFrame(tick);
        }
      },
      { rootMargin: '120px' }
    ).observe(el);
    return () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
  }

  // Keeps a renderer and camera sized to their canvas.
  function fit(canvas, renderer, camera, after) {
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / r.height;
      camera.updateProjectionMatrix();
      if (after) after(r.width, r.height);
    };
    new ResizeObserver(resize).observe(canvas);
    resize();
  }

  /*
   * The logo mark as physical blocks, lit for a cream studio: glossy ink,
   * porcelain and lit blue glass, with a soft contact shadow. Adds its lights
   * to the scene and returns the group, its tiles at their home cells, the
   * shadow, and the gradient materials so a scene can turn their glow up.
   */
  function makeMark(scene) {
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(-7, 10, 12);
    const rim = new THREE.DirectionalLight('#8cc2ff', 2.2);
    rim.position.set(9, -4, -8);
    scene.add(key, rim, new THREE.AmbientLight('#ffffff', 0.2));

    const glossy = (extra) =>
      new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.15, ...extra });
    const glazed = (texture, glow = 0.16) =>
      glossy({ map: texture, emissiveMap: texture, emissive: new THREE.Color('#ffffff'), emissiveIntensity: glow });
    const lit = (color) =>
      glossy({ color, emissive: new THREE.Color(color), emissiveIntensity: 0.9, transparent: true, opacity: 0.9 });

    const looks = {
      ink: glossy({ color: '#08080e', roughness: 0.14 }),
      porcelain: glossy({ color: '#fbf8f2', roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: 0.9 }),
      C: glazed(linear([[0, '#2cb9ff'], [1, '#0032ff']], 0, 0, 1, 1)),
      F: glazed(linear([[0, '#c9ecff'], [0.42, '#05b2ff'], [1, '#0a4dff']], 0, 0, 1, 1)),
      G: glazed(linear([[0, '#ffffff'], [0.3, '#ffffff'], [1, '#58a0ff']], 0, 0, 1, 0), 0.12),
      H: glazed(radial([[0, '#05050d'], [0.42, '#001565'], [0.95, '#0646ff']], 1, 1, 1.3), 0.22),
      I: glazed(linear([[0, '#a8ccff'], [0.55, '#0a3cff'], [1, '#000000']], 0, 0, 1, 0)),
      A: lit('#1747ff'),
      J: lit('#2c6bff'),
    };

    const block = new RoundedBoxGeometry(0.96, 0.96, 0.96, 6, 0.11);
    const slab = new RoundedBoxGeometry(0.96, 0.96, 0.34, 5, 0.1);

    // The quarter tile: a quarter cylinder, centred on its cell's bottom-right corner.
    const quarter = (() => {
      const bevel = 0.08;
      const s = new THREE.Shape();
      s.moveTo(0.48 - bevel, -0.48 + bevel);
      s.lineTo(0.48 - bevel, 0.48 - bevel);
      s.absarc(0.48 - bevel, -0.48 + bevel, 0.96 - 2 * bevel, Math.PI / 2, Math.PI, false);
      s.lineTo(0.48 - bevel, -0.48 + bevel);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.96 - 2 * bevel,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 6,
        curveSegments: 48,
      });
      g.translate(0, 0, -(0.96 - 2 * bevel) / 2);
      // Caps take their UVs from x and y; move them into 0..1 for the gradient.
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5);
      return g;
    })();

    // The soft glow cells A and J also bleed light around them.
    const haloTexture = radial([[0, 'rgba(23,71,255,0.55)'], [0.45, 'rgba(23,71,255,0.18)'], [1, 'rgba(23,71,255,0)']], 0.5, 0.5, 0.5);

    const CELLS = [
      ['A', 1, 0, slab],
      ['B', 2, 0, block, 'ink'],
      ['C', 1, 1, block],
      ['D', 2, 1, block, 'porcelain'],
      ['E', 3, 1, block, 'ink'],
      ['F', 0, 2, block],
      ['G', 1, 2, block],
      ['H', 2, 2, block],
      ['I', 0, 3, quarter],
      ['J', 1, 3, slab],
    ];

    const mark = new THREE.Group();
    scene.add(mark);
    const tiles = CELLS.map(([id, col, row, geometry, look]) => {
      const mesh = new THREE.Mesh(geometry, looks[look || id]);
      const home = new THREE.Vector3(col - 1.5, 1.5 - row, geometry === slab ? -0.3 : 0);
      mesh.position.copy(home);
      if (geometry === slab) {
        const halo = new THREE.Mesh(
          new THREE.PlaneGeometry(2.6, 2.6),
          new THREE.MeshBasicMaterial({ map: haloTexture, transparent: true, depthWrite: false, toneMapped: false })
        );
        halo.position.z = -0.25;
        mesh.add(halo);
      }
      mark.add(mesh);
      const r = () => Math.random() * 2 - 1;
      return { id, mesh, home, depth: r(), spin: new THREE.Vector3(r(), r(), r()) };
    });

    // A soft contact shadow on the cream below the mark.
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: radial([[0, 'rgba(5,5,13,0.32)'], [0.5, 'rgba(5,5,13,0.12)'], [1, 'rgba(5,5,13,0)']], 0.5, 0.5, 0.5),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    );
    scene.add(shadow);
    return { mark, tiles, shadow, glazed: [looks.C, looks.F, looks.G, looks.H, looks.I] };
  }

  /* ---------------------------------------------------------------- Hero */

  function hero(canvas) {
    const section = canvas.closest('.hero');
    const renderer = makeRenderer(canvas, true);
    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    camera.position.set(0, 0, 24);

    const { mark, tiles, shadow } = makeMark(scene);

    const actions = section.querySelector('.hero__actions');
    const place = { x: 0, y: 0, s: 1, floor: -3 };
    fit(canvas, renderer, camera, (W, H) => {
      const unit = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / H;
      const wide = W >= 900;
      let size = Math.min(W * 0.33, H * 0.56);
      let cx = W * 0.72;
      let cy = H * 0.48;
      if (!wide) {
        // On narrow screens the mark takes the space under the buttons.
        const top = actions.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + 32;
        const room = Math.max(120, H - top - 24);
        size = Math.min(W * 0.6, room * 0.62);
        cx = W * 0.5;
        cy = top + room * 0.46;
      }
      place.x = (cx - W / 2) * unit;
      place.y = (H / 2 - cy) * unit;
      place.s = (size * unit) / 4;
      place.floor = place.y - place.s * 2.9;
    });

    let rx = -0.3;
    let ry = 0.55;
    let apart = 0;
    const draw = whileVisible(section, (t) => {
      if (covered()) return;
      const box = section.getBoundingClientRect();
      const p = clamp(-box.top / box.height, 0, 1.2);
      const nx = (pointer.x / window.innerWidth) * 2 - 1;
      const ny = (pointer.y / window.innerHeight) * 2 - 1;
      // Pointing near the mark loosens it a little: the puzzle breathing.
      const near = Math.hypot(pointer.x - box.left - box.width * (box.width >= 900 ? 0.72 : 0.5), pointer.y - box.top - box.height * 0.48);
      const want = pointer.seen && near < Math.min(box.width, box.height) * 0.34 ? 0.16 : 0.03;
      apart = ease(apart, want, 0.06);
      ry = ease(ry, 0.62 + nx * 0.34 + p * 1.7, 0.06);
      rx = ease(rx, -0.3 + ny * 0.24 + p * 0.6, 0.06);
      const spread = apart + p * p * 3.4;

      mark.rotation.set(rx, ry, Math.sin(t * 0.45) * 0.03);
      mark.position.set(place.x, place.y + Math.sin(t * 0.9) * 0.07 * place.s + p * 3, 0);
      mark.scale.setScalar(place.s);
      tiles.forEach((tile) => {
        const k = 1 + spread;
        tile.mesh.position.set(tile.home.x * k, tile.home.y * k, tile.home.z + tile.depth * spread * 1.6);
        tile.mesh.rotation.set(tile.spin.x * spread * 0.8, tile.spin.y * spread * 0.8, tile.spin.z * spread * 0.5);
      });
      shadow.position.set(place.x, place.floor - p * 0.5, -1.5);
      shadow.scale.set(place.s * 5.4, place.s * 1.2, 1);
      shadow.material.opacity = clamp(1 - p * 1.6) * (1 - apart * 1.5);
      renderer.render(scene, camera);
    });
    root.addEventListener('pixels:shown', draw);
    window.addEventListener('scroll', draw, { passive: true });
  }

  /* ------------------------------------------------------------- Process */

  /*
   * The process told by the mark: as the steps go by, tiles slide out from
   * under their parents, as in the intro, until the mark is whole. At Launch it
   * turns to face the viewer and lights up; at Grow it expands and pulses.
   * site.js writes the progress, 0 at the first step to 4 at the last, to data-p.
   */
  function buildStage(canvas) {
    const build = canvas.closest('.build');
    const stage = canvas.closest('.build__stage');
    const renderer = makeRenderer(canvas, true);
    const scene = new THREE.Scene();
    scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
    camera.position.set(0, 0, 24);
    const { mark, tiles, shadow, glazed } = makeMark(scene);
    const baseGlow = glazed.map((m) => m.emissiveIntensity);
    const byId = Object.fromEntries(tiles.map((t) => [t.id, t]));

    // Which tile each one slides out from under, and when it does, on the 0..4 scale:
    // the first four arrive on the way to Position, the rest on the way to Design
    // and build, so each step shows its stage of the mark complete.
    const PARENT = { F: 'G', J: 'G', C: 'G', H: 'G', I: 'F', A: 'C', D: 'H', B: 'D', E: 'D' };
    const ARRIVE = { G: -1, F: 0.42, J: 0.48, C: 0.54, H: 0.6, I: 1.28, A: 1.34, D: 1.4, B: 1.56, E: 1.62 };
    const ORDER = ['G', 'F', 'J', 'C', 'H', 'I', 'A', 'D', 'B', 'E'];
    const smooth = (a, b, x) => {
      const t = clamp((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };

    const place = { y: 0, s: 1, floor: -3 };
    fit(canvas, renderer, camera, (W, H) => {
      const unit = (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / H;
      const size = Math.min(W * 0.5, H * 0.52);
      place.y = H * 0.04 * unit;
      place.s = (size * unit) / 4;
      place.floor = place.y - place.s * 2.9;
    });

    let rx = -0.32;
    let ry = 0.6;
    const now = new THREE.Vector3();
    const draw = whileVisible(stage, (t) => {
      if (covered()) return;
      const p = Number(build.dataset.p || 0);
      const launch = smooth(2.55, 3.15, p);
      const grow = smooth(3.55, 4, p);
      const pulse = grow * (0.5 + 0.5 * Math.sin(t * 1.7));
      const box = stage.getBoundingClientRect();
      const nx = clamp((pointer.x - box.left) / box.width, 0, 1) * 2 - 1;
      const ny = clamp((pointer.y - box.top) / box.height, 0, 1) * 2 - 1;

      // Slide each tile out from where its parent is right now.
      const at = {};
      ORDER.forEach((id) => {
        const tile = byId[id];
        const a = smooth(ARRIVE[id], ARRIVE[id] + 0.38, p);
        const from = PARENT[id] ? at[PARENT[id]] : tile.home;
        now.lerpVectors(from, tile.home, a);
        // Hidden behind its parent until it moves, then easing forward into the face of the mark.
        now.z = tile.home.z - (1 - a) * 0.55;
        const spread = 1 + 0.07 * grow + 0.04 * pulse;
        tile.mesh.position.set(now.x * spread, now.y * spread, now.z + tile.depth * 0.25 * pulse);
        tile.mesh.scale.setScalar(a > 0.002 ? 1 : 0.0001);
        at[id] = now.clone();
      });

      ry = ease(ry, 0.6 - 0.48 * launch + nx * 0.18 + Math.sin(t * 0.35) * 0.06 * (1 - launch), 0.06);
      rx = ease(rx, -0.32 + 0.22 * launch + ny * 0.12, 0.06);
      mark.rotation.set(rx, ry, Math.sin(t * 0.45) * 0.025);
      mark.position.set(0, place.y + Math.sin(t * 0.9) * 0.06 * place.s, 0);
      mark.scale.setScalar(place.s * (1 + 0.1 * grow));
      glazed.forEach((m, i) => {
        m.emissiveIntensity = baseGlow[i] * (1 + 1.5 * launch + 0.9 * pulse);
      });
      shadow.position.set(0, place.floor, -1.5);
      shadow.scale.set(place.s * 5.4 * (1 + 0.1 * grow), place.s * 1.2, 1);
      renderer.render(scene, camera);
    });
    window.addEventListener('scroll', draw, { passive: true });
    root.addEventListener('pixels:shown', draw);
  }

  /* ------------------------------------------------------------ Services */

  function wall(canvas) {
    const section = canvas.closest('.services');
    const renderer = makeRenderer(canvas, false);
    renderer.setClearColor('#07070c', 1);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07070c');
    scene.fog = new THREE.Fog('#07070c', 10, 26);
    scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    camera.position.set(0, 0, 15);

    const COLS = 32;
    const ROWS = 20;
    const count = COLS * ROWS;
    const geometry = new RoundedBoxGeometry(0.94, 0.94, 0.7, 3, 0.09);
    const glow = new Float32Array(count);
    const glowAttr = new THREE.InstancedBufferAttribute(glow, 1);
    glowAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aGlow', glowAttr);

    const material = new THREE.MeshPhysicalMaterial({
      color: '#09090f',
      roughness: 0.26,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.28,
    });
    // Each tile's own glow, coloured along the wall like the logo's gradient.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec2 vCell;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;\nvCell = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xy;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vGlow;\nvarying vec2 vCell;')
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\nfloat mixK = clamp(0.5 + (vCell.x - vCell.y) * 0.035, 0.0, 1.0);\ntotalEmissiveRadiance += mix(vec3(0.025, 0.48, 1.0), vec3(0.0, 0.035, 1.0), mixK) * vGlow * 1.8;'
        );
    };

    const tiles = new THREE.InstancedMesh(geometry, material, count);
    tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const wallGroup = new THREE.Group();
    wallGroup.add(tiles);
    wallGroup.rotation.set(0.08, -0.5, 0.02);
    wallGroup.position.set(3.2, 0, -2);
    scene.add(wallGroup);

    const cells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        cells.push({ x: c - (COLS - 1) / 2, y: (ROWS - 1) / 2 - r, base: (Math.random() - 0.5) * 0.12, z: 0 });
      }
    }

    const light = new THREE.PointLight('#5cc4ff', 34, 8, 1.6);
    const fill = new THREE.DirectionalLight('#9fb6ff', 0.3);
    fill.position.set(-6, 8, 10);
    scene.add(light, fill);

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane();
    const normal = new THREE.Vector3();
    const hit = new THREE.Vector3();
    const local = new THREE.Vector3(0, 0, 0);
    const band = { y: 0, on: 0, want: 0 };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);

    fit(canvas, renderer, camera);

    // Where a screen point lands on the wall, in the wall's own coordinates.
    function onWall(px, py, out) {
      const box = canvas.getBoundingClientRect();
      ndc.set(((px - box.left) / box.width) * 2 - 1, -(((py - box.top) / box.height) * 2 - 1));
      ray.setFromCamera(ndc, camera);
      wallGroup.updateMatrixWorld();
      normal.set(0, 0, 1).applyQuaternion(wallGroup.quaternion);
      plane.setFromNormalAndCoplanarPoint(normal, wallGroup.position);
      if (!ray.ray.intersectPlane(plane, hit)) return false;
      out.copy(hit);
      wallGroup.worldToLocal(out);
      return true;
    }

    // Hovering a service lights the band of tiles behind its row.
    section.querySelectorAll('.offer__item').forEach((item) => {
      item.addEventListener('pointerenter', () => {
        const r = item.getBoundingClientRect();
        const spot = new THREE.Vector3();
        if (onWall(window.innerWidth * 0.62, r.top + r.height / 2, spot)) band.y = spot.y;
        band.want = 1;
      });
      item.addEventListener('pointerleave', () => {
        band.want = 0;
      });
    });

    const target = new THREE.Vector3();
    const drift = new THREE.Vector3();
    whileVisible(section, (t) => {
      const box = section.getBoundingClientRect();
      const inside = pointer.seen && pointer.y > box.top && pointer.y < box.bottom;
      if (!(inside && onWall(pointer.x, pointer.y, target))) {
        // Nobody pointing: the light wanders slowly across the wall.
        target.set(Math.sin(t * 0.21) * 9, Math.sin(t * 0.33 + 1) * 5, 0);
      }
      local.lerp(target, 0.09);
      drift.copy(local).setZ(2.4);
      light.position.copy(wallGroup.localToWorld(drift.clone()));
      band.on = ease(band.on, band.want, 0.08);

      for (let i = 0; i < count; i++) {
        const cell = cells[i];
        const dx = cell.x - local.x;
        const dy = cell.y - local.y;
        const d2 = dx * dx + dy * dy;
        const pull = Math.exp(-d2 / 5.5);
        const row = band.on * Math.exp(-((cell.y - band.y) ** 2) / 1.2) * (0.6 + 0.4 * Math.sin(t * 3 - cell.x * 0.5));
        const wave = Math.sin(t * 0.8 + cell.x * 0.33 + cell.y * 0.27) * 0.07;
        const z = cell.base + wave + pull * 1.05 + row * 0.45;
        cell.z = ease(cell.z, z, 0.14);
        const g = Math.max(pull * pull * 0.95, row * 0.55);
        glow[i] += (g - glow[i]) * (g > glow[i] ? 0.25 : 0.035);
        e.set(-dy * pull * 0.12, dx * pull * 0.12, 0);
        q.setFromEuler(e);
        pos.set(cell.x, cell.y, cell.z);
        m.compose(pos, q, one);
        tiles.setMatrixAt(i, m);
      }
      tiles.instanceMatrix.needsUpdate = true;
      glowAttr.needsUpdate = true;
      renderer.render(scene, camera);
    });
  }

  /* -------------------------------------------------------------- Footer */

  // The logo's wordmark, traced at twice its pixel font's resolution.
  const WORDMARK = [
    '##########....##..........................##..................oooo........########..............',
    '##########....##..........................##.................ooooo........########..............',
    '##........##..............................##................oo...ooo....##........##............',
    '##........##..............................##................oo...ooo....##........##............',
    '##........##..##..##......##....######....##....######......oo..oo......##..............######..',
    '##........##..##..##......##....######....##....######......oo..oo......##..............######..',
    '##........##..##....##..##....##......##..##..##......##.....ooo........##............##......##',
    '##########....##....##..##....##......##..##..##............oooo........##............##......##',
    '##########....##......##......##########..##....######....ooo..ooo..oo..##............##......##',
    '##............##......##......##########..##....######....oo....oo..oo..##............##......##',
    '##............##....##..##....##..........##..........##..oo.....ooo....##........##..##......##',
    '##............##....##..##....##..........##..##......##..oo......oo....##........##..##......##',
    '##............##..##......##....######....##....######.....ooooooo.ooo....########......######..',
    '##............##..##......##....######....##....######......oooooo..oo....########......######..',
  ];

  function pins(canvas) {
    const renderer = makeRenderer(canvas, false);
    renderer.setClearColor('#07070c', 1);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#07070c');
    scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 400);

    // Kept moderate: a blue lit past white tone-maps toward lavender.
    const key = new THREE.DirectionalLight('#ffffff', 1.5);
    key.position.set(-30, 40, 60);
    const glowLight = new THREE.PointLight('#2c8bff', 0, 40, 1.4);
    scene.add(key, glowLight, new THREE.AmbientLight('#ffffff', 0.45));

    const W = 0.937; // the logo's cells are slightly taller than wide
    const letters = [];
    const amp = [];
    WORDMARK.forEach((line, r) => {
      [...line].forEach((ch, c) => {
        if (ch === '.') return;
        const cell = { x: (c - (line.length - 1) / 2) * W, y: (WORDMARK.length - 1) / 2 - r, z: 0 };
        (ch === 'o' ? amp : letters).push(cell);
      });
    });

    const geometry = new RoundedBoxGeometry(W * 0.9, 0.9, 1.4, 2, 0.12);
    const groups = [
      {
        cells: letters,
        mesh: new THREE.InstancedMesh(
          geometry,
          new THREE.MeshPhysicalMaterial({ color: '#efe9df', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.8 }),
          letters.length
        ),
      },
      {
        cells: amp,
        mesh: new THREE.InstancedMesh(
          geometry,
          new THREE.MeshPhysicalMaterial({
            color: '#0a4dff',
            emissive: new THREE.Color('#0a4dff'),
            emissiveIntensity: 0.12,
            roughness: 0.32,
            // A full clear coat mirrors the white studio across every face and turns the blue lavender.
            clearcoat: 0.25,
            clearcoatRoughness: 0.2,
            envMapIntensity: 0.2,
            // Tone mapping pulls a bright blue toward white; clipping keeps the logo's blue.
            toneMapped: false,
          }),
          amp.length
        ),
      },
    ];
    const board = new THREE.Group();
    groups.forEach((g) => {
      g.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      board.add(g.mesh);
    });
    board.rotation.x = -0.22;
    scene.add(board);

    fit(canvas, renderer, camera, (w, h) => {
      // Frame the wordmark's width with a margin.
      const span = 96 * W * 1.08;
      const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.aspect;
      const fitH = (14 * 1.5) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      camera.position.set(0, -3, Math.max(dist, fitH));
      camera.lookAt(0, 0, 0);
    });

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hit = new THREE.Vector3();
    const local = new THREE.Vector3(999, 999, 0);
    const target = new THREE.Vector3(999, 999, 0);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);

    whileVisible(canvas, (t) => {
      const box = canvas.getBoundingClientRect();
      const over = pointer.seen && pointer.y > box.top - 60 && pointer.y < box.bottom + 60;
      if (over) {
        ndc.set(((pointer.x - box.left) / box.width) * 2 - 1, -(((pointer.y - box.top) / box.height) * 2 - 1));
        ray.setFromCamera(ndc, camera);
        board.updateMatrixWorld();
        plane.normal.set(0, 0, 1).applyQuaternion(board.quaternion);
        plane.constant = 0;
        if (ray.ray.intersectPlane(plane, hit)) target.copy(board.worldToLocal(hit));
      } else {
        target.set(999, 999, 0);
      }
      local.lerp(target, 0.12);
      glowLight.position.copy(board.localToWorld(local.clone().setZ(5)));
      glowLight.intensity = ease(glowLight.intensity, over ? 70 : 0, 0.08);

      // A slow sweep of light runs across the letters every few seconds.
      const sweep = ((t * 0.35) % 1.6) * 110 - 60;
      groups.forEach(({ cells, mesh }) => {
        cells.forEach((cell, i) => {
          const dx = cell.x - local.x;
          const dy = cell.y - local.y;
          const push = Math.exp(-(dx * dx + dy * dy) / 16) * 3.2;
          const wave = Math.exp(-((cell.x - sweep) ** 2) / 30) * 0.6;
          cell.z = ease(cell.z, push + wave, 0.12);
          e.set(dy * push * 0.03, -dx * push * 0.03, 0);
          q.setFromEuler(e);
          pos.set(cell.x, cell.y, cell.z);
          m.compose(pos, q, one);
          mesh.setMatrixAt(i, m);
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
      renderer.render(scene, camera);
    });
  }

  /* -------------------------------------------------------------- Wiring */

  const heroCanvas = document.querySelector('.hero__gl');
  const wallCanvas = document.querySelector('.services__gl');
  const buildCanvas = document.querySelector('.build__gl');
  const footerCanvas = document.querySelector('.footer__gl');
  try {
    if (heroCanvas) hero(heroCanvas);
    if (wallCanvas) wall(wallCanvas);
    if (buildCanvas) buildStage(buildCanvas);
    if (footerCanvas) pins(footerCanvas);
    root.classList.add('has-gl');
  } catch (e) {
    // A device without WebGL keeps the plain page.
  }
  // Draw once the intro uncovers the page.
  new MutationObserver(() => {
    if (!covered()) root.dispatchEvent(new Event('pixels:shown'));
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
