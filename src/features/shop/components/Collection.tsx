import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GAMES, formatPrice, type Game } from '../../../shared/data/games';
import AddButton from './AddButton';

type Players = 'all' | '2' | '34' | '5';
type Time = 'all' | 'quick' | 'long';
type View = 'grid' | 'list';

const ar = (n: number) => n.toLocaleString('ar-EG');
const range = (a: number, b: number) => (a === b ? ar(a) : `${ar(a)}–${ar(b)}`);

const PLAYERS: { id: Players; label: string }[] = [
  { id: 'all', label: 'أي عدد' },
  { id: '2', label: 'اتنين' },
  { id: '34', label: '٣ أو ٤' },
  { id: '5', label: 'جماعة (٥+)' },
];
const TIMES: { id: Time; label: string }[] = [
  { id: 'all', label: 'أي مدة' },
  { id: 'quick', label: 'سريعة (حتى ٣٠ دقيقة)' },
  { id: 'long', label: 'طويلة (٤٥+ دقيقة)' },
];

function matches(g: Game, p: Players, t: Time) {
  const okP =
    p === 'all' ||
    (p === '2' && g.players.min <= 2 && g.players.max >= 2) ||
    (p === '34' && g.players.min <= 4 && g.players.max >= 3) ||
    (p === '5' && g.players.max >= 5);
  const okT = t === 'all' || (t === 'quick' && g.minutes.min <= 30) || (t === 'long' && g.minutes.max >= 45);
  return okP && okT;
}

export default function Collection() {
  const [players, setPlayers] = useState<Players>('all');
  const [time, setTime] = useState<Time>('all');
  const [view, setView] = useState<View>('grid');
  const list = useMemo(() => GAMES.filter((g) => matches(g, players, time)), [players, time]);

  return (
    <section className="gn-s gn-s-collection" id="collection">
      <div className="gn-s-wrap">
        <span className="gn-s-kicker">٠٤</span>
        <h2 className="gn-s-h2">كام لاعب الليلة؟</h2>
        <p className="gn-s-lead">قولنا عددكم ووقتكم، ونرتّبلك الألعاب اللي تنفع.</p>

        <div className="gn-s-filters">
          <div className="gn-s-seg" role="radiogroup" aria-label="عدد اللاعبين">
            {PLAYERS.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={players === o.id} className={players === o.id ? 'is-on' : ''} onClick={() => setPlayers(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
          <div className="gn-s-seg is-light" role="radiogroup" aria-label="مدة اللعب">
            {TIMES.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={time === o.id} className={time === o.id ? 'is-on' : ''} onClick={() => setTime(o.id)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div className="gn-s-bar">
          <p aria-live="polite">{list.length === 0 ? 'مفيش نتايج' : `${ar(list.length)} ${list.length === 1 ? 'لعبة' : 'ألعاب'}`}</p>
          <div className="gn-s-view" role="group" aria-label="طريقة العرض">
            <button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} onClick={() => setView('grid')}>شبكة</button>
            <button type="button" className={view === 'list' ? 'is-on' : ''} aria-pressed={view === 'list'} onClick={() => setView('list')}>قائمة</button>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="gn-s-empty">
            <p>مفيش لعبة بالمواصفات دي.</p>
            <button type="button" className="gn-s-link" onClick={() => { setPlayers('all'); setTime('all'); }}>امسح الفلتر</button>
          </div>
        ) : (
          <ul className={`gn-s-grid is-${view}`}>
            {list.map((g) => (
              <li key={g.slug} className="gn-s-card" data-accent={g.accent}>
                <Link to={`/game/${g.slug}`} className="gn-s-card-link">
                  <img src={g.imageUrl} alt="" width={300} height={400} loading="lazy" />
                  <span className="gn-s-card-text">
                    <small>{g.nameEn}</small>
                    <h3>{g.nameAr}</h3>
                    <span className="gn-s-card-tag">{g.tagline}</span>
                  </span>
                </Link>
                <ul className="gn-s-chips">
                  <li>{range(g.players.min, g.players.max)} لاعبين</li>
                  <li>{range(g.minutes.min, g.minutes.max)} دقيقة</li>
                  <li>من {ar(g.age)}</li>
                </ul>
                <div className="gn-s-card-buy">
                  <b>{formatPrice(g.price)}</b>
                  <AddButton slug={g.slug} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
