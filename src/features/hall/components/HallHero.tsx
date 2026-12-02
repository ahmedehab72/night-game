import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../hall-hero.css';
import { GAMES } from '../../../shared/data/games';
import type { HallScene } from '../lib/hallScene';

/** How many poster-widths the visitor walks along the passage over the whole section. */
const WALK_SLOTS = 9;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * First section of the home page: the game hall. The section is tall and its 3D view is pinned;
 * scrolling the page walks the camera down the passage (no "enter" button). Click a poster, or use
 * the caption link, to open that game. When the walk ends the page simply continues.
 */
export default function HallHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HallScene | null>(null);
  const progress = useRef(0);
  const navigate = useNavigate();
  const [current, setCurrent] = useState(3);
  // Looking straight at one poster (after a click): the floor name steps aside, the wall label is right there.
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('gn-page');
    document.body.classList.add('gn-page');
    const section = sectionRef.current!;
    const markReady = () => {
      // The logo intro waits for this before flying into the header.
      document.documentElement.dataset.gnStoryReady = '1';
    };
    const readyFallback = window.setTimeout(markReady, 5000);

    let raf = 0;
    const update = () => {
      raf = 0;
      const span = Math.max(1, section.offsetHeight - window.innerHeight);
      const p = clamp01(-section.getBoundingClientRect().top / span);
      progress.current = p;
      section.style.setProperty('--hh', p.toFixed(4));
      sceneRef.current?.setWalk(p, WALK_SLOTS);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // three.js is its own chunk: the logo intro shows while it downloads.
    let disposed = false;
    let io: IntersectionObserver | null = null;
    import('../lib/hallScene').then(({ createHallScene }) => {
      if (disposed) return;
      const scene = createHallScene(canvasRef.current!, {
        games: GAMES,
        host: hostRef.current!,
        pill: pillRef.current!,
        embedded: true,
        onReady: markReady,
        onModeChange: (m) => setFocused(m === 'focus'),
        onCurrentGame: setCurrent,
        onOpenGame: (slug) => navigate(`/game/${slug}`),
        onExit: () => undefined,
      });
      sceneRef.current = scene;
      update();
      // Only draw while the section is on screen.
      io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? scene.enter() : scene.exit()), { threshold: 0 });
      io.observe(section);
    });

    return () => {
      disposed = true;
      window.clearTimeout(readyFallback);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      io?.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
      delete document.documentElement.dataset.gnStoryReady;
      document.documentElement.classList.remove('gn-page');
      document.body.classList.remove('gn-page');
    };
  }, [navigate]);

  const g = GAMES[current] ?? GAMES[0];

  return (
    <section className="gn-hh" id="top" ref={sectionRef} style={{ ['--slots' as string]: WALK_SLOTS }}>
      <div className="gn-hh-sticky" ref={hostRef}>
        <canvas className="gn-hh-canvas" ref={canvasRef} aria-hidden="true" />
        <div className="gn-hh-veil" aria-hidden="true" />

        <div className="gn-hh-title">
          <span className="gn-hh-kicker">ليلة لعب</span>
          <h1>قاعة الألعاب</h1>
          <p>٨ ألعاب معلّقة على الحيطان. اسكرول وتمشّى بينهم، ودوس على أي لعبة تفتحها.</p>
        </div>

        <div className="gn-hh-scroll" aria-hidden="true">
          <span>اسكرول لتحت</span>
          <i />
        </div>

        {/* Just the name of the game in front of you, big, on the floor. Nothing else. */}
        <p className={`gn-hh-name${focused ? ' is-focus' : ''}`} aria-live="polite">
          <span key={g.slug}>{g.nameAr}</span>
        </p>

        <p className="gn-hh-hint">
          <span>اسكرول عشان تتمشى</span>
          <span>دوس على أي لعبة تفتحها</span>
        </p>

        {/* Keyboard / screen-reader way to every poster (the canvas itself is not focusable). */}
        <nav className="gn-sr-only" aria-label="ألعاب القاعة">
          <ul>
            {GAMES.map((x) => (
              <li key={x.slug}>
                <Link to={`/game/${x.slug}`}>{x.nameAr}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <div ref={pillRef} className="gn-hh-pill" aria-hidden="true">افتح اللعبة</div>
      </div>
    </section>
  );
}
