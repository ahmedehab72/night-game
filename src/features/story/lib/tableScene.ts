import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * The realistic card table (modelled in Blender: walnut, felt, brass) with the game boxes you picked from the
 * bookcase lying on it. A fixed camera: no zoom, only a whisper of parallax. A pendant lamp lights it at night.
 */
const MODEL_URL = '/models/table-real.glb';
const TABLE_Y = 0.771; // felt surface (matches table-real.py)

export type Mood = 'dark' | 'light';

export interface TableGame {
  slug: string;
  imageUrl: string;
  accent: 'orange' | 'green' | 'cream';
}

export interface TableScene {
  setSelected(slugs: string[]): void;
  setMood(mood: Mood): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

interface Options {
  games: TableGame[];
  selected: string[];
  mood: Mood;
  reducedMotion: boolean;
  /** Fraction of the width the table is pushed to the right (room for the bookcase). */
  shift: () => number;
  onReady?: () => void;
  onTableX?: (x: number) => void;
  /** Hovering a box that is on the table; slug null = none. x/y: screen point just above the box. */
  onHover?: (slug: string | null, x: number, y: number) => void;
  /** Clicking a box on the table. */
  onToggle?: (slug: string) => void;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutBounce = (t: number) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
};

const DAY = { bg: new THREE.Color(0xfdfbef), hemi: 1.0, key: 2.2, spot: 0, env: 0.55, shadow: 0.16 };
const NIGHT = { bg: new THREE.Color(0x0f2422), hemi: 0.12, key: 0.1, spot: 9, env: 0.1, shadow: 0.45 };
const SIDE = { orange: 0xb8452a, green: 0x1f4a47, cream: 0xd8cba6 } as const;
const BASE = { orange: 0x8e2f19, green: 0x163a37, cream: 0xbfb08a } as const;
const SPOT_DAY = new THREE.Color(0x235451);
const SPOT_NIGHT = new THREE.Color(0xfdfbef);
const spotColor = new THREE.Color();

// Box size (a flat game box lying poster-up): 3:4 like the posters.
const BW = 0.138;
const BD = 0.184;
const LID_H = 0.017;
const BASE_H = 0.030;
// Two rows of four, with a little jitter so it looks placed by hand.
const SLOT_X = [-0.27, -0.09, 0.09, 0.27];
const SLOT_Z = [-0.16, 0.2];
const JITTER = [0.07, -0.1, 0.12, -0.06, -0.12, 0.08, -0.05, 0.11];

export function createTableScene(canvas: HTMLCanvasElement, opts: Options): TableScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 20);

  // image based lighting so the walnut and the brass have something to reflect
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const hemi = new THREE.HemisphereLight(0xfff6e4, 0xb9a98a, DAY.hemi);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0d8, DAY.key);
  key.position.set(1.2, 3, 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.5, far: 7 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  scene.add(key);
  const spot = new THREE.SpotLight(0xffd59a, 0, 0, 0.55, 0.65, 2);
  spot.position.set(0, 2.05, 0.04);
  spot.target.position.set(0, TABLE_Y, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0003;
  spot.shadow.normalBias = 0.004;
  scene.add(spot, spot.target);

  const groundMat = new THREE.ShadowMaterial({ opacity: DAY.shadow });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.001;
  ground.receiveShadow = true;
  scene.add(ground);

  if (import.meta.env.DEV) (window as unknown as { __tbl?: unknown }).__tbl = { scene, camera, renderer };

  // ---- the table (Blender) ----
  const standardMats: THREE.MeshStandardMaterial[] = [];
  let disposed = false;
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        standardMats.push(mat);
      });
      scene.add(gltf.scene);
      wake = Math.max(wake, 6);
      opts.onReady?.();
    },
    undefined,
    (err) => {
      console.error('Failed to load the table model', err);
      opts.onReady?.();
    }
  );

  // ---- game boxes ----
  const texLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const sideGeo = new RoundedBoxGeometry(BW, LID_H, BD, 3, 0.004);
  const baseGeo = new RoundedBoxGeometry(BW - 0.005, BASE_H, BD - 0.005, 3, 0.003);
  interface Box {
    slug: string;
    group: THREE.Group;
    home: THREE.Vector3;
    yaw: number;
    t: number;
    want: number;
    lift: number;
    spot: THREE.Mesh;
    pickables: THREE.Object3D[];
  }
  const boxes: Box[] = [];
  const selected = new Set(opts.selected);

  const spotTex = (() => {
    const c = document.createElement('canvas');
    c.width = 150;
    c.height = 200;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.setLineDash([14, 11]);
    const x = 8;
    const y = 8;
    const w = 134;
    const h = 184;
    const r = 16;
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
  const spotGeo = new THREE.PlaneGeometry(BW * 1.04, BD * 1.04);

  opts.games.forEach((g, i) => {
    const sideMat = new THREE.MeshStandardMaterial({ color: SIDE[g.accent], roughness: 0.62 });
    const baseMat = new THREE.MeshStandardMaterial({ color: BASE[g.accent], roughness: 0.7 });
    const topMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 });
    texLoader.load(g.imageUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      topMat.map = tex;
      topMat.needsUpdate = true;
    });
    const group = new THREE.Group();
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = BASE_H / 2;
    // box faces: +x, -x, +y (the poster), -y, +z, -z
    const lid = new THREE.Mesh(sideGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    lid.position.y = BASE_H + LID_H / 2;
    base.castShadow = lid.castShadow = true;
    base.receiveShadow = lid.receiveShadow = true;
    group.add(base, lid);
    const home = new THREE.Vector3(SLOT_X[i % 4], TABLE_Y, SLOT_Z[Math.floor(i / 4) % 2]);
    group.position.copy(home);
    scene.add(group);

    const spot2 = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, color: 0xfdfbef }));
    spot2.rotation.set(-Math.PI / 2, 0, JITTER[i % 8]);
    spot2.position.set(home.x, TABLE_Y + 0.0012, home.z);
    scene.add(spot2);

    const on = selected.has(g.slug) ? 1 : 0;
    boxes.push({ slug: g.slug, group, home, yaw: JITTER[i % 8], t: on, want: on, lift: 0, spot: spot2, pickables: [base, lid] });
  });

  // The scene only redraws while something moves (a drop, hover, mood fade, the pointer parallax) or was just changed.
  let wake = 6;
  const wakeUp = (n = 6) => {
    wake = Math.max(wake, n);
  };

  // ---- pointer ----
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, inside: false };
  const raycaster = new THREE.Raycaster();
  let hovered: Box | null = null;
  const onWindowMove = (e: PointerEvent) => {
    pointer.nx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / window.innerHeight) * 2 - 1;
    wakeUp(90); // the parallax eases for about a second after the pointer stops
  };
  const onCanvasMove = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = true;
    wakeUp(20);
  };
  const onCanvasLeave = () => {
    pointer.inside = false;
  };
  const onCanvasClick = () => {
    if (hovered) opts.onToggle?.(hovered.slug);
  };
  if (!opts.reducedMotion) window.addEventListener('pointermove', onWindowMove, { passive: true });
  canvas.addEventListener('pointermove', onCanvasMove);
  canvas.addEventListener('pointerleave', onCanvasLeave);
  canvas.addEventListener('click', onCanvasClick);

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    wakeUp();
  };
  resize();
  window.addEventListener('resize', resize);

  // ---- loop ----
  let raf = 0;
  let paused = false;
  let moodTarget = opts.mood === 'dark' ? 1 : 0;
  let moodMix = moodTarget;
  let flickerUntil = 0;
  let lastTableX = -1;
  const clock = new THREE.Clock();
  const parallax = { x: 0, y: 0 };
  const tmp = new THREE.Vector3();
  const LOOK = new THREE.Vector3(0, 0.84, 0.0);

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.25);
    if (paused) return;
    const t = clock.elapsedTime;

    // mood
    moodMix += (moodTarget - moodMix) * (1 - Math.exp(-dt * 4));
    if (Math.abs(moodTarget - moodMix) < 0.001) moodMix = moodTarget;
    const m = moodMix;
    (scene.background as THREE.Color).copy(DAY.bg).lerp(NIGHT.bg, m);
    hemi.intensity = lerp(DAY.hemi, NIGHT.hemi, m);
    key.intensity = lerp(DAY.key, NIGHT.key, m);
    let spotI = lerp(DAY.spot, NIGHT.spot, m);
    if (t < flickerUntil) spotI *= Math.sin(t * 61) > -0.2 ? 1 : 0.15;
    spot.intensity = spotI;
    groundMat.opacity = lerp(DAY.shadow, NIGHT.shadow, m);
    const env = lerp(DAY.env, NIGHT.env, m);
    for (const mat of standardMats) mat.envMapIntensity = env;

    // camera: fixed, a very small drift with the pointer. No zoom.
    parallax.x += (pointer.nx - parallax.x) * (1 - Math.exp(-dt * 3));
    parallax.y += (pointer.ny - parallax.y) * (1 - Math.exp(-dt * 3));
    const aspect = camera.aspect;
    const fit = aspect < 1.1 ? 1 + (1.1 - aspect) * 1.9 : 1; // narrow screens: pull the camera back
    tmp.set(parallax.x * 0.06, 1.95 - parallax.y * 0.04, 2.45);
    tmp.sub(LOOK).multiplyScalar(fit).add(LOOK);
    camera.position.copy(tmp);
    camera.lookAt(LOOK);
    const w = window.innerWidth;
    const h = window.innerHeight;
    // push the table right (room for the bookcase) and a little down (room for the title above it)
    camera.setViewOffset(w, h, -opts.shift() * w, -(aspect < 1.1 ? 0.1 : 0.115) * h, w, h);
    camera.updateMatrixWorld();

    // hover (only boxes that are really on the table)
    if (pointer.inside) {
      raycaster.setFromCamera(new THREE.Vector2((pointer.x / w) * 2 - 1, -(pointer.y / h) * 2 + 1), camera);
      const live = boxes.filter((b) => b.t > 0.98);
      const hit = raycaster.intersectObjects(live.flatMap((b) => b.pickables), false)[0];
      const next = hit ? live.find((b) => b.pickables.includes(hit.object)) ?? null : null;
      if (next !== hovered) {
        hovered = next;
        canvas.style.cursor = next ? 'pointer' : '';
        if (!next) opts.onHover?.(null, 0, 0);
      }
    } else if (hovered) {
      hovered = null;
      canvas.style.cursor = '';
      opts.onHover?.(null, 0, 0);
    }

    spotColor.copy(SPOT_DAY).lerp(SPOT_NIGHT, m);
    for (const b of boxes) {
      // dropping in from the bookcase side (left, high) with a bounce, and back out when it is returned
      b.t += Math.sign(b.want - b.t) * Math.min(Math.abs(b.want - b.t), dt * 1.25);
      const e = clamp01(b.t);
      const fall = easeOutBounce(e);
      const glide = easeOutCubic(e);
      b.group.visible = b.t > 0.001;
      const goalLift = b === hovered ? 1 : 0;
      b.lift += (goalLift - b.lift) * (1 - Math.exp(-dt * 10));
      b.group.position.set(
        lerp(b.home.x - 0.95, b.home.x, glide),
        b.home.y + (1 - fall) * 0.55 + b.lift * 0.014,
        b.home.z - (1 - glide) * 0.05
      );
      b.group.rotation.set(0, b.yaw + (1 - glide) * 0.5, (1 - glide) * 0.55);
      const spotMat = b.spot.material as THREE.MeshBasicMaterial;
      spotMat.opacity = 1 - e;
      spotMat.color.copy(spotColor);
      b.spot.visible = e < 0.999;
    }
    if (hovered) {
      tmp.copy(hovered.group.position).setY(hovered.group.position.y + 0.07).project(camera);
      opts.onHover?.(hovered.slug, ((tmp.x + 1) / 2) * w, ((1 - tmp.y) / 2) * h);
    }

    // where the lamp hangs: straight above the middle of the table
    if (opts.onTableX) {
      tmp.set(0, TABLE_Y, 0).project(camera);
      const x = ((tmp.x + 1) / 2) * w;
      if (Math.abs(x - lastTableX) > 0.5) {
        lastTableX = x;
        opts.onTableX(x);
      }
    }

    // keep drawing while anything is still moving
    if (boxes.some((b) => Math.abs(b.want - b.t) > 1e-4 || Math.abs(b.lift - (b === hovered ? 1 : 0)) > 0.003) || Math.abs(moodTarget - moodMix) > 1e-3 || t < flickerUntil) wakeUp(2);
    if (wake > 0) {
      wake--;
      renderer.render(scene, camera);
    }
  };
  frame();

  return {
    setSelected(slugs) {
      const set = new Set(slugs);
      for (const b of boxes) b.want = set.has(b.slug) ? 1 : 0;
      wakeUp();
    },
    setMood(mood) {
      const next = mood === 'dark' ? 1 : 0;
      if (next === moodTarget) return;
      moodTarget = next;
      if (next === 1 && !opts.reducedMotion) flickerUntil = clock.elapsedTime + 0.45;
      wakeUp();
    },
    setPaused(p) {
      paused = p;
      if (!p) wakeUp();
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
      pmrem.dispose();
      envTex.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach((x) => {
          const sm = x as THREE.MeshStandardMaterial;
          sm.map?.dispose();
          sm.normalMap?.dispose();
          x.dispose();
        });
      });
      spotTex.dispose();
      renderer.dispose();
    },
  };
}
