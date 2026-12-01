import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const CREAM = 0xfdfbef;
const MODEL_URL = '/models/game-night-table.glb';

export interface StoryScene {
  /** s: 0..1 over the whole story (hero + deal). */
  setProgress(s: number): void;
  /** Stop drawing while something else (the game hall) covers the screen. */
  setPaused(paused: boolean): void;
  dispose(): void;
}

interface Options {
  reducedMotion: boolean;
  onReady?: () => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

// Camera path over the story. Table surface is at y ≈ 0.771, centred on the origin.
// The "hand" fan lands near +z (toward the viewer).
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

export function createStoryScene(canvas: HTMLCanvasElement, opts: Options): StoryScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CREAM);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 20);

  // Lighting: soft sky/ground fill + one warm key that casts the shadows.
  scene.add(new THREE.HemisphereLight(0xfff6e4, 0xb9a98a, 1.25));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.4);
  key.position.set(1.4, 3.2, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -0.9;
  key.shadow.camera.right = 0.9;
  key.shadow.camera.top = 0.9;
  key.shadow.camera.bottom = -0.9;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 7;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.004;
  scene.add(key);

  // Floor that only shows the table's shadow on the cream background.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.001;
  ground.receiveShadow = true;
  scene.add(ground);

  const posCurve = new THREE.CatmullRomCurve3(CAM_POS, false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(CAM_LOOK, false, 'centripetal');

  let mixer: THREE.AnimationMixer | null = null;
  let duration = 0;
  let model: THREE.Object3D | null = null;
  const actions: { action: THREE.AnimationAction; dur: number }[] = [];

  // Each card has its own clip length. Pose every clip at time t, holding the last
  // frame once t passes its end (stopping just short of the end so LoopRepeat
  // doesn't wrap back to frame 0).
  const scrub = (t: number) => {
    if (!mixer) return;
    for (const { action, dur } of actions) {
      action.time = Math.min(t, Math.max(0, dur - 1e-4));
    }
    mixer.update(0);
  };

  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.load(
    MODEL_URL,
    (gltf) => {
      model = gltf.scene;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        // Only the table surfaces receive shadows. Card faces sit 0.04 mm apart,
        // so letting them receive would cause shadow acne.
        mesh.receiveShadow = /^Table_(Felt|Rim|Base)/.test(o.name);
      });
      scene.add(model);
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          // Scrubbed by hand every frame (see scrub()), never advanced by the clock.
          action.play();
          action.paused = true;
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

  let target = 0;
  let current = 0;
  let raf = 0;
  const clock = new THREE.Clock();
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  let paused = false;

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.25);
    if (paused) return;
    const t = clock.elapsedTime;
    // Frame-rate independent smoothing (≈ 0.1 per frame at 60 fps).
    current += (target - current) * (1 - Math.exp(-dt * 6.5));
    if (Math.abs(target - current) < 0.0002) current = target;

    posCurve.getPoint(current, tmpPos);
    lookCurve.getPoint(current, tmpLook);

    // Gentle idle sway while still in the hero.
    if (!opts.reducedMotion) {
      const idle = 1 - smooth(clamp01(current * 5));
      tmpPos.x += Math.sin(t * 0.45) * 0.05 * idle;
      tmpPos.y += Math.sin(t * 0.3) * 0.015 * idle;
    }

    // Portrait / narrow screens: pull the camera back so the table still fits.
    const aspect = camera.aspect;
    const fit = aspect < 1.15 ? 1 + (1.15 - aspect) * 0.95 : 1;
    tmpPos.sub(tmpLook).multiplyScalar(fit).add(tmpLook);

    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);

    if (mixer && duration > 0) {
      const a = clamp01((current - 0.2) / 0.6);
      scrub(a * duration);
    }

    renderer.render(scene, camera);
  };
  frame();

  return {
    setProgress(s: number) {
      target = clamp01(s);
    },
    setPaused(p: boolean) {
      paused = p;
    },
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      draco.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const m = mesh.material;
        (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
      });
      renderer.dispose();
    },
  };
}
