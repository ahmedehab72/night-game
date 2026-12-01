import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

/**
 * Per-game "one turn" stage. Plays the Blender animation in
 * /models/games/<slug>.glb, scrubbed by scroll progress (0..1), on a transparent
 * canvas so the page background shows through.
 */
export interface GameStage {
  /** 0..1 position in the animation. */
  setProgress(p: number): void;
  setPaused(paused: boolean): void;
  dispose(): void;
}

interface Options {
  reducedMotion: boolean;
  /** ok=false when the model is missing or failed to load. */
  onReady(ok: boolean): void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

// Every stage is authored on a 0.27 m felt disc with a 0.022 m rim, top at y≈0.
const STAGE_RADIUS = 0.30;
const FOV = 30;
const ELEVATION = THREE.MathUtils.degToRad(52);
const LOOK = new THREE.Vector3(0, 0.005, 0.02);

export function createGameStage(canvas: HTMLCanvasElement, slug: string, opts: Options): GameStage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 10);

  scene.add(new THREE.HemisphereLight(0xfff6e4, 0xb9a98a, 1.3));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.3);
  key.position.set(0.6, 1.8, 0.9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 0.3, far: 4 });
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.0012;
  scene.add(key);

  // Soft contact shadow under the disc so it doesn't float.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.032;
  ground.receiveShadow = true;
  scene.add(ground);

  let mixer: THREE.AnimationMixer | null = null;
  const actions: { action: THREE.AnimationAction; dur: number }[] = [];
  let duration = 0;
  let disposed = false;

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
    `/models/games/${slug}.glb`,
    (gltf) => {
      if (disposed) return;
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        // Only the felt/rim receive: card faces sit 0.04 mm apart and would show acne.
        m.receiveShadow = /^Stage_/.test(o.name);
      });
      scene.add(gltf.scene);
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(gltf.scene);
        for (const clip of gltf.animations) {
          const action = mixer.clipAction(clip);
          action.play();
          action.paused = true;
          actions.push({ action, dur: clip.duration });
          duration = Math.max(duration, clip.duration);
        }
        scrub(0);
      }
      opts.onReady(true);
    },
    undefined,
    () => opts.onReady(false)
  );

  let target = 0;
  let current = 0;
  let paused = false;
  let raf = 0;
  const clock = new THREE.Clock();
  const dir = new THREE.Vector3(0, Math.sin(ELEVATION), Math.cos(ELEVATION));

  const resize = () => {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Fit the whole disc: limited by height on wide frames, by width on tall ones.
    const tanV = Math.tan(THREE.MathUtils.degToRad(FOV) / 2);
    const needV = (STAGE_RADIUS * Math.sin(ELEVATION) + 0.03) / tanV;
    const needH = STAGE_RADIUS / (tanV * camera.aspect);
    const dist = Math.max(needV, needH) * 1.04;
    camera.position.copy(LOOK).addScaledVector(dir, dist);
    camera.lookAt(LOOK);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const frame = () => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.25);
    if (paused) return;
    current += (target - current) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - current) < 0.0003) current = target;
    if (mixer && duration > 0) scrub(current * duration);
    if (!opts.reducedMotion) {
      // A touch of sway so the stage feels alive between scroll steps.
      const t = clock.elapsedTime;
      camera.position.x = Math.sin(t * 0.5) * 0.012;
      camera.lookAt(LOOK);
    }
    renderer.render(scene, camera);
  };
  frame();

  return {
    setProgress(p) {
      target = clamp01(p);
    },
    setPaused(p) {
      paused = p;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      draco.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
      });
      renderer.dispose();
    },
  };
}
