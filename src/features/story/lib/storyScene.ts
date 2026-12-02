import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const MODEL_URL = '/models/game-night-table.glb';
const TABLE_Y = 0.771; // felt surface

export type Mood = 'dark' | 'light';

export interface StoryGame {
  slug: string;
  imageUrl: string;
  accent: 'orange' | 'green' | 'cream';
}

export interface StoryScene {
  /** s: 0..1 over the whole story (hero + deal). */
  setProgress(s: number): void;
  /** Stop drawing while something else (the game hall) covers the screen. */
  setPaused(paused: boolean): void;
  /** Night (lamp only) or day (room lights). Animated. */
  setMood(mood: Mood): void;
  /** Which game boxes sit on the table; added ones drop in, removed ones leave an empty spot. */
  setSelected(slugs: string[]): void;
  dispose(): void;
}

interface Options {
  reducedMotion: boolean;
  mood: Mood;
  games: StoryGame[];
  /** Slugs of the games that are "on the table" (the ones in the bag). The others show a dashed empty spot. */
  selected?: string[];
  onReady?: () => void;
  /** Hovered game box in the hero (null = none) and where its top is on screen. */
  onHoverGame?: (slug: string | null, x: number, y: number) => void;
  onOpenGame?: (slug: string) => void;
  /** Screen x (px) of the table centre while in the hero, so the DOM lamp can hang above it. */
  onTableX?: (x: number) => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Camera path over the story. The "hand" fan lands near +z (toward the viewer).
const CAM_POS = [
  new THREE.Vector3(0, 1.5, 1.55), // hero: whole table
  new THREE.Vector3(0, 1.2, 1.0), // deal begins
  new THREE.Vector3(0, 0.98, 0.82), // cards land near the edge
  new THREE.Vector3(0.1, 1.04, 0.66), // closer on the hand
];
const CAM_LOOK = [
  new THREE.Vector3(0, 0.98, 0.05),
  new THREE.Vector3(0, 0.82, 0.12),
  new THREE.Vector3(0, 0.77, 0.3),
  new THREE.Vector3(0, 0.77, 0.38),
];

// Two lighting set-ups, blended by `moodMix` (0 = day, 1 = night).
const DAY = { bg: new THREE.Color(0xfdfbef), hemi: 1.25, key: 2.4, spot: 0, shadow: 0.16 };
const NIGHT = { bg: new THREE.Color(0x0f2422), hemi: 0.16, key: 0.12, spot: 7.5, shadow: 0.4 };
const SPOT_DAY = new THREE.Color(0x235451);
const SPOT_NIGHT = new THREE.Color(0xfdfbef);
const spotColor = new THREE.Color();
const ACCENT = { orange: 0xc8462a, green: 0x235451, cream: 0xefe6cf } as const;

export function createStoryScene(canvas: HTMLCanvasElement, opts: Options): StoryScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 20);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0xfff6e4, 0xb9a98a, DAY.hemi);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0d8, DAY.key);
  key.position.set(1.4, 3.2, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 7 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  scene.add(key);
  // The pendant lamp: a warm cone straight down onto the felt.
  const spot = new THREE.SpotLight(0xffd59a, 0, 0, 0.52, 0.7, 2);
  spot.position.set(0, 2.05, 0.04);
  spot.target.position.set(0, TABLE_Y, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.004;
  scene.add(spot, spot.target);

  const groundMat = new THREE.ShadowMaterial({ opacity: DAY.shadow });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.001;
  ground.receiveShadow = true;
  scene.add(ground);

  const posCurve = new THREE.CatmullRomCurve3(CAM_POS, false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(CAM_LOOK, false, 'centripetal');

  // ---- game boxes on the far half of the table ----
  const texLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  interface Box {
    slug: string;
    mesh: THREE.Mesh;
    baseY: number;
    lift: number;
    mats: THREE.MeshStandardMaterial[];
    accent: THREE.Color;
    /** 0 = not on the table, 1 = on it (animated toward `want`). */
    t: number;
    want: number;
    /** The dashed outline shown while the game is not on the table. */
    spot: THREE.Mesh;
  }
  const boxes: Box[] = [];
  const selected = new Set(opts.selected ?? []);

  // dashed rounded rectangle with a plus, drawn white so the material colour can follow the mood
  const spotTex = (() => {
    const c = document.createElement('canvas');
    c.width = 150;
    c.height = 200;
    const g = c.getContext('2d')!;
    const x = 8;
    const y = 8;
    const w = 134;
    const h = 184;
    const r = 16;
    g.strokeStyle = '#fff';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.setLineDash([14, 11]);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(75, 78);
    g.lineTo(75, 122);
    g.moveTo(53, 100);
    g.lineTo(97, 100);
    g.stroke();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const spotGeo = new THREE.PlaneGeometry(0.074 * 1.02, 0.099 * 1.02);
  const easeOutBack = (v: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(v - 1, 3) + c1 * Math.pow(v - 1, 2);
  };
  const BW = 0.074;
  const BH = 0.022;
  const BD = 0.099;
  const n = opts.games.length;
  opts.games.forEach((g, i) => {
    const th = THREE.MathUtils.degToRad(-158 + (i * 136) / Math.max(1, n - 1));
    const r = 0.37;
    const x = r * Math.cos(th);
    const z = r * Math.sin(th);
    const accent = new THREE.Color(ACCENT[g.accent]);
    const side = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.55 });
    const top = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
    texLoader.load(g.imageUrl, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAniso;
      top.map = t;
      top.needsUpdate = true;
    });
    // Box faces: +x, -x, +y (top: the poster), -y, +z, -z
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, BD), [side, side, top, side, side, side]);
    mesh.rotation.order = 'YXZ';
    // turn each box partly to face outward along the arc
    mesh.rotation.y = Math.atan2(-Math.cos(th), -Math.sin(th)) * 0.5;
    mesh.position.set(x, TABLE_Y + BH / 2, z);
    mesh.castShadow = true;
    mesh.userData.slug = g.slug;
    scene.add(mesh);
    const spot = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, color: 0xfdfbef }));
    spot.rotation.order = 'YXZ';
    spot.rotation.set(-Math.PI / 2, mesh.rotation.y, 0);
    spot.position.set(x, TABLE_Y + 0.0014, z);
    scene.add(spot);
    const on = selected.has(g.slug) ? 1 : 0;
    boxes.push({ slug: g.slug, mesh, baseY: TABLE_Y + BH / 2, lift: 0, mats: [side, top], accent, t: on, want: on, spot });
  });

  let mixer: THREE.AnimationMixer | null = null;
  let duration = 0;
  let disposed = false;
  const actions: { action: THREE.AnimationAction; dur: number }[] = [];

  // Each card has its own clip length. Pose every clip at time t, holding the last frame.
  const scrub = (t: number) => {
    if (!mixer) return;
    for (const { action, dur } of actions) action.time = Math.min(t, Math.max(0, dur - 1e-4));
    mixer.update(0);
  };

  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        // Only the table surfaces receive shadows (card faces sit 0.04 mm apart: acne otherwise).
        mesh.receiveShadow = /^Table_(Felt|Rim|Base)/.test(o.name);
      });
      scene.add(model);
      model.updateMatrixWorld(true);
      // Make room for the boxes: hide loose props (single cards, a tile) that would sit under them.
      const p = new THREE.Vector3();
      for (const child of [...model.children]) {
        if (/^Table_/.test(child.name)) continue;
        child.getWorldPosition(p);
        if (boxes.some((b) => Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z) < 0.08)) child.visible = false;
      }
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          action.play();
          action.paused = true; // scrubbed by hand, never advanced by the clock
          actions.push({ action, dur: clip.duration });
          duration = Math.max(duration, clip.duration);
        }
        scrub(0);
      }
      opts.onReady?.();
    },
    undefined,
    (err) => {
      console.error('Failed to load table model', err);
      opts.onReady?.();
    }
  );

  if (import.meta.env.DEV) {
    (window as unknown as { __gn?: unknown }).__gn = { scene, camera };
  }

  // ---- state ----
  let target = 0;
  let current = 0;
  let raf = 0;
  let paused = false;
  let moodTarget = opts.mood === 'dark' ? 1 : 0;
  let moodMix = moodTarget;
  let flickerUntil = 0;
  const clock = new THREE.Clock();
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const proj = new THREE.Vector3();
  let lastTableX = -1;

  // ---- pointer: parallax + box hover/click (hero only) ----
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, inside: false };
  const raycaster = new THREE.Raycaster();
  let hovered: Box | null = null;
  const inHero = () => current < 0.3 && !paused;

  const onWindowMove = (e: PointerEvent) => {
    pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onCanvasMove = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
  };
  const onCanvasLeave = () => {
    pointer.inside = false;
  };
  const onCanvasClick = () => {
    if (hovered && inHero()) opts.onOpenGame?.(hovered.slug);
  };
  window.addEventListener('pointermove', onWindowMove, { passive: true });
  canvas.addEventListener('pointermove', onCanvasMove);
  canvas.addEventListener('pointerleave', onCanvasLeave);
  canvas.addEventListener('click', onCanvasClick);
  const parallax = { x: 0, y: 0 };

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const setHovered = (b: Box | null) => {
    if (b === hovered) return;
    hovered = b;
    canvas.style.cursor = b ? 'pointer' : '';
    if (!b) opts.onHoverGame?.(null, 0, 0);
  };

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.25);
    if (paused) return;
    const t = clock.elapsedTime;
    current += (target - current) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(target - current) < 0.0002) current = target;

    // ---- mood blend ----
    moodMix += (moodTarget - moodMix) * (1 - Math.exp(-dt * 4));
    if (Math.abs(moodTarget - moodMix) < 0.001) moodMix = moodTarget;
    const m = moodMix;
    (scene.background as THREE.Color).copy(DAY.bg).lerp(NIGHT.bg, m);
    hemi.intensity = lerp(DAY.hemi, NIGHT.hemi, m);
    key.intensity = lerp(DAY.key, NIGHT.key, m);
    let spotI = lerp(DAY.spot, NIGHT.spot, m);
    if (t < flickerUntil) spotI *= Math.sin(t * 61) > -0.2 ? 1 : 0.15; // the bulb catching
    spot.intensity = spotI;
    groundMat.opacity = lerp(DAY.shadow, NIGHT.shadow, m);

    // ---- camera ----
    posCurve.getPoint(current, tmpPos);
    lookCurve.getPoint(current, tmpLook);
    const idle = 1 - smooth(clamp01(current * 5));
    // Lift the camera at the start so the table sits a little lower, under the title and the lamp.
    const drop = camera.aspect < 0.9 ? 0.2 : 0.1;
    tmpPos.y += drop * idle;
    tmpLook.y += drop * idle;
    if (!opts.reducedMotion) {
      tmpPos.x += Math.sin(t * 0.45) * 0.04 * idle;
      tmpPos.y += Math.sin(t * 0.3) * 0.012 * idle;
      parallax.x += (pointer.nx - parallax.x) * (1 - Math.exp(-dt * 3));
      parallax.y += (pointer.ny - parallax.y) * (1 - Math.exp(-dt * 3));
      tmpPos.x += parallax.x * 0.08 * idle;
      tmpPos.y -= parallax.y * 0.04 * idle;
    }
    const fit = camera.aspect < 1.15 ? 1 + (1.15 - camera.aspect) * 0.95 : 1;
    tmpPos.sub(tmpLook).multiplyScalar(fit).add(tmpLook);
    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);
    camera.updateMatrixWorld();

    // ---- boxes: hover test + lift ----
    if (inHero() && pointer.inside) {
      raycaster.setFromCamera(
        new THREE.Vector2((pointer.x / window.innerWidth) * 2 - 1, -(pointer.y / window.innerHeight) * 2 + 1),
        camera
      );
      const hit = raycaster.intersectObjects(boxes.filter((b) => b.t > 0.9).map((b) => b.mesh), false)[0];
      setHovered(hit ? boxes.find((b) => b.mesh === hit.object) ?? null : null);
    } else setHovered(null);
    spotColor.copy(SPOT_DAY).lerp(SPOT_NIGHT, m);
    for (const b of boxes) {
      // a box drops in (with a little bounce) when its game is added, and leaves its dashed spot when removed
      b.t += Math.sign(b.want - b.t) * Math.min(Math.abs(b.want - b.t), dt * 1.7);
      const e = b.t >= 1 ? 1 : b.t <= 0 ? 0 : easeOutBack(b.t);
      b.mesh.visible = b.t > 0.001;
      b.mesh.scale.setScalar(0.72 + 0.28 * Math.min(e, 1.08));
      const spotMat = b.spot.material as THREE.MeshBasicMaterial;
      spotMat.opacity = 1 - b.t;
      spotMat.color.copy(spotColor);
      b.spot.visible = b.t < 0.999;
      const goal = b === hovered ? 1 : 0;
      b.lift += (goal - b.lift) * (1 - Math.exp(-dt * 10));
      b.mesh.position.y = b.baseY + b.lift * 0.045 + Math.max(0, 1 - e) * 0.34;
      b.mesh.rotation.x = b.lift * 0.42; // tip the poster toward the viewer
      b.mats[0].emissive.copy(b.accent).multiplyScalar(b.lift * 0.35);
      b.mats[1].emissive.setScalar(b.lift * 0.12);
    }
    if (hovered) {
      proj.copy(hovered.mesh.position).setY(hovered.mesh.position.y + 0.05).project(camera);
      opts.onHoverGame?.(hovered.slug, ((proj.x + 1) / 2) * window.innerWidth, ((1 - proj.y) / 2) * window.innerHeight);
    }

    // ---- where the lamp should hang ----
    if (current < 0.2 && opts.onTableX) {
      proj.set(0, TABLE_Y, 0).project(camera);
      const x = ((proj.x + 1) / 2) * window.innerWidth;
      if (Math.abs(x - lastTableX) > 0.5) {
        lastTableX = x;
        opts.onTableX(x);
      }
    }

    if (mixer && duration > 0) scrub(clamp01((current - 0.1) / 0.6) * duration);
    renderer.render(scene, camera);
  };
  frame();

  return {
    setProgress(s) {
      target = clamp01(s);
    },
    setPaused(p) {
      paused = p;
    },
    setSelected(slugs) {
      const set = new Set(slugs);
      for (const b of boxes) b.want = set.has(b.slug) ? 1 : 0;
    },
    setMood(mood) {
      const next = mood === 'dark' ? 1 : 0;
      if (next === moodTarget) return;
      moodTarget = next;
      if (next === 1 && !opts.reducedMotion) flickerUntil = clock.elapsedTime + 0.45;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onWindowMove);
      canvas.removeEventListener('pointermove', onCanvasMove);
      canvas.removeEventListener('pointerleave', onCanvasLeave);
      canvas.removeEventListener('click', onCanvasClick);
      draco.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        });
      });
      renderer.dispose();
    },
  };
}
