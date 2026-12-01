import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';
import { GAMES, formatPrice, getGame, type Game } from '../shared/data/games';
import { bag } from '../shared/lib/bagStore';
import type { GameStage } from '../features/game/lib/gameStage';
import '../features/game/game.css';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ar = (n: number) => n.toLocaleString('ar-EG');
const range = (a: number, b: number) => (a === b ? ar(a) : `${ar(a)}–${ar(b)}`);
const absTop = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;

export default function GamePage() {
  const { slug = '' } = useParams();
  const game = getGame(slug);

  useEffect(() => {
    document.documentElement.classList.add('gn-page');
    document.body.classList.add('gn-page');
    return () => {
      document.documentElement.classList.remove('gn-page');
      document.body.classList.remove('gn-page');
    };
  }, []);

  if (!game) {
    return (
      <main id="main" className="gn-game gn-game-missing">
        <SiteNav />
        <h1>اللعبة دي مش موجودة</h1>
        <Link to="/#hall" className="gn-g-back">ارجع لقاعة الألعاب</Link>
      </main>
    );
  }
  // key: a different game remounts everything (scroll state, stage, etc.).
  return <GameContent key={game.slug} game={game} />;
}

function GameContent({ game }: { game: Game }) {
  const heroRef = useRef<HTMLElement>(null);
  const rulesRef = useRef<HTMLElement>(null);
  const turnRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<GameStage | null>(null);
  // Latest example-turn progress, so a stage built late starts at the right frame.
  const turnProgress = useRef(0);

  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const [added, setAdded] = useState(false);
  const [stageOk, setStageOk] = useState<boolean | null>(null);

  const idx = GAMES.findIndex((g) => g.slug === game.slug);
  const next = GAMES[(idx + 1) % GAMES.length];
  const n = game.rules.length;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // One scroll handler drives: rules step, example-turn phase + animation, buy bar.
  useEffect(() => {
    const hero = heroRef.current!;
    const rules = rulesRef.current!;
    const turn = turnRef.current!;
    const end = endRef.current!;
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;

      const rSpan = Math.max(1, rules.offsetHeight - vh);
      const rp = clamp01((y - absTop(rules)) / rSpan);
      setStep(Math.min(n - 1, Math.floor(rp * n)));

      const tSpan = Math.max(1, turn.offsetHeight - vh);
      const tp = clamp01((y - absTop(turn)) / tSpan);
      setPhase(Math.min(2, Math.floor(tp * 3)));
      turnProgress.current = tp;
      stageRef.current?.setProgress(tp);

      setShowBar(y > hero.offsetHeight * 0.7 && absTop(end) - y > vh * 0.55);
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
    };
  }, [n]);

  // Build the 3D stage when the turn section first comes near the viewport; pause it off-screen.
  useEffect(() => {
    const canvas = canvasRef.current!;
    const turn = turnRef.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let alive = true;
    let loading = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !stageRef.current && !loading) {
          loading = true;
          import('../features/game/lib/gameStage').then(({ createGameStage }) => {
            if (!alive) return;
            stageRef.current = createGameStage(canvas, game.slug, { reducedMotion: reduced, onReady: setStageOk });
            stageRef.current.setProgress(turnProgress.current);
          });
        }
        stageRef.current?.setPaused(!entry.isIntersecting);
      },
      { rootMargin: '100% 0px' }
    );
    io.observe(turn);
    return () => {
      alive = false;
      io.disconnect();
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, [game.slug]);

  const addToBag = useCallback(() => {
    bag.add(game.slug);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }, [game.slug]);

  const jumpToStep = (i: number) => {
    const rules = rulesRef.current!;
    const span = rules.offsetHeight - window.innerHeight;
    window.scrollTo({ top: absTop(rules) + ((i + 0.5) / n) * span, behavior: 'smooth' });
  };

  const players = range(game.players.min, game.players.max);
  const minutes = range(game.minutes.min, game.minutes.max);
  const AddLabel = added ? 'اتضافت للسلة ✓' : 'أضف للسلة';

  return (
    <main id="main" className="gn-game" data-accent={game.accent}>
      <SiteNav />

      {/* ---------- 1. Hero ---------- */}
      <section className="gn-g-hero" ref={heroRef}>
        <div className="gn-g-wrap gn-g-hero-grid">
          <div className="gn-g-hero-copy">
            <Link to="/#hall" className="gn-g-back">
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
            <ul className="gn-g-chips">
              <li><b>{players}</b> لاعبين</li>
              <li><b>{minutes}</b> دقيقة</li>
              <li>من سن <b>{ar(game.age)}</b></li>
            </ul>
            <div className="gn-g-buy">
              <span className="gn-g-price">{formatPrice(game.price)}</span>
              <button type="button" className="gn-g-add" onClick={addToBag}>{AddLabel}</button>
            </div>
          </div>
          <img className="gn-g-poster" src={game.imageUrl} alt={`بوستر لعبة ${game.nameAr}`} width={900} height={1200} decoding="async" />
        </div>
      </section>

      {/* ---------- 2. In the box ---------- */}
      <section className="gn-g-box">
        <div className="gn-g-wrap">
          <span className="gn-g-kicker">٠١</span>
          <h2 className="gn-g-h2">اللي جوه العلبة</h2>
          <ul className="gn-g-contents">
            {game.contents.map((c, i) => (
              <li key={c}>
                <span>{ar(i + 1)}</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- 3. Rules, one step per screen ---------- */}
      <section className="gn-g-rules" ref={rulesRef} style={{ ['--n' as string]: n }}>
        <div className="gn-g-rules-sticky">
          <div className="gn-g-wrap gn-g-rules-grid">
            <div className="gn-g-rules-head">
              <span className="gn-g-kicker">٠٢</span>
              <h2 className="gn-g-h2">إزاي تلعب</h2>
              <p>{ar(n)} خطوات بس.</p>
            </div>
            <div className="gn-g-step" key={step} aria-live="polite">
              <span className="gn-g-step-num">{ar(step + 1)}</span>
              <h3>{game.rules[step].title}</h3>
              <p>{game.rules[step].body}</p>
            </div>
            <ol className="gn-g-rail">
              {game.rules.map((r, i) => (
                <li key={r.title} className={i === step ? 'is-on' : i < step ? 'is-done' : ''}>
                  <button type="button" onClick={() => jumpToStep(i)}>
                    <i />
                    {r.title}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ---------- 4. One example turn (3D) ---------- */}
      <section className="gn-g-turn" ref={turnRef}>
        <div className="gn-g-turn-sticky">
          <div className="gn-g-wrap gn-g-turn-grid">
            <div className="gn-g-turn-copy">
              <span className="gn-g-kicker">٠٣</span>
              <h2 className="gn-g-h2">دور واحد</h2>
              <ol className="gn-g-turn-list">
                {game.turn.map((t, i) => (
                  <li key={t} className={i === phase ? 'is-on' : i < phase ? 'is-done' : ''}>
                    <span>{ar(i + 1)}</span>
                    {t}
                  </li>
                ))}
              </ol>
            </div>
            <div className="gn-g-stage">
              <canvas ref={canvasRef} className="gn-g-canvas" aria-label={`أنيميشن دور واحد في لعبة ${game.nameAr}`} />
              {stageOk === false && (
                <img className="gn-g-stage-fallback" src={game.imageUrl} alt="" />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- 5. Tip ---------- */}
      <section className="gn-g-tip">
        <div className="gn-g-wrap">
          <span className="gn-g-kicker">٠٤</span>
          <h2 className="gn-g-h2">نصيحة للفوز</h2>
          <p className="gn-g-tip-text">{game.tip}</p>
        </div>
      </section>

      {/* ---------- 6. End ---------- */}
      <section className="gn-g-end" ref={endRef}>
        <div className="gn-g-wrap gn-g-end-grid">
          <div>
            <h2 className="gn-g-h2">جاهز تلعب {game.nameAr}؟</h2>
            <div className="gn-g-buy gn-g-buy-end">
              <span className="gn-g-price">{formatPrice(game.price)}</span>
              <button type="button" className="gn-g-add" onClick={addToBag}>{AddLabel}</button>
            </div>
          </div>
          <Link to={`/game/${next.slug}`} className="gn-g-next">
            <img src={next.imageUrl} alt="" width={90} height={120} loading="lazy" />
            <span>
              <small>اللعبة اللي بعدها</small>
              <b>{next.nameAr}</b>
            </span>
          </Link>
        </div>
      </section>

      <SiteFooter />

      {/* Sticky buy bar: appears once the hero has scrolled away. */}
      <div className={`gn-g-bar${showBar ? ' is-on' : ''}`} aria-hidden={!showBar}>
        <img src={game.imageUrl} alt="" width={36} height={48} />
        <span className="gn-g-bar-name">{game.nameAr}</span>
        <span className="gn-g-bar-price">{formatPrice(game.price)}</span>
        <button type="button" className="gn-g-add" onClick={addToBag} tabIndex={showBar ? 0 : -1}>{AddLabel}</button>
      </div>
    </main>
  );
}
