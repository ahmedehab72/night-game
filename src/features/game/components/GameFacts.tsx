import { useEffect, useRef, useState } from 'react';
import type { Game } from '../../../shared/data/games';

const ar = (n: number) => n.toLocaleString('ar-EG');
const range = (a: number, b: number) => (a === b ? ar(a) : `${ar(a)}–${ar(b)}`);
const MAX_PLAYERS = 10;
const CLOCK_MINUTES = 90; // the ring is a 90-minute dial

/**
 * Players, time and age as little pictures that play once when they scroll into view:
 * people icons light up for the player counts the game supports, a dial arc fills for the
 * playing time, and an age badge pops in.
 */
export default function GameFacts({ game }: { game: Game }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current!;
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const { min: pMin, max: pMax } = game.players;
  const { min: tMin, max: tMax } = game.minutes;
  const start = Math.min(1, tMin / CLOCK_MINUTES);
  const len = Math.max(0.05, Math.min(1 - start, (tMax - tMin) / CLOCK_MINUTES));

  return (
    <section className={`gn-gf${seen ? ' is-in' : ''}`} ref={ref} aria-label="معلومات اللعبة">
      <div className="gn-g-wrap gn-gf-grid">
        <div className="gn-gf-tile">
          <h3>لاعبين</h3>
          <div className="gn-gf-people" role="img" aria-label={`من ${pMin} إلى ${pMax} لاعبين`}>
            {Array.from({ length: MAX_PLAYERS }, (_, i) => {
              const n = i + 1;
              const on = n >= pMin && n <= pMax;
              return (
                <svg key={n} viewBox="0 0 24 24" className={on ? 'is-on' : ''} style={{ ['--i' as string]: n - pMin }} aria-hidden="true">
                  <circle cx="12" cy="7.5" r="4.2" />
                  <path d="M3.6 22c.9-5 4.4-7.6 8.4-7.6s7.5 2.6 8.4 7.6z" />
                </svg>
              );
            })}
          </div>
          <p className="gn-gf-val"><b>{range(pMin, pMax)}</b> لاعبين</p>
        </div>

        <div className="gn-gf-tile">
          <h3>مدة الجولة</h3>
          <svg className="gn-gf-dial" viewBox="0 0 100 100" role="img" aria-label={`من ${tMin} إلى ${tMax} دقيقة`}>
            <circle className="gn-gf-track" cx="50" cy="50" r="40" pathLength={100} />
            <circle
              className="gn-gf-arc"
              cx="50"
              cy="50"
              r="40"
              pathLength={100}
              transform="rotate(-90 50 50)"
              style={{ ['--len' as string]: len * 100, ['--off' as string]: -start * 100 }}
            />
            {[0, 30, 60].map((m) => {
              const a = ((m / CLOCK_MINUTES) * 360 - 90) * (Math.PI / 180);
              return <circle key={m} className="gn-gf-tick" cx={50 + 47 * Math.cos(a)} cy={50 + 47 * Math.sin(a)} r="1.6" />;
            })}
            <text x="50" y="55" textAnchor="middle" className="gn-gf-dial-n">{range(tMin, tMax)}</text>
          </svg>
          <p className="gn-gf-val">دقيقة للجولة</p>
        </div>

        <div className="gn-gf-tile">
          <h3>السن</h3>
          <div className="gn-gf-age" role="img" aria-label={`من سن ${game.age}`}>
            <span>+{ar(game.age)}</span>
          </div>
          <p className="gn-gf-val">من سن <b>{ar(game.age)}</b></p>
        </div>
      </div>
    </section>
  );
}
