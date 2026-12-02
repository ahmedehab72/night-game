/**
 * KEPT FOR REUSE, NOT RENDERED right now.
 * The old home page: night/day hero (lamp + game boxes on the 3D table) and the card-dealing chapter.
 * The home page now opens on the game hall instead (see features/hall/components/HallHero.tsx).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../story.css';
import type { Mood, StoryScene } from '../lib/storyScene';
import Lamp from './Lamp';
import { GAMES } from '../../../shared/data/games';
import HallOverlay from '../../hall/components/HallOverlay';
import ShopSections from '../../shop/components/ShopSections';
import SiteFooter from '../../nav/components/SiteFooter';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const MOOD_KEY = 'gn-mood';
const readMood = (): Mood => {
  try {
    return localStorage.getItem(MOOD_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};
// Headline words, dealt in one by one like cards; the third one is the accent.
const HEADLINE = ['الألعاب', 'اللي', 'بتلمّ', 'الناس'];

export default function StoryPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<StoryScene | null>(null);
  const navigate = useNavigate();
  // Night (lamp on, dark room) is the default; the lamp's pull cord switches to day. Remembered.
  const [mood, setMood] = useState<Mood>(readMood);
  const moodRef = useRef(mood);
  const lampRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  // The table canvas only needs to draw while the hero/deal chapters are on screen.
  const hallOpenRef = useRef(false);
  const pastStoryRef = useRef(false);
  // Coming back from a game page (/#hall) drops the visitor straight into the hall.
  const [hallOpen, setHallOpen] = useState(() => window.location.hash === '#hall');

  const openHall = useCallback(() => {
    window.history.replaceState(null, '', '#hall');
    setHallOpen(true);
  }, []);
  const closeHall = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname);
    setHallOpen(false);
  }, []);
  // "List" view: leave the hall and land on the collection chapter.
  const hallToList = useCallback(() => {
    closeHall();
    window.setTimeout(() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }), 60);
  }, [closeHall]);

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const deal = root.querySelector<HTMLElement>('#deal')!;

    // The legacy gallery locks page scroll; this page needs it.
    document.documentElement.classList.add('gn-story');
    document.body.classList.add('gn-story');

    // three.js is its own chunk, so the intro logo shows while it downloads.
    let disposed = false;
    import('../lib/storyScene').then(({ createStoryScene }) => {
      if (disposed) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sceneRef.current = createStoryScene(canvas, {
        reducedMotion: reduced,
        mood: moodRef.current,
        games: GAMES.map((g) => ({ slug: g.slug, imageUrl: g.imageUrl, accent: g.accent })),
        onTableX: (x) => lampRef.current?.style.setProperty('--lamp-x', `${x}px`),
        onOpenGame: (slug) => navigate(`/game/${slug}`),
        onHoverGame: (slug, x, y) => {
          const tip = tipRef.current;
          if (!tip) return;
          const g = slug ? GAMES.find((gg) => gg.slug === slug) : null;
          tip.classList.toggle('is-on', Boolean(g));
          if (!g) return;
          tip.querySelector('b')!.textContent = g.nameAr;
          tip.style.transform = `translate(${x}px, ${y}px)`;
        },
        onReady: () => {
          root.classList.add('is-ready');
          // The intro loader waits for this before flying the logo into the header.
          document.documentElement.dataset.gnStoryReady = '1';
        },
      });
      update(); // apply the current scroll position right away
    });

    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;
      // Story spans the hero plus the whole deal section.
      const span = Math.max(1, deal.offsetTop + deal.offsetHeight - vh);
      const s = clamp01(y / span);
      const dealSpan = Math.max(1, deal.offsetHeight - vh);
      const d = clamp01((y - deal.offsetTop) / dealSpan);
      root.style.setProperty('--s', s.toFixed(4));
      root.style.setProperty('--deal', d.toFixed(4));
      sceneRef.current?.setProgress(s);
      pastStoryRef.current = y > deal.offsetTop + deal.offsetHeight + vh * 0.5;
      sceneRef.current?.setPaused(hallOpenRef.current || pastStoryRef.current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      document.documentElement.classList.remove('gn-story', 'gn-hall-open');
      delete document.documentElement.dataset.gnStoryReady;
      document.body.classList.remove('gn-story');
    };
  }, []);

  // Mood: tell the 3D scene, tag the page for the CSS, remember it.
  useEffect(() => {
    moodRef.current = mood;
    sceneRef.current?.setMood(mood);
    rootRef.current?.setAttribute('data-mood', mood);
    try {
      localStorage.setItem(MOOD_KEY, mood);
    } catch {
      /* ignore */
    }
  }, [mood]);

  // The nav links to /#hall; honour it when the visitor is already on this page.
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#hall') setHallOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // While the hall is open: freeze page scroll and stop drawing the table.
  useEffect(() => {
    document.documentElement.classList.toggle('gn-hall-open', hallOpen);
    hallOpenRef.current = hallOpen;
    const root = rootRef.current;
    const hall = root?.querySelector('.gn-hall');
    root && Array.from(root.children).forEach((el) => el !== hall && el.toggleAttribute('inert', hallOpen));
    document.querySelector('.gn-nav')?.toggleAttribute('inert', hallOpen);
    sceneRef.current?.setPaused(hallOpen || pastStoryRef.current);
  }, [hallOpen]);

  return (
    <main id="main" className="gn-root" ref={rootRef} data-mood={mood}>
      <canvas className="gn-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="gn-loader" aria-hidden="true">
        <img src="/brand/logo.webp" alt="" width={1262} height={641} />
      </div>

      <section className="gn-deal" id="deal">
        <div className="gn-deal-sticky">
          <section className="gn-hero" id="top">
            <Lamp mood={mood} onToggle={() => setMood((m) => (m === 'dark' ? 'light' : 'dark'))} lampRef={lampRef} />
            <div className="gn-hero-copy">
              <p className="gn-kicker gn-hero-in" style={{ ['--i' as string]: 0 }}>Game Night · متجر ألعاب ورقية</p>
              <h1 className="gn-h1" aria-label={HEADLINE.join(' ')}>
                {HEADLINE.map((w, i) => (
                  <span key={w} className={`gn-h1-w${i === 2 ? ' is-accent' : ''}`} style={{ ['--i' as string]: i }} aria-hidden="true">
                    {w}
                  </span>
                ))}
              </h1>
              <p className="gn-lead gn-hero-in" style={{ ['--i' as string]: 5 }}>
                أونو، كوتشينة، سكرابل وأكتر. كل لعبة بشرحها، ومن الترابيزة لحد بيتك.
              </p>
              <div className="gn-hero-ctas gn-hero-in" style={{ ['--i' as string]: 6 }}>
                <a
                  className="gn-cta"
                  href="#deal"
                  onClick={(e) => {
                    e.preventDefault();
                    window.scrollTo({ top: window.innerHeight * 0.95, behavior: 'smooth' });
                  }}
                >
                  ابدأ الليلة
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <polyline points="6 13 12 19 18 13" />
                  </svg>
                </a>
                <button type="button" className="gn-cta-ghost" onClick={openHall}>ادخل القاعة</button>
              </div>
            </div>
            <div className="gn-box-tip" ref={tipRef} aria-hidden="true">
              <b />
              <small>اضغط تفتحها</small>
            </div>
            <div className="gn-scroll-hint" aria-hidden="true">
              <span>اسحب لتحت</span>
              <i />
            </div>
          </section>
          <div className="gn-chapter">
            <span className="gn-chapter-num">٠٢</span>
            <h2 className="gn-h2">التوزيع</h2>
            <p className="gn-step gn-step-1">الكروت اتخلطت.</p>
            <p className="gn-step gn-step-2">٧ كروت لكل لاعب…</p>
            <p className="gn-step gn-step-3">والليلة بدأت.</p>
          </div>
        </div>
      </section>

      <section className="gn-next" id="games">
        <span className="gn-chapter-num">٠٣</span>
        <h2 className="gn-h2">قاعة الألعاب</h2>
        <p>٨ ألعاب معلّقة على الحيطان. تمشّى بينهم، قرّب على أي واحدة، وافتحها.</p>
        <button type="button" className="gn-cta" onClick={openHall}>
          ادخل القاعة
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="11 18 5 12 11 6" />
          </svg>
        </button>
      </section>

      <ShopSections />
      <SiteFooter />

      <HallOverlay open={hallOpen} onClose={closeHall} onList={hallToList} onOpenGame={(slug) => navigate(`/game/${slug}`)} />
    </main>
  );
}
