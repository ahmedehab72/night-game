import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';
import { GAMES, formatPrice, getGame, type Game } from '../shared/data/games';
import { bag } from '../shared/lib/bagStore';
import { flyToBag } from '../shared/lib/flyToBag';
import GameStory from '../features/game/components/GameStory';
import GameFacts from '../features/game/components/GameFacts';
import '../features/game/game.css';
import '../features/game/gamebox.css';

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
        <Link to="/#top" className="gn-g-back">ارجع لقاعة الألعاب</Link>
      </main>
    );
  }
  // key: a different game remounts everything (scroll state, stage, etc.).
  return <GameContent key={game.slug} game={game} />;
}

function GameContent({ game }: { game: Game }) {
  const storyRef = useRef<HTMLElement>(null);
  const endRef = useRef<HTMLElement>(null);
  const [showBar, setShowBar] = useState(false);
  const [added, setAdded] = useState(false);

  const idx = GAMES.findIndex((g) => g.slug === game.slug);
  const next = GAMES[(idx + 1) % GAMES.length];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // The sticky buy bar: after the hero part of the story, until the closing section is near.
  useEffect(() => {
    const story = storyRef.current!;
    const end = endRef.current!;
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;
      setShowBar(y > story.offsetTop + vh * 0.7 && absTop(end) - y > vh * 0.55);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const addTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(addTimer.current), []);
  const addToBag = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      // the poster flies to the bag; the counter changes when it lands
      flyToBag(e.currentTarget, game.imageUrl, () => bag.add(game.slug));
      setAdded(true);
      window.clearTimeout(addTimer.current);
      addTimer.current = window.setTimeout(() => setAdded(false), 1800);
    },
    [game.slug, game.imageUrl]
  );

  const AddLabel = added ? 'اتضافت للسلة ✓' : 'أضف للسلة';

  return (
    <main id="main" className="gn-game" data-accent={game.accent}>
      <SiteNav />

      {/* ---------- One continuous story: hero box -> opens -> beside the table -> its cards land on it -> rules ---------- */}
      <GameStory game={game} addLabel={AddLabel} onAdd={addToBag} sectionRef={storyRef} />

      {/* ---------- Players, time, age ---------- */}
      <GameFacts game={game} />

      {/* ---------- 5. Tip ---------- */}
      <section className="gn-g-tip">
        <div className="gn-g-wrap">
          <span className="gn-g-kicker">٠٣</span>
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
