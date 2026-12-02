import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import GameBox from './GameBox';
import { formatPrice, type Game } from '../../../shared/data/games';
import type { GameStage } from '../lib/gameStage';
import '../gamestory.css';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const ar = (n: number) => n.toLocaleString('ar-EG');

interface Pose {
  /** box centre as a fraction of the stage */
  x: number;
  y: number;
  s: number;
  open: number;
}
interface Key extends Pose {
  p: number;
}

// One box, one journey: closed in the hero -> opens -> shrinks beside the table and empties its cards onto it.
const KEYS_DESKTOP: Key[] = [
  { p: 0, x: 0.27, y: 0.48, s: 1, open: 0 },
  { p: 0.12, x: 0.27, y: 0.48, s: 1, open: 0 },
  { p: 0.38, x: 0.27, y: 0.58, s: 0.84, open: 1 },
  { p: 0.42, x: 0.27, y: 0.58, s: 0.84, open: 1 },
  { p: 0.58, x: 0.085, y: 0.29, s: 0.3, open: 1 },
  { p: 1, x: 0.085, y: 0.29, s: 0.3, open: 1 },
];
const KEYS_MOBILE: Key[] = [
  { p: 0, x: 0.5, y: 0.3, s: 0.95, open: 0 },
  { p: 0.12, x: 0.5, y: 0.3, s: 0.95, open: 0 },
  { p: 0.38, x: 0.5, y: 0.37, s: 0.78, open: 1 },
  { p: 0.42, x: 0.5, y: 0.37, s: 0.78, open: 1 },
  { p: 0.58, x: 0.16, y: 0.19, s: 0.25, open: 1 },
  { p: 1, x: 0.16, y: 0.19, s: 0.25, open: 1 },
];

function poseAt(keys: Key[], p: number): Pose {
  if (p <= keys[0].p) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    if (p <= keys[i].p) {
      const a = keys[i - 1];
      const b = keys[i];
      const t = ease((p - a.p) / Math.max(1e-6, b.p - a.p));
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: lerp(a.s, b.s, t), open: lerp(a.open, b.open, t) };
    }
  }
  return keys[keys.length - 1];
}

// Card colours for the cards that leave the box (same as the ones inside it).
const CARD_COLORS: Record<Game['accent'], string[]> = {
  orange: ['#183a38', '#fdfbef', '#235451', '#c8462a', '#183a38'],
  green: ['#ec5d3d', '#fdfbef', '#c8462a', '#183a38', '#ec5d3d'],
  cream: ['#235451', '#ec5d3d', '#183a38', '#c8462a', '#235451'],
};

const OPEN_FROM = 0.14; // where the lid starts to lift
const OPEN_TO = 0.36;
const CONTENTS_AT = 0.4; // lid and contents are fully revealed, before the cards leave
const FLY_FROM = 0.43; // the cards leave the box
const PLAY_FROM = 0.58; // from here the rules + the table animation run
const BOX_DRAG_THRESHOLD = 6;

interface Props {
  game: Game;
  addLabel: string;
  onAdd(e: React.MouseEvent<HTMLElement>): void;
  onProgress?(p: number): void;
  sectionRef: React.RefObject<HTMLElement | null>;
}

export default function GameStory({ game, addLabel, onAdd, onProgress, sectionRef }: Props) {
  const boxWrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const flyRefs = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<GameStage | null>(null);
  const progress = useRef(0);
  const boxAngle = useRef(0);
  const boxDrag = useRef<{ id: number; x: number; y: number; angle: number; width: number; moved: boolean } | null>(null);
  const skipBoxClick = useRef(false);

  const [phase, setPhase] = useState<'hero' | 'box' | 'play'>('hero');
  const [step, setStep] = useState(0);
  const [turn, setTurn] = useState(0);
  const [stageOk, setStageOk] = useState<boolean | null>(null);
  const phaseRef = useRef(phase);

  const n = game.rules.length;
  const m = game.contents.length;
  const players = game.players.min === game.players.max ? ar(game.players.min) : `${ar(game.players.min)}–${ar(game.players.max)}`;
  const minutes = game.minutes.min === game.minutes.max ? ar(game.minutes.min) : `${ar(game.minutes.min)}–${ar(game.minutes.max)}`;
  const colors = CARD_COLORS[game.accent];

  useEffect(() => {
    const section = sectionRef.current!;
    const wrap = boxWrapRef.current!;
    const box = boxRef.current!;
    const canvasWrap = canvasWrapRef.current!;
    const bg = bgRef.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // pointer tilt for the box while it is still closed in the hero
    const ptr = { x: 0, y: 0, cx: 0, cy: 0 };
    const onMove = (e: PointerEvent) => {
      ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    if (!reduced) window.addEventListener('pointermove', onMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(section);

    let raf = 0;
    let tiltRaf = 0;
    const tilt = () => {
      tiltRaf = requestAnimationFrame(tilt);
      if (!visible || reduced) return;
      const k = phaseRef.current === 'hero' && !boxDrag.current?.moved ? 1 : 0;
      ptr.cx += (ptr.x * k - ptr.cx) * 0.07;
      ptr.cy += (ptr.y * k - ptr.cy) * 0.07;
      box.style.setProperty('--px', ptr.cx.toFixed(3));
      box.style.setProperty('--py', ptr.cy.toFixed(3));
    };
    tilt();

    const update = () => {
      raf = 0;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const mobile = w < 900;
      const span = Math.max(1, section.offsetHeight - h);
      const p = clamp01(-section.getBoundingClientRect().top / span);
      progress.current = p;
      onProgress?.(p);

      // ---- which text is on ----
      const next = p < 0.13 ? 'hero' : p < 0.45 ? 'box' : 'play';
      if (next !== phaseRef.current) {
        phaseRef.current = next;
        setPhase(next);
      }

      // ---- the box ----
      const pose = poseAt(mobile ? KEYS_MOBILE : KEYS_DESKTOP, p);
      const open = ease(clamp01((p - OPEN_FROM) / (OPEN_TO - OPEN_FROM)));
      box.style.setProperty('--open', open.toFixed(3));
      box.style.setProperty('--out', clamp01((p - FLY_FROM) / 0.08).toFixed(3));
      box.style.setProperty('--spin-weight', (1 - ease(clamp01((p - 0.12) / (0.25 - 0.12)))).toFixed(3));
      const ow = wrap.offsetWidth;
      const oh = wrap.offsetHeight;
      // the wrapper scales from its top-left corner, so the offsets shrink with the scale too
      wrap.style.transform = `translate3d(${(pose.x * w - (ow * pose.s) / 2).toFixed(1)}px, ${(pose.y * h - oh * 0.56 * pose.s).toFixed(1)}px, 0) scale(${pose.s.toFixed(3)})`;

      // ---- the accent colour fades to cream as the story moves on ----
      bg.style.opacity = (1 - clamp01((p - 0.1) / 0.24)).toFixed(3);

      // ---- cards leave the box and land on the table ----
      const cw = canvasWrap.getBoundingClientRect();
      const tcx = cw.left + cw.width / 2;
      const tcy = cw.top + cw.height * 0.52;
      const sx = pose.x * w;
      const sy = pose.y * h - oh * pose.s * 0.18;
      const cardW = Math.max(54, Math.min(w * 0.06, 96));
      flyRefs.current.forEach((el, i) => {
        if (!el) return;
        const t = clamp01((p - FLY_FROM - i * 0.012) / 0.12);
        const e = ease(t);
        // the hand lands in a fan near the front of the table
        const ex = tcx + (i - 2) * cardW * 0.62;
        const ey = tcy + cw.height * 0.2 - Math.abs(i - 2) * 4;
        const x = lerp(sx, ex, e);
        const y = lerp(sy, ey, e) - Math.sin(Math.PI * e) * h * 0.16;
        const rot = lerp(-8, (i - 2) * 9, e) + Math.sin(Math.PI * e) * (i % 2 ? 40 : -40);
        const sc = lerp(0.5, 1, e);
        el.style.transform = `translate3d(${(x - cardW / 2).toFixed(1)}px, ${(y - (cardW * 1.4) / 2).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.width = `${cardW}px`;
        // visible only while travelling; the 3D table's own cards take over
        el.style.opacity = (t <= 0 ? 0 : 1 - clamp01((p - PLAY_FROM - 0.02) / 0.05)).toFixed(3);
      });

      // ---- the 3D table ----
      canvasWrap.style.opacity = clamp01((p - 0.52) / 0.07).toFixed(3);
      const q = clamp01((p - PLAY_FROM) / (1 - PLAY_FROM));
      stageRef.current?.setProgress(q);
      const s = Math.min(n - 1, Math.floor(q * n));
      const t3 = Math.min(2, Math.floor(q * 3));
      setStep((v) => (v === s ? v : s));
      setTurn((v) => (v === t3 ? v : t3));

      // ---- text helpers ----
      section.style.setProperty('--pp', clamp01((p - 0.2) / 0.2).toFixed(3));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // 3D table: built when the story is about two screens away, drawn only while near
    let alive = true;
    let loading = false;
    let near = true;
    const loader = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !stageRef.current && !loading) {
          loading = true;
          import('../lib/gameStage').then(({ createGameStage }) => {
            if (!alive) return;
            stageRef.current = createGameStage(canvasRef.current!, game.slug, { reducedMotion: reduced, onReady: setStageOk });
            stageRef.current.setPaused(!near);
            update();
          });
        }
      },
      { rootMargin: '200% 0px' }
    );
    loader.observe(section);
    const runner = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        stageRef.current?.setPaused(!near);
      },
      { rootMargin: '30% 0px' }
    );
    runner.observe(section);

    return () => {
      alive = false;
      loader.disconnect();
      runner.disconnect();
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
      cancelAnimationFrame(tiltRaf);
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, [game.slug, n, sectionRef, onProgress]);

  const scrollToProgress = (p: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const span = Math.max(1, section.offsetHeight - window.innerHeight);
    const top = window.scrollY + section.getBoundingClientRect().top + p * span;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
  };

  const jumpToStep = (i: number) => {
    const q = (i + 0.5) / n;
    scrollToProgress(PLAY_FROM + q * (1 - PLAY_FROM));
  };

  const setBoxAngle = (angle: number) => {
    // Keep the angle within half a turn of the scroll animation's pose.
    boxAngle.current = angle - 360 * Math.round(angle / 360);
    boxRef.current?.style.setProperty('--spin', `${boxAngle.current}deg`);
  };

  return (
    <section
      className="gn-gs"
      ref={sectionRef}
      data-accent={game.accent}
      data-phase={phase}
      style={{ ['--n' as string]: n, ['--m' as string]: m }}
      aria-label={`قصة لعبة ${game.nameAr}`}
    >
      <div className="gn-gs-sticky">
        <div className="gn-gs-bg" ref={bgRef} aria-hidden="true" />

        <div className="gn-gs-table" ref={canvasWrapRef}>
          <canvas ref={canvasRef} className="gn-g-canvas" aria-label={`أنيميشن دور واحد في لعبة ${game.nameAr}`} />
          {stageOk === false && <img className="gn-g-stage-fallback" src={game.imageUrl} alt="" />}
        </div>

        <div className="gn-gs-box" ref={boxWrapRef}>
          <GameBox game={game} ref={boxRef} className="is-story" />
          <button
            type="button"
            className="gn-gs-box-control"
            hidden={phase !== 'hero'}
            aria-label={`افتح علبة ${game.nameAr} واعرف اللي جواها`}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0 || boxDrag.current) return;
              skipBoxClick.current = false;
              boxDrag.current = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                angle: boxAngle.current,
                width: event.currentTarget.getBoundingClientRect().width,
                moved: false,
              };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const drag = boxDrag.current;
              if (!drag || drag.id !== event.pointerId) return;
              const dx = event.clientX - drag.x;
              const dy = event.clientY - drag.y;
              if (!drag.moved && Math.hypot(dx, dy) < BOX_DRAG_THRESHOLD) return;
              drag.moved = true;
              setBoxAngle(drag.angle + (dx / drag.width) * 360);
            }}
            onPointerUp={(event) => {
              const drag = boxDrag.current;
              if (!drag || drag.id !== event.pointerId) return;
              const dx = event.clientX - drag.x;
              skipBoxClick.current = drag.moved || Math.hypot(dx, event.clientY - drag.y) >= BOX_DRAG_THRESHOLD;
              if (skipBoxClick.current) setBoxAngle(drag.angle + (dx / drag.width) * 360);
              boxDrag.current = null;
            }}
            onLostPointerCapture={(event) => {
              if (boxDrag.current?.id !== event.pointerId) return;
              skipBoxClick.current = true;
              boxDrag.current = null;
            }}
            onClick={(event) => {
              if (phaseRef.current !== 'hero' || (event.detail > 0 && skipBoxClick.current)) return;
              scrollToProgress(CONTENTS_AT);
            }}
          />
        </div>
        <img className="gn-sr-img" src={game.imageUrl} alt={`علبة لعبة ${game.nameAr}`} width={900} height={1200} />

        {colors.map((c, i) => (
          <i
            key={i}
            className="gn-gs-fly"
            aria-hidden="true"
            ref={(el) => {
              flyRefs.current[i] = el;
            }}
            style={{ ['--c' as string]: c }}
          />
        ))}

        <div className="gn-gs-copy">
          {/* 1. hero */}
          <div className="gn-gs-layer gn-gs-hero" aria-hidden={phase !== 'hero'}>
            <Link to="/#top" className="gn-g-back" tabIndex={phase === 'hero' ? 0 : -1}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="13 6 19 12 13 18" />
              </svg>
              قاعة الألعاب
            </Link>
            <span className="gn-g-en">{game.nameEn}</span>
            <h1 className="gn-g-name">{game.nameAr}</h1>
            <p className="gn-g-tag">{game.tagline}</p>
            <p className="gn-g-desc">{game.desc}</p>
            <div className="gn-g-buy">
              <span className="gn-g-price">{formatPrice(game.price)}</span>
              <button type="button" className="gn-g-add" onClick={onAdd} tabIndex={phase === 'hero' ? 0 : -1}>
                {addLabel}
              </button>
            </div>
          </div>

          {/* 2. what's in the box */}
          <div className="gn-gs-layer gn-gs-contents" aria-hidden={phase !== 'box'}>
            <span className="gn-g-kicker">٠١</span>
            <h2 className="gn-g-h2">اللي جوه العلبة</h2>
            <ul className="gn-g-pills">
              {game.contents.map((c, i) => (
                <li key={c} style={{ ['--i' as string]: i }}>
                  <span>{ar(i + 1)}</span>
                  {c}
                </li>
              ))}
            </ul>
            <ul className="gn-gs-facts">
              <li>
                <b>{players}</b> لاعبين
              </li>
              <li>
                <b>{minutes}</b> دقيقة
              </li>
              <li>
                من سن <b>{ar(game.age)}</b>
              </li>
            </ul>
          </div>

          {/* 3. how to play, on the table */}
          <div className="gn-gs-layer gn-gs-play" aria-hidden={phase !== 'play'}>
            <span className="gn-g-kicker">٠٢</span>
            <h2 className="gn-g-h2">إزاي تلعب</h2>
            <div className="gn-g-step" key={step} aria-live="polite">
              <span className="gn-g-step-num">{ar(step + 1)}</span>
              <h3>{game.rules[step].title}</h3>
              <p>{game.rules[step].body}</p>
            </div>
            <p className="gn-g-onturn" key={`t${turn}`}>
              <b>على الترابيزة</b>
              {game.turn[turn]}
            </p>
            <ol className="gn-g-rail">
              {game.rules.map((r, i) => (
                <li key={r.title} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
                  <button type="button" onClick={() => jumpToStep(i)} tabIndex={phase === 'play' ? 0 : -1}>
                    <i />
                    {r.title}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
