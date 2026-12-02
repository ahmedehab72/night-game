import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * The realistic card table (modelled in Blender: walnut, felt, brass) with the game boxes you picked from the
 * bookcase lying on it. The table and boxes rotate together under a stationary pendant light.
 */
const MODEL_URL = '/models/table-real.glb';
const TABLE_Y = 0.771; // felt surface (matches table-real.py)
const LAMP_POSITION = new THREE.Vector3(0, 1.5, 0.03);
const UP = new THREE.Vector3(0, 1, 0);
const DRAG_THRESHOLD = 6;
const MIN_SPIN = 0.025;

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

interface TableLayout {
  tableX: number;
  floorY: number;
  lampY: number;
  beam: number;
}

interface Options {
  games: TableGame[];
  selected: string[];
  mood: Mood;
  reducedMotion: boolean;
  onLayout?: (layout: TableLayout) => void;
  /** Hovering a box that is on the table; slug null = none. x/y are in canvas pixels. */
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
const NIGHT = { bg: new THREE.Color(0x0f2422), hemi: 0.12, key: 0.1, spot: 3.4, env: 0.1, shadow: 0.26 };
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
  const turn = new THREE.Group();
  turn.name = 'turn';
  scene.add(turn);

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
  const spot = new THREE.SpotLight(0xffd59a, 0, 0, 0.85, 0.65, 2);
  spot.position.copy(LAMP_POSITION);
  spot.target.position.set(0, TABLE_Y, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 0.2;
  spot.shadow.camera.far = 5;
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
  const placeholder = new THREE.Group();
  placeholder.name = 'table-placeholder';
  const woodenTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.667, 0.64, 0.07, 48),
    new THREE.MeshStandardMaterial({ color: 0x5a3720, roughness: 0.55 })
  );
  woodenTop.position.y = TABLE_Y - 0.037;
  const feltTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.004, 48),
    new THREE.MeshStandardMaterial({ color: 0x235451, roughness: 0.95 })
  );
  feltTop.position.y = TABLE_Y - 0.002;
  const pedestal = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0, 0.004), new THREE.Vector2(0.33, 0.004), new THREE.Vector2(0.31, 0.04),
      new THREE.Vector2(0.22, 0.09), new THREE.Vector2(0.09, 0.18), new THREE.Vector2(0.075, 0.35),
      new THREE.Vector2(0.1, 0.57), new THREE.Vector2(0.14, 0.70), new THREE.Vector2(0, 0.70),
    ], 32),
    woodenTop.material
  );
  for (const mesh of [woodenTop, feltTop, pedestal]) {
    mesh.castShadow = mesh.receiveShadow = true;
    placeholder.add(mesh);
  }
  turn.add(placeholder);

  const t0 = performance.now();
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      placeholder.removeFromParent();
      woodenTop.geometry.dispose();
      woodenTop.material.dispose();
      feltTop.geometry.dispose();
      feltTop.material.dispose();
      pedestal.geometry.dispose();
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        standardMats.push(mat);
      });
      turn.add(gltf.scene);
      if (import.meta.env.DEV) (window as unknown as { __tblMs?: number }).__tblMs = Math.round(performance.now() - t0);
      wakeUp();
    },
    undefined,
    (err) => {
      console.error('Failed to load the table model', err);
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
      if (disposed) {
        tex.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      topMat.map = tex;
      topMat.needsUpdate = true;
      wakeUp();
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
    turn.add(group);

    const spot2 = new THREE.Mesh(spotGeo, new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, color: 0xfdfbef }));
    spot2.rotation.set(-Math.PI / 2, 0, JITTER[i % 8]);
    spot2.position.set(home.x, TABLE_Y + 0.0012, home.z);
    turn.add(spot2);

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
  let drag: { id: number; startX: number; startY: number; x: number; time: number; moved: boolean } | null = null;
  let spinVel = 0;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered: Box | null = null;

  function pickBox(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return null;
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const live = boxes.filter((b) => b.want === 1 && b.t > 0.98);
    for (const box of live) box.group.updateWorldMatrix(true, true);
    const hit = raycaster.intersectObjects(live.flatMap((b) => b.pickables), false)[0];
    return hit ? live.find((b) => b.pickables.includes(hit.object)) ?? null : null;
  }

  function setHovered(next: Box | null) {
    if (next === hovered) return;
    hovered = next;
    canvas.classList.toggle('is-pointing', next !== null);
    if (!next) opts.onHover?.(null, 0, 0);
  }

  const onCanvasDown = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    drag = { id: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, time: e.timeStamp, moved: false };
    spinVel = 0;
    canvas.setPointerCapture(e.pointerId);
    wakeUp();
  };
  const onCanvasMove = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.inside = e.pointerType === 'mouse' || (e.pointerType === 'pen' && e.buttons === 0);
    if (!opts.reducedMotion && pointer.inside) {
      const rect = canvas.getBoundingClientRect();
      pointer.nx = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      pointer.ny = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    }
    if (drag?.id === e.pointerId) {
      if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= DRAG_THRESHOLD) {
        drag.moved = true;
        setHovered(null);
        canvas.classList.add('is-dragging');
      }
      if (drag.moved) {
        const delta = (e.clientX - drag.x) * 5 / Math.max(360, w);
        turn.rotation.y += delta;
        const seconds = Math.max(0.016, (e.timeStamp - drag.time) / 1000);
        spinVel = THREE.MathUtils.clamp(delta / seconds, -6, 6);
        drag.x = e.clientX;
        drag.time = e.timeStamp;
      }
    }
    wakeUp();
  };
  const onCanvasLeave = () => {
    pointer.inside = false;
    pointer.nx = pointer.ny = 0;
    setHovered(null);
    wakeUp();
  };
  const onCanvasEnd = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return;
    const released = e.type === 'pointerup';
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= DRAG_THRESHOLD;
    if (!released || opts.reducedMotion || e.timeStamp - drag.time > 85) spinVel = 0;
    drag = null;
    canvas.classList.remove('is-dragging');
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    if (released && !moved) {
      const picked = pickBox(e.clientX, e.clientY);
      if (picked) opts.onToggle?.(picked.slug);
    }
    wakeUp();
  };
  canvas.addEventListener('pointerdown', onCanvasDown);
  canvas.addEventListener('pointermove', onCanvasMove);
  canvas.addEventListener('pointerleave', onCanvasLeave);
  canvas.addEventListener('pointerup', onCanvasEnd);
  canvas.addEventListener('pointercancel', onCanvasEnd);
  canvas.addEventListener('lostpointercapture', onCanvasEnd);

  let w = 0;
  let h = 0;
  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || (width === w && height === h)) return;
    w = width;
    h = height;
    renderer.setSize(w, h, false);
    const wide = w >= 900;
    camera.setViewOffset(w, h, wide ? -0.17 * w : 0, -(wide ? 0.17 : 0.15) * h, w, h);
    wakeUp();
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  // ---- loop ----
  let raf = 0;
  let paused = false;
  let moodTarget = opts.mood === 'dark' ? 1 : 0;
  let moodMix = moodTarget;
  let flickerUntil = 0;
  let lastLayout: TableLayout | undefined;
  const clock = new THREE.Clock();
  const parallax = { x: 0, y: 0 };
  const tmp = new THREE.Vector3();
  const dropOffset = new THREE.Vector3();
  const LOOK = new THREE.Vector3(0, 0.5, 0);
  const toPixels = (point: THREE.Vector3) => {
    point.project(camera);
    point.x = (point.x + 1) * w / 2;
    point.y = (1 - point.y) * h / 2;
    return point;
  };

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.25);
    if (paused || !w || !h || wake === 0) return;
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
    const fit = Math.max(w < 900 ? 1.9 : 1, 1 + Math.max(0, 1.1 - aspect) * 1.9);
    tmp.set(parallax.x * 0.06, 2.1 - parallax.y * 0.04, 3);
    tmp.sub(LOOK).multiplyScalar(fit).add(LOOK);
    camera.position.copy(tmp);
    camera.lookAt(LOOK);
    camera.updateMatrixWorld();

    if (!drag && spinVel !== 0) {
      const decay = Math.exp(-dt * 2.6);
      turn.rotation.y += spinVel * (1 - decay) / 2.6;
      spinVel *= decay;
      if (Math.abs(spinVel) < MIN_SPIN) spinVel = 0;
    }
    setHovered(pointer.inside && !drag?.moved && spinVel === 0 ? pickBox(pointer.x, pointer.y) : null);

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
      dropOffset.set(-0.95 * (1 - glide), 0, 0).applyAxisAngle(UP, -turn.rotation.y);
      b.group.position.copy(b.home).add(dropOffset);
      b.group.position.y += (1 - fall) * 0.55 + b.lift * 0.014;
      b.group.rotation.set(0, b.yaw + (1 - glide) * 0.5, (1 - glide) * 0.55);
      const spotMat = b.spot.material as THREE.MeshBasicMaterial;
      spotMat.opacity = 1 - e;
      spotMat.color.copy(spotColor);
      b.spot.visible = e < 0.999;
    }
    if (hovered) {
      hovered.group.getWorldPosition(tmp);
      tmp.y += 0.07;
      toPixels(tmp);
      opts.onHover?.(hovered.slug, tmp.x, tmp.y);
    }

    if (opts.onLayout) {
      toPixels(tmp.set(0, TABLE_Y, 0));
      const tableX = Math.round(tmp.x);
      const feltY = tmp.y;
      const floorY = Math.round(toPixels(tmp.set(0, 0, 0.12)).y);
      const lampY = Math.round(toPixels(tmp.copy(LAMP_POSITION)).y);
      const beam = Math.round(feltY - lampY);
      if (!lastLayout || tableX !== lastLayout.tableX || floorY !== lastLayout.floorY || lampY !== lastLayout.lampY || beam !== lastLayout.beam) {
        lastLayout = { tableX, floorY, lampY, beam };
        opts.onLayout(lastLayout);
      }
    }

    // keep drawing while anything is still moving
    const cameraMoving = Math.abs(pointer.nx - parallax.x) > 0.003 || Math.abs(pointer.ny - parallax.y) > 0.003;
    const boxMoving = boxes.some((b) => b.want !== b.t || Math.abs(b.lift - (b === hovered ? 1 : 0)) > 0.003);
    if (spinVel !== 0 || cameraMoving || boxMoving || moodTarget !== moodMix || t < flickerUntil) wakeUp(2);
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
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onCanvasDown);
      canvas.removeEventListener('pointermove', onCanvasMove);
      canvas.removeEventListener('pointerleave', onCanvasLeave);
      canvas.removeEventListener('pointerup', onCanvasEnd);
      canvas.removeEventListener('pointercancel', onCanvasEnd);
      canvas.removeEventListener('lostpointercapture', onCanvasEnd);
      if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
      canvas.classList.remove('is-dragging', 'is-pointing');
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
