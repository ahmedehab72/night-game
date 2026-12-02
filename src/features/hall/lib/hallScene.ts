import * as THREE from 'three';
import type { Game } from '../../../shared/data/games';
import { nearestAngleCopy } from '../../../shared/lib/math';
import { isPortraitSmall, isReducedMotion, isSmallScreen } from '../../../shared/lib/mediaQueries';

/**
 * Game Hall: a curved passage between two concentric cylinders, lined with framed
 * game posters. Walk with wheel / drag / arrows, click a poster to move in close,
 * click it again to open the game.
 *
 * The geometry and camera model follow the original Zestwell gallery; the lifecycle
 * does not: everything here is created by createHallScene() and fully released by
 * dispose(), and nothing listens while the hall is closed.
 */

// Palette
const CREAM = '#FDFBEF';
const GREEN = '#235451';
const GREEN_DEEP = '#183A38';
const ORANGE = '#EC5D3D';
const WOOD = '#8A5A35';
const FONT = "'Thmanyah Sans', 'Segoe UI', Tahoma, Arial, sans-serif";

// Room dimensions (metres)
const R = 18; // outer wall
const RIN = 12.2; // inner pillar
const H = 6.2;
const PY = 1.95; // poster centre height
const PW = 1.36;
const PH = PW * (1200 / 900);
const STEP = (2 * Math.PI) / 36;
const OUTER_SLOTS = 36;
const INNER_SLOTS = 24;

type Side = 'outer' | 'inner';

interface Slot {
  gameIndex: number;
  th: number;
  side: Side;
  plane: THREE.Mesh;
}

export interface HallOptions {
  games: Game[];
  /** Fullscreen element that receives wheel/pointer input. */
  host: HTMLElement;
  /** Floating "open" pill that follows the pointer while hovering the focused poster. */
  pill: HTMLElement;
  /**
   * Embedded in the page (not a fullscreen overlay): no wheel/drag/keys of its own. The page scroll drives the
   * walk through setWalk(), and clicking a poster opens that game straight away.
   */
  embedded?: boolean;
  /** Called once every poster image has loaded (or failed). */
  onReady?(): void;
  onModeChange(mode: 'walk' | 'focus'): void;
  /** The game currently in front of the visitor (focused, or nearest while walking). */
  onCurrentGame(gameIndex: number): void;
  onOpenGame(slug: string): void;
  /** Esc pressed while walking. */
  onExit(): void;
}

export interface HallScene {
  enter(): void;
  exit(): void;
  stepSlot(dir: 1 | -1): void;
  /** Move in front of this game (used when coming back from a game page). */
  focusGame(gameIndex: number): void;
  /** Embedded mode: p (0..1) is how far along the passage to be, over `slots` poster-widths. */
  setWalk(p: number, slots: number): void;
  dispose(): void;
}

interface Pose {
  th: number;
  r: number;
  yaw: number;
  y: number;
  pitch: number;
}

function gradientTexture(stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function radialTexture(size: number, stops: [number, string][], inner = 0) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const mid = size / 2;
  const g = ctx.createRadialGradient(mid, mid, inner, mid, mid, mid);
  for (const [pos, col] of stops) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const toArabicDigits = (n: number) => n.toLocaleString('ar-EG');

export function createHallScene(canvas: HTMLCanvasElement, opts: HallOptions): HallScene {
  const { games, host, pill } = opts;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  let active = false;
  let disposed = false;
  let sceneDirty = true;

  const renderer = track(
    new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  );
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CREAM);
  scene.fog = new THREE.Fog(CREAM, 10, 46);

  const getFov = () => (window.innerWidth >= window.innerHeight ? 56 : 70);
  const camera = new THREE.PerspectiveCamera(getFov(), window.innerWidth / window.innerHeight, 0.05, 100);

  scene.add(new THREE.HemisphereLight(0xfffdf6, 0xd9cfae, 1.55));
  scene.add(new THREE.AmbientLight(0xfff6e6, 0.55));

  // ---------- Room ----------
  const outerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, H, 160, 1, true),
    new THREE.MeshBasicMaterial({
      map: track(
        gradientTexture([
          [0, '#EFE6CF'],
          [0.2, '#FDFBEF'],
          [0.6, '#FDFBEF'],
          [0.86, '#F6EEDA'],
          [1, '#E8DDC0'],
        ])
      ),
      side: THREE.BackSide,
    })
  );
  outerWall.position.y = H / 2;
  scene.add(outerWall);

  // Inner pillar is painted green so the cream mats and posters pop against it.
  const innerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true),
    new THREE.MeshBasicMaterial({
      map: track(
        gradientTexture([
          [0, '#1B4441'],
          [0.3, '#235451'],
          [0.8, '#235451'],
          [1, '#183A38'],
        ])
      ),
      side: THREE.FrontSide,
    })
  );
  innerWall.position.y = H / 2;
  scene.add(innerWall);

  // Orange skirting on both walls
  const skirtMat = new THREE.MeshBasicMaterial({ color: ORANGE });
  const outerSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.16, 160, 1, true),
    skirtMat.clone()
  );
  (outerSkirt.material as THREE.MeshBasicMaterial).side = THREE.BackSide;
  outerSkirt.position.y = 0.08;
  const innerSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(RIN + 0.01, RIN + 0.01, 0.16, 120, 1, true),
    skirtMat
  );
  innerSkirt.position.y = 0.08;
  scene.add(outerSkirt, innerSkirt);

  // Green carpet
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(R, 160),
    new THREE.MeshBasicMaterial({
      map: track(
        radialTexture(
          1024,
          [
            [0, '#2E6B66'],
            [0.55, '#235451'],
            [1, '#1A4240'],
          ],
          (512 * RIN) / R
        )
      ),
    })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const ceiling = new THREE.Mesh(
    new THREE.CircleGeometry(R, 160),
    new THREE.MeshBasicMaterial({ color: '#F6EEDA', side: THREE.BackSide })
  );
  ceiling.rotation.x = -Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);

  // ---------- Shared frame pieces ----------
  const haloTex = track(
    radialTexture(256, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.35, 'rgba(255,255,255,0.95)'],
      [1, 'rgba(255,255,255,0)'],
    ])
  );
  const shadowTex = track(
    radialTexture(256, [
      [0, 'rgba(24,58,56,0.30)'],
      [0.25, 'rgba(24,58,56,0.30)'],
      [1, 'rgba(24,58,56,0)'],
    ])
  );
  const haloGeo = track(new THREE.PlaneGeometry(2.1 * PW, 1.75 * PH));
  const haloMat = track(
    new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: true, opacity: 0.55 })
  );
  const shadowGeo = track(new THREE.PlaneGeometry(1.25 * PW, 1.18 * PH));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, fog: true })
  );
  const frameGeo = track(new THREE.BoxGeometry(PW + 0.2, PH + 0.2, 0.06));
  const frameMat = track(new THREE.MeshBasicMaterial({ color: WOOD }));
  const matGeo = track(new THREE.PlaneGeometry(PW + 0.1, PH + 0.1));
  const matMat = track(new THREE.MeshBasicMaterial({ color: CREAM }));
  const posterGeo = track(new THREE.PlaneGeometry(PW, PH));
  const LABEL_W = 0.98;
  const LABEL_H = (LABEL_W * 260) / 640;
  const labelGeo = track(new THREE.PlaneGeometry(LABEL_W, LABEL_H));

  const textureLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // One poster material per game, filled in as images arrive.
  const posterMats = games.map(() => track(new THREE.MeshBasicMaterial({ color: '#EFE6CF' })));
  let pendingPosters = games.length;
  const posterDone = () => {
    pendingPosters -= 1;
    if (pendingPosters === 0) opts.onReady?.();
  };
  games.forEach((g, i) => {
    textureLoader.load(g.imageUrl, (tex) => {
      if (disposed) {
        tex.dispose();
        return;
      }
      posterDone();
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      posterMats[i].map = tex;
      posterMats[i].color.set('#ffffff');
      posterMats[i].needsUpdate = true;
      disposables.push(tex);
      sceneDirty = true;
    }, undefined, posterDone);
  });

  // Wall labels (Arabic name, English name, players · minutes). Two colourways:
  // dark ink for the cream outer wall, cream ink for the green inner pillar.
  const labelCanvases: Record<Side, HTMLCanvasElement[]> = { outer: [], inner: [] };
  const labelMats: Record<Side, THREE.MeshBasicMaterial[]> = { outer: [], inner: [] };
  (['outer', 'inner'] as Side[]).forEach((side) => {
    games.forEach(() => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 260;
      const tex = track(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      labelCanvases[side].push(c);
      labelMats[side].push(
        track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
      );
    });
  });

  function drawLabels() {
    (['outer', 'inner'] as Side[]).forEach((side) => {
      const ink = side === 'outer' ? GREEN : CREAM;
      const sub = side === 'outer' ? 'rgba(35,84,81,0.7)' : 'rgba(253,251,239,0.75)';
      games.forEach((g, i) => {
        const c = labelCanvases[side][i];
        const ctx = c.getContext('2d')!;
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillStyle = ink;
        ctx.font = `800 78px ${FONT}`;
        ctx.fillText(g.nameAr, 620, 96);
        ctx.fillStyle = ORANGE;
        ctx.font = `700 32px ${FONT}`;
        ctx.direction = 'ltr';
        ctx.textAlign = 'right';
        ctx.fillText(g.nameEn.toUpperCase(), 620, 150);
        ctx.fillStyle = sub;
        ctx.direction = 'rtl';
        ctx.font = `500 34px ${FONT}`;
        const players =
          g.players.min === g.players.max
            ? `${toArabicDigits(g.players.min)} لاعبين`
            : `${toArabicDigits(g.players.min)}–${toArabicDigits(g.players.max)} لاعبين`;
        const mins =
          g.minutes.min === g.minutes.max
            ? `${toArabicDigits(g.minutes.min)} دقيقة`
            : `${toArabicDigits(g.minutes.min)}–${toArabicDigits(g.minutes.max)} دقيقة`;
        ctx.fillText(`${players} · ${mins}`, 620, 210);
        (labelMats[side][i].map as THREE.CanvasTexture).needsUpdate = true;
      });
    });
    sceneDirty = true;
  }

  // ---------- Frames ----------
  const slots: Slot[] = [];
  const planes: THREE.Mesh[] = [];
  const outerSlots: Slot[] = [];

  function buildFrame(gameIndex: number, th: number, side: Side): Slot {
    const group = new THREE.Group();
    const rPos = side === 'outer' ? R - 0.02 : RIN + 0.02;
    const x = rPos * Math.cos(th);
    const z = rPos * Math.sin(th);
    group.position.set(x, 0, z);
    if (side === 'outer') group.lookAt(0, 0, 0);
    else group.lookAt(2 * x, 0, 2 * z);

    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, PY + 0.05, 0.005);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(0.05, PY - 0.06, 0.01);
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.position.set(0, PY, 0.045);
    const mat = new THREE.Mesh(matGeo, matMat);
    mat.position.set(0, PY, 0.0765);
    const plane = new THREE.Mesh(posterGeo, posterMats[gameIndex]);
    plane.position.set(0, PY, 0.0785);
    const label = new THREE.Mesh(labelGeo, labelMats[side][gameIndex]);
    // Right-aligned text, so hang the label from the poster's right edge.
    label.position.set(PW / 2 - LABEL_W / 2 + 0.1, PY - PH / 2 - 0.5, 0.02);
    group.add(halo, shadow, frame, mat, plane, label);
    scene.add(group);

    const slot: Slot = { gameIndex, th, side, plane };
    plane.userData = slot;
    planes.push(plane);
    slots.push(slot);
    return slot;
  }

  for (let s = 0; s < OUTER_SLOTS; s++) {
    outerSlots.push(buildFrame(s % games.length, (s * 2 * Math.PI) / OUTER_SLOTS, 'outer'));
  }
  for (let k = 0; k < INNER_SLOTS; k++) {
    buildFrame((k + 4) % games.length, ((k + 0.5) * 2 * Math.PI) / INNER_SLOTS, 'inner');
  }

  // ---------- Camera pose model ----------
  const walkOffset = () => (isPortraitSmall() ? 0.14 + 0.9 * STEP : 0.14);
  const walkParams = () =>
    isPortraitSmall()
      ? { r: 15.4, yaw: -0.42, y: 1.9, pitch: -0.1 }
      : { r: 15.6, yaw: -0.3, y: 1.92, pitch: -0.12 };
  const focusParams = (side: Side) => {
    const portrait = isPortraitSmall();
    const dist = portrait ? 5.2 : 4.26;
    const y = portrait ? PY - 1.05 : PY - 0.52;
    return side === 'outer'
      ? { r: R - dist, yaw: Math.PI / 2, y, pitch: 0 }
      : { r: RIN + dist, yaw: -Math.PI / 2, y, pitch: 0 };
  };

  let walkTargetTh = walkOffset();
  const wp0 = walkParams();
  const pose: Pose = { th: walkTargetTh, r: wp0.r, yaw: wp0.yaw, y: wp0.y, pitch: wp0.pitch };

  let mode: 'walk' | 'focus' = 'walk';
  let focused: Slot | null = null;
  let lastReportedGame = -1;
  let glide: { start: number; duration: number; from: Pose; to: Pose } | null = null;
  let intro: { start: number; duration: number; fromTh: number; toTh: number; fromR: number; toR: number } | null =
    null;

  function applyPose(p: Pose) {
    const cosTh = Math.cos(p.th);
    const sinTh = Math.sin(p.th);
    const px = p.r * cosTh;
    const pz = p.r * sinTh;
    const tx = sinTh;
    const tz = -cosTh;
    const dx = Math.cos(p.yaw) * tx + Math.sin(p.yaw) * cosTh;
    const dz = Math.cos(p.yaw) * tz + Math.sin(p.yaw) * sinTh;
    camera.position.set(px, p.y, pz);
    camera.lookAt(px + dx, p.y + p.pitch, pz + dz);
  }
  applyPose(pose);

  function reportCurrentGame() {
    let idx: number;
    if (mode === 'focus' && focused) {
      idx = focused.gameIndex;
    } else {
      // The camera looks toward decreasing angle, so the poster in front of the
      // visitor is the slot just before the one the camera is standing at.
      const slot = Math.round((pose.th - walkOffset()) / STEP) - 1;
      idx = (((slot % OUTER_SLOTS) + OUTER_SLOTS) % OUTER_SLOTS) % games.length;
    }
    if (idx !== lastReportedGame) {
      lastReportedGame = idx;
      opts.onCurrentGame(idx);
    }
  }

  function setMode(m: 'walk' | 'focus') {
    if (mode === m) return;
    mode = m;
    opts.onModeChange(m);
  }

  // ---------- Pointer helpers ----------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function raycast(clientX: number, clientY: number): Slot | null {
    ndc.x = (clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(planes, false);
    return hits.length ? (hits[0].object.userData as Slot) : null;
  }

  const corner = new THREE.Vector3();
  function projectedRect(plane: THREE.Mesh) {
    plane.updateWorldMatrix(true, false);
    const hw = PW / 2;
    const hh = PH / 2;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [cx, cy] of [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ]) {
      corner.set(cx, cy, 0).applyMatrix4(plane.matrixWorld).project(camera);
      const sx = (corner.x + 1) * 0.5 * window.innerWidth;
      const sy = (-corner.y + 1) * 0.5 * window.innerHeight;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
    return { left: minX, top: minY, width: maxX - minX, height: maxY - minY };
  }

  let pointerX = window.innerWidth / 2;
  let pointerY = window.innerHeight / 2;
  let hoveringFocused = false;

  function updatePill() {
    if (!active || mode !== 'focus' || !focused) {
      pill.classList.remove('visible');
      return;
    }
    if (isSmallScreen()) {
      const r = projectedRect(focused.plane);
      pill.style.left = `${r.left + r.width * 0.5}px`;
      pill.style.top = `${r.top + r.height * 0.55}px`;
      pill.classList.add('visible');
    } else if (hoveringFocused) {
      pill.style.left = `${pointerX}px`;
      pill.style.top = `${pointerY}px`;
      pill.classList.add('visible');
    } else {
      pill.classList.remove('visible');
    }
  }

  // ---------- Moves ----------
  function focusOn(slot: Slot) {
    intro = null;
    focused = slot;
    setMode('focus');
    const to: Pose = { th: nearestAngleCopy(slot.th, pose.th), ...focusParams(slot.side) };
    if (isReducedMotion()) {
      Object.assign(pose, to);
      walkTargetTh = pose.th;
      glide = null;
      applyPose(pose);
      updatePill();
    } else {
      glide = { start: performance.now(), duration: 950, from: { ...pose }, to };
    }
    reportCurrentGame();
    sceneDirty = true;
  }

  // Embedded mode: where the page scroll currently wants the camera (so stepping back returns to it).
  let walkP = 0;
  let walkSlots = 1;
  const embeddedWalkTh = () => walkOffset() - Math.min(1, Math.max(0, walkP)) * walkSlots * STEP;

  function stepBackToWalk() {
    if (mode !== 'focus') return false;
    intro = null;
    focused = null;
    hoveringFocused = false;
    pill.classList.remove('visible');
    setMode('walk');
    // overlay: continue from here; embedded: go back to where the scroll says we are
    walkTargetTh = opts.embedded ? nearestAngleCopy(embeddedWalkTh(), pose.th) : pose.th + walkOffset();
    const to: Pose = { th: walkTargetTh, ...walkParams() };
    if (isReducedMotion()) {
      Object.assign(pose, to);
      glide = null;
      applyPose(pose);
    } else {
      glide = { start: performance.now(), duration: 950, from: { ...pose }, to };
    }
    sceneDirty = true;
    return true;
  }

  function stepSlot(dir: 1 | -1) {
    if (mode === 'focus') {
      stepBackToWalk();
      return;
    }
    intro = null;
    glide = null;
    const d = walkOffset();
    walkTargetTh = (Math.round((walkTargetTh - d) / STEP) - dir) * STEP + d;
    if (isReducedMotion()) {
      pose.th = walkTargetTh;
      applyPose(pose);
    }
    sceneDirty = true;
  }

  // ---------- Input (only while active) ----------
  const onWheel = (e: WheelEvent) => {
    if (!active) return;
    e.preventDefault();
    if (mode === 'focus') {
      stepBackToWalk();
      return;
    }
    intro = null;
    glide = null;
    const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
    walkTargetTh += -dy * 0.0016;
    if (isReducedMotion()) {
      pose.th = walkTargetTh;
      applyPose(pose);
    }
    sceneDirty = true;
  };

  let pointerDown = false;
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let downTh = 0;
  let steppedBackInDrag = false;

  const onPointerDown = (e: PointerEvent) => {
    if (!active || e.button !== 0) return;
    // Let UI controls (buttons, links) handle their own clicks.
    if ((e.target as HTMLElement).closest('button, a, [data-no-walk]')) return;
    pointerDown = true;
    dragging = false;
    steppedBackInDrag = false;
    downX = e.clientX;
    downY = e.clientY;
    downTh = walkTargetTh;
  };

  const onPointerMove = (e: PointerEvent) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!active) return;
    if (pointerDown) {
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      if (!dragging && Math.hypot(dx, dy) > 6) {
        dragging = true;
        host.classList.add('dragging');
        if (mode === 'focus') {
          stepBackToWalk();
          steppedBackInDrag = true;
          downTh = walkTargetTh;
          downX = e.clientX;
          downY = e.clientY;
        }
      }
      if (dragging && !steppedBackInDrag) {
        intro = null;
        glide = null;
        const rate = isSmallScreen() ? 0.0042 : 0.0022;
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        walkTargetTh = downTh + delta * rate;
        if (isReducedMotion()) {
          pose.th = walkTargetTh;
          applyPose(pose);
        }
        sceneDirty = true;
      }
      return;
    }
    const hit = raycast(e.clientX, e.clientY);
    host.classList.toggle('hover-print', Boolean(hit));
    hoveringFocused = Boolean(mode === 'focus' && focused && hit && hit === focused);
    updatePill();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!pointerDown) return;
    const wasDragging = dragging;
    pointerDown = false;
    dragging = false;
    host.classList.remove('dragging');
    if (!active || wasDragging) return;

    const hit = raycast(e.clientX, e.clientY);
    if (mode === 'focus') {
      if (hit && focused && hit === focused) opts.onOpenGame(games[focused.gameIndex].slug);
      else if (hit) focusOn(hit);
      else stepBackToWalk();
    } else if (hit) {
      focusOn(hit);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (!active) return;
    if (e.key === 'Escape') {
      if (mode === 'focus') stepBackToWalk();
      else opts.onExit();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      stepSlot(1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      stepSlot(-1);
    } else if (e.key === 'Enter' && mode === 'focus' && focused) {
      opts.onOpenGame(games[focused.gameIndex].slug);
    }
  };

  // Embedded: hover shows the "open" pill and a click opens the game. Scrolling stays the page's own.
  const embedded = Boolean(opts.embedded);
  const onEmbeddedMove = (e: PointerEvent) => {
    pointerX = e.clientX;
    pointerY = e.clientY;
    if (!active) return;
    const onUi = (e.target as HTMLElement).closest?.('button, a');
    const hit = onUi ? null : raycast(e.clientX, e.clientY);
    host.classList.toggle('hover-print', Boolean(hit));
    hoveringFocused = Boolean(mode === 'focus' && focused && hit && hit === focused);
    updatePill();
  };
  const onEmbeddedClick = (e: MouseEvent) => {
    if (!active || (e.target as HTMLElement).closest?.('button, a')) return;
    const hit = raycast(e.clientX, e.clientY);
    if (mode === 'focus') {
      if (hit && focused && hit === focused) opts.onOpenGame(games[focused.gameIndex].slug);
      else if (hit) focusOn(hit);
      else stepBackToWalk();
    } else if (hit) {
      focusOn(hit);
    }
  };
  const onEmbeddedKey = (e: KeyboardEvent) => {
    if (!active) return;
    if (e.key === 'Escape') stepBackToWalk();
    else if (e.key === 'Enter' && mode === 'focus' && focused) opts.onOpenGame(games[focused.gameIndex].slug);
  };
  if (embedded) {
    host.addEventListener('click', onEmbeddedClick);
    window.addEventListener('pointermove', onEmbeddedMove, { passive: true });
    window.addEventListener('keydown', onEmbeddedKey);
  } else {
    host.addEventListener('wheel', onWheel, { passive: false });
    host.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKey);
  }

  // ---------- Resize ----------
  const onResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    camera.fov = getFov();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!glide && !intro) {
      const p = mode === 'focus' && focused ? focusParams(focused.side) : walkParams();
      pose.r = p.r;
      pose.yaw = p.yaw;
      pose.y = p.y;
      pose.pitch = p.pitch;
    }
    updatePill();
    sceneDirty = true;
  };
  window.addEventListener('resize', onResize);

  // Labels need the fonts; draw now and again once fonts are ready.
  drawLabels();
  // Canvas text needs the face loaded before it can use it.
  if (document.fonts?.load) {
    Promise.all([document.fonts.load(`800 78px ${FONT}`), document.fonts.load(`500 34px ${FONT}`)])
      .catch(() => undefined)
      .then(() => !disposed && drawLabels());
  }

  // ---------- Loop ----------
  let raf = 0;
  let last = performance.now();

  function tick() {
    raf = requestAnimationFrame(tick);
    if (!active) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let render = sceneDirty;

    if (intro) {
      const t = Math.min(1, (now - intro.start) / intro.duration);
      const ease = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const wp = walkParams();
      pose.th = intro.fromTh + (intro.toTh - intro.fromTh) * ease;
      pose.r = intro.fromR + (intro.toR - intro.fromR) * ease;
      pose.yaw = wp.yaw;
      pose.y = wp.y;
      pose.pitch = wp.pitch;
      if (t >= 1) intro = null;
      render = true;
    } else if (glide) {
      const t = Math.min(1, (now - glide.start) / glide.duration);
      const eTh = 1 - Math.pow(1 - t, 4);
      const eYaw = 1 - Math.pow(1 - t, 2);
      const eCub = 1 - Math.pow(1 - t, 3);
      pose.th = glide.from.th + (glide.to.th - glide.from.th) * eTh;
      pose.yaw = glide.from.yaw + (glide.to.yaw - glide.from.yaw) * eYaw;
      pose.r = glide.from.r + (glide.to.r - glide.from.r) * eCub;
      pose.y = glide.from.y + (glide.to.y - glide.from.y) * eCub;
      pose.pitch = glide.from.pitch + (glide.to.pitch - glide.from.pitch) * eCub;
      if (t >= 1) {
        glide = null;
        updatePill();
      }
      render = true;
    } else if (mode === 'walk') {
      const diff = walkTargetTh - pose.th;
      if (Math.abs(diff) > 1e-5) {
        pose.th = isReducedMotion() ? walkTargetTh : pose.th + diff * (1 - Math.exp(-dt / 0.36));
        render = true;
      } else if (diff !== 0) {
        pose.th = walkTargetTh;
        render = true;
      }
    }

    if (render) {
      applyPose(pose);
      reportCurrentGame();
      renderer.render(scene, camera);
      sceneDirty = false;
    }
  }
  raf = requestAnimationFrame(tick);

  // ---------- Public API ----------
  function enter() {
    if (disposed) return;
    active = true;
    last = performance.now();
    onResize();
    if (embedded) {
      // Keep wherever the scroll put us; just make sure a frame is drawn.
      sceneDirty = true;
      return;
    }
    // Always start walking, a little way into the passage.
    focused = null;
    hoveringFocused = false;
    pill.classList.remove('visible');
    setMode('walk');
    glide = null;
    const d = walkOffset();
    const wp = walkParams();
    walkTargetTh = d;
    lastReportedGame = -1;
    if (isReducedMotion()) {
      Object.assign(pose, { th: walkTargetTh, r: wp.r, yaw: wp.yaw, y: wp.y, pitch: wp.pitch });
    } else {
      intro = {
        start: performance.now(),
        duration: 1400,
        fromTh: walkTargetTh + 0.16,
        toTh: walkTargetTh,
        fromR: wp.r - 0.35,
        toR: wp.r,
      };
    }
    sceneDirty = true;
  }

  function exit() {
    active = false;
    pointerDown = false;
    dragging = false;
    host.classList.remove('dragging', 'hover-print');
    pill.classList.remove('visible');
  }

  function focusGame(gameIndex: number) {
    // Prefer the outer-wall copy of that game nearest the current angle.
    let best: Slot | null = null;
    let bestDist = Infinity;
    for (const s of outerSlots) {
      if (s.gameIndex !== gameIndex) continue;
      const dist = Math.abs(nearestAngleCopy(s.th, pose.th) - pose.th);
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    if (best) focusOn(best);
  }

  function setWalk(p: number, slots: number) {
    const moved = Math.abs(p - walkP) > 0.0015;
    walkP = p;
    walkSlots = slots;
    if (mode === 'focus') {
      if (moved) stepBackToWalk();
      return;
    }
    if (mode !== 'walk') return;
    // Forward along the passage = decreasing angle (same direction as scrolling the overlay).
    walkTargetTh = walkOffset() - Math.min(1, Math.max(0, p)) * slots * STEP;
    intro = null;
    if (isReducedMotion()) {
      pose.th = walkTargetTh;
      applyPose(pose);
    }
    sceneDirty = true;
  }

  function dispose() {
    disposed = true;
    active = false;
    cancelAnimationFrame(raf);
    host.removeEventListener('wheel', onWheel);
    host.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('keydown', onKey);
    host.removeEventListener('click', onEmbeddedClick);
    window.removeEventListener('pointermove', onEmbeddedMove);
    window.removeEventListener('keydown', onEmbeddedKey);
    window.removeEventListener('resize', onResize);
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      const m = mesh.material;
      (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose());
    });
    disposables.forEach((d) => d.dispose());
  }

  return { enter, exit, stepSlot, focusGame, setWalk, dispose };
}
