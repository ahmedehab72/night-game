import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GAMES } from '../../../shared/data/games';
import { matchesQuery } from '../../../shared/lib/arabic';

const ar = (n: number) => n.toLocaleString('ar-EG');

export default function RulesLibrary() {
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    if (!q.trim()) return GAMES;
    return GAMES.filter((g) =>
      matchesQuery([g.nameAr, g.nameEn, g.tagline, g.desc, g.tip, ...g.rules.flatMap((r) => [r.title, r.body])].join(' '), q)
    );
  }, [q]);

  return (
    <section className="gn-s gn-s-rules" id="rules">
      <div className="gn-s-wrap">
        <h2 className="gn-s-h2">مكتبة القواعد</h2>
        <p className="gn-s-lead">نسيت إزاي بتتلعب؟ دوّر على اللعبة أو على أي كلمة في القواعد.</p>

        <label className="gn-s-search">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="مثلًا: أونو، سحب، نقط، قطة…" aria-label="دوّر في القواعد" />
        </label>
        <p className="gn-s-count" aria-live="polite">{q ? (results.length ? `${ar(results.length)} نتيجة` : 'مفيش نتايج') : ''}</p>

        <div className="gn-s-acc">
          {results.map((g) => (
            <details key={g.slug} open={Boolean(q) && results.length === 1}>
              <summary>
                <img src={g.imageUrl} alt="" width={44} height={59} loading="lazy" />
                <span>
                  <b>{g.nameAr}</b>
                  <small>{g.tagline}</small>
                </span>
                <i aria-hidden="true" />
              </summary>
              <div className="gn-s-acc-body">
                <ol>
                  {g.rules.map((r) => (
                    <li key={r.title}>
                      <strong>{r.title}</strong>
                      <span>{r.body}</span>
                    </li>
                  ))}
                </ol>
                <p className="gn-s-acc-tip"><b>نصيحة: </b>{g.tip}</p>
                <Link to={`/game/${g.slug}`} className="gn-s-link">صفحة اللعبة كاملة ←</Link>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
