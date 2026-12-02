import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../shelf.css';
import { GAMES, type Game } from '../../../shared/data/games';

type Time = 'all' | 'quick' | 'long';

const ar = (n: number) => n.toLocaleString('ar-EG');
const range = (a: number, b: number) => (a === b ? ar(a) : `${ar(a)}–${ar(b)}`);

const PLAYER_OPTS: (number | null)[] = [null, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const TIMES: { id: Time; label: string }[] = [
  { id: 'all', label: 'أي مدة' },
  { id: 'quick', label: 'سريعة' },
  { id: 'long', label: 'طويلة' },
];
const SPINE: Record<Game['accent'], string> = { orange: '#a93a21', green: '#183a38', cream: '#cdbf9c' };

function fit(g: Game, n: number | null, t: Time) {
  const okPlayers = n === null || (n >= g.players.min && n <= g.players.max);
  const okTime = t === 'all' || (t === 'quick' && g.minutes.min <= 30) || (t === 'long' && g.minutes.max >= 45);
  let why: string | null = null;
  if (!okPlayers) why = `من ${range(g.players.min, g.players.max)} لاعبين بس`;
  else if (!okTime) why = `مدتها ${range(g.minutes.min, g.minutes.max)} دقيقة`;
  return { ok: okPlayers && okTime, why };
}

/**
 * "How many tonight?" as a shelf of game boxes. Pick the number of players and the boxes that do not
 * fit sink and grey out; the shelf slides to the first one that does. Scroll/drag/arrow-keys to browse:
 * the box in the middle comes forward and its details show underneath.
 */
export default function GameShelf() {
  const navigate = useNavigate();
  const [players, setPlayers] = useState<number | null>(null);
  const [time, setTime] = useState<Time>('all');
  const [active, setActive] = useState(0);
  const scrollerRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const firstRun = useRef(true);

  const rated = useMemo(() => GAMES.map((g) => ({ g, ...fit(g, players, time) })), [players, time]);
  const fitting = rated.filter((r) => r.ok).length;

  // Slide the shelf so box i is in the middle (delta-based, so it works the same in RTL).
  const center = useCallback((i: number) => {
    const sc = scrollerRef.current;
    const el = itemRefs.current[i];
    if (!sc || !el) return;
    const r = sc.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    sc.scrollTo({ left: sc.scrollLeft + (b.left + b.width / 2 - (r.left + r.width / 2)), behavior: 'smooth' });
  }, []);

  // Per-box depth effect from its distance to the middle, and which box is "active".
  const layout = useCallback(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const r = sc.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    let best = 0;
    let bestDist = Infinity;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const b = el.getBoundingClientRect();
      const c = b.left + b.width / 2;
      const d = (c - cx) / (b.width + 28);
      const a = Math.min(Math.abs(d), 2.4);
      const t = el.firstElementChild as HTMLElement;
      t.style.setProperty('--sc', (1.06 - a * 0.13).toFixed(3));
      t.style.setProperty('--ry', `${(-Math.max(-1.4, Math.min(1.4, d)) * 22).toFixed(1)}deg`);
      t.style.setProperty('--dim', (1 - Math.min(a, 2) * 0.1).toFixed(3));
      if (Math.abs(c - cx) < bestDist) {
        bestDist = Math.abs(c - cx);
        best = i;
      }
    });
    setActive((prev) => (prev === best ? prev : best));
  }, []);

  useEffect(() => {
    const sc = scrollerRef.current!;
    let raf = 0;
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), layout()));
    };
    layout();
    sc.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      sc.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [layout]);

  // When the filter changes, bring the first box that fits to the middle.
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const i = rated.findIndex((r) => r.ok);
    if (i >= 0) center(i);
  }, [players, time]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mouse drag to browse (touch and trackpads scroll natively).
  const drag = useRef({ x: 0, left: 0, on: false, moved: false });
  const onPointerDown = (e: React.PointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft, on: true, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d.on) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      e.currentTarget.classList.add('is-drag');
    }
    if (d.moved) e.currentTarget.scrollLeft = d.left - dx;
  };
  const endDrag = (e: React.PointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    e.currentTarget.classList.remove('is-drag');
    // a drag must not count as a click on the box under the pointer
    if (d.moved) window.setTimeout(() => (d.moved = false), 0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    // The page is RTL: left = next, right = previous.
    if (e.key === 'ArrowLeft') center(Math.min(GAMES.length - 1, active + 1));
    else if (e.key === 'ArrowRight') center(Math.max(0, active - 1));
    else return;
    e.preventDefault();
  };

  return (
    <section className="gn-s gn-s-shelf" id="collection">
      <div className="gn-s-wrap">
        <span className="gn-s-kicker">٠٤</span>
        {/* <h2 className="gn-s-h2">كام لاعب الليلة؟</h2>
        <p className="gn-s-lead">اختار عددكم، والرف يبيّنلك الألعاب اللي بتنفع.</p>

        <div className="gn-sh-filters">
          <div className="gn-sh-chips" role="radiogroup" aria-label="عدد اللاعبين">
            {PLAYER_OPTS.map((n) => (
              <button key={n ?? 'any'} type="button" role="radio" aria-checked={players === n} className={players === n ? 'is-on' : ''} onClick={() => setPlayers(n)}>
                {n === null ? 'أي عدد' : ar(n)}
              </button>
            ))}
          </div>
          <div className="gn-sh-time" role="radiogroup" aria-label="مدة اللعب">
            {TIMES.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={time === o.id} className={time === o.id ? 'is-on' : ''} onClick={() => setTime(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="gn-sh-bar">
          <p className="gn-sh-count" aria-live="polite">
            {players === null && time === 'all' ? (
              <>٨ ألعاب على الرف</>
            ) : fitting === 0 ? (
              <>ولا لعبة بتنفع بالمواصفات دي</>
            ) : (
              <>
                <b>{ar(fitting)}</b> {fitting === 1 ? 'لعبة' : fitting === 2 ? 'لعبتين' : 'ألعاب'} بتنفع{players ? ` لـ${ar(players)} لاعبين` : ''}
              </>
            )}
          </p>
          <div className="gn-sh-arrows">
            <button type="button" className="gn-sh-nav" aria-label="اللعبة السابقة" onClick={() => center(Math.max(0, active - 1))} disabled={active === 0}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="13 6 19 12 13 18" />
              </svg>
            </button>
            <button type="button" className="gn-sh-nav" aria-label="اللعبة التالية" onClick={() => center(Math.min(GAMES.length - 1, active + 1))} disabled={active === GAMES.length - 1}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="11 18 5 12 11 6" />
              </svg>
            </button>
          </div>
        </div> */}
      </div>

      <div className="gn-sh-stage" onKeyDown={onKeyDown}>
        <ul
          className="gn-sh-scroller"
          ref={scrollerRef}
          aria-label="رف الألعاب"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={endDrag}
        >
          {rated.map(({ g: game, ok, why }, i) => (
            <li
              key={game.slug}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className={`gn-sh-item${i === active ? ' is-active' : ''}${ok ? '' : ' is-off'}`}
            >
              <div className="gn-sh-3d">
                <button
                  type="button"
                  className="gn-sh-box"
                  style={{ ['--spine' as string]: SPINE[game.accent] }}
                  aria-label={`${game.nameAr}${ok ? '' : ` (${why})`}${i === active ? '، دوس تاني تفتحها' : ''}`}
                  onClick={() => {
                    if (drag.current.moved) return;
                    if (i === active) navigate(`/game/${game.slug}`);
                    else center(i);
                  }}
                >
                  <i className="gn-sh-spine is-l" aria-hidden="true" />
                  <i className="gn-sh-spine is-r" aria-hidden="true" />
                  <img src={game.imageUrl} alt="" width={300} height={400} draggable={false} loading="lazy" />
                </button>
              </div>
              {!ok && <span className="gn-sh-tag">{why}</span>}
            </li>
          ))}
        </ul>
        <div className="gn-sh-board" aria-hidden="true" />
      </div>

    </section>
  );
}
