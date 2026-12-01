const ar = (n: number) => n.toLocaleString('ar-EG');

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

interface Props {
  value: number;
  onChange(n: number): void;
}

/**
 * Top-down card table: one chair per player, spread evenly round the felt, each with a
 * little hand of cards dealt toward the middle. − / + in the centre and the number chips
 * below set the count; chairs slide to their new places and new players are dealt in.
 */
export default function PlayersTable({ value, onChange }: Props) {
  const set = (n: number) => onChange(Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n)));

  return (
    <div className="gn-pt">
      <div className="gn-pt-table" aria-hidden="true">
        <div className="gn-pt-felt" />
        {Array.from({ length: MAX_PLAYERS }, (_, k) => {
          const on = k < value;
          // Active chairs are spread evenly, the first at the bottom; unused ones wait where a 10-seat table would put them.
          const a = on ? 180 + (k * 360) / value : 180 + k * 36;
          const rad = (a * Math.PI) / 180;
          return (
            <div
              key={k}
              className={`gn-pt-seat${on ? ' is-on' : ''}`}
              style={{
                transform: `rotate(${a}deg) translateY(calc(var(--S) * -0.405)) rotate(${-a}deg)`,
                // offset of this player's cards toward the centre of the table
                ['--hx' as string]: (-Math.sin(rad) * 0.088).toFixed(4),
                ['--hy' as string]: (Math.cos(rad) * 0.088).toFixed(4),
                ['--ha' as string]: `${a}deg`,
                transitionDelay: on ? `${(k % 4) * 40}ms` : '0ms',
              }}
            >
              <span className="gn-pt-hand" />
              <span className="gn-pt-chair">
                <svg viewBox="0 0 24 24" width="60%" height="60%" fill="currentColor">
                  <circle cx="12" cy="8" r="4.2" />
                  <path d="M3.8 21c.9-4.6 4.2-7.2 8.2-7.2s7.3 2.6 8.2 7.2z" />
                </svg>
              </span>
            </div>
          );
        })}
      </div>

      {/* Controls sit on top of the felt; they are the accessible part of the widget. */}
      <div className="gn-pt-center">
        <button type="button" className="gn-pt-step" onClick={() => set(value - 1)} disabled={value <= MIN_PLAYERS} aria-label="لاعب أقل">
          −
        </button>
        <output className="gn-pt-count" aria-live="polite">
          <b>{ar(value)}</b>
          <small>لاعبين</small>
        </output>
        <button type="button" className="gn-pt-step" onClick={() => set(value + 1)} disabled={value >= MAX_PLAYERS} aria-label="لاعب زيادة">
          +
        </button>
      </div>

      <div className="gn-pt-chips" role="radiogroup" aria-label="عدد اللاعبين">
        {Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={n === value} className={n === value ? 'is-on' : ''} onClick={() => set(n)}>
            {ar(n)}
          </button>
        ))}
      </div>
    </div>
  );
}
