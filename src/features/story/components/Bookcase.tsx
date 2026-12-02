import type { Game } from '../../../shared/data/games';

// Spine sizes (px at desktop scale) so the shelf looks like real books of different thickness.
const BOOK: Record<string, { w: number; h: number; tilt?: number }> = {
  uno: { w: 44, h: 196 },
  scrabble: { w: 58, h: 214 },
  kotshina: { w: 38, h: 176, tilt: 2 },
  domino: { w: 50, h: 204 },
  dobble: { w: 40, h: 184 },
  'exploding-kittens': { w: 56, h: 208 },
  taboo: { w: 46, h: 190, tilt: -2 },
  'monopoly-deal': { w: 54, h: 200 },
};
const SHELVES = [
  ['uno', 'scrabble', 'kotshina'],
  ['domino', 'dobble', 'exploding-kittens'],
  ['taboo', 'monopoly-deal'],
];

interface Props {
  games: Game[];
  /** Slugs whose box is on the table. */
  onTable: Set<string>;
  /** Pick a game: its box drops onto the table. Pick it again (the empty gap) to put it back. */
  onPick(slug: string): void;
}

/**
 * A tall bookcase with the games standing like books. Pull one out and its box lands on the table; the gap
 * it leaves on the shelf is a button to put it back.
 */
export default function Bookcase({ games, onTable, onPick }: Props) {
  const bySlug = new Map(games.map((g) => [g.slug, g]));
  return (
    <div className="gn-bc" role="group" aria-label="مكتبة الألعاب">
      <div className="gn-bc-crown" aria-hidden="true" />
      <div className="gn-bc-body">
        {SHELVES.map((row, si) => (
          <div className="gn-bc-shelf" key={si}>
            <ul className="gn-bc-books">
              {row.map((slug) => {
                const g = bySlug.get(slug);
                if (!g) return null;
                const spec = BOOK[slug] ?? { w: 46, h: 190 };
                const placed = onTable.has(slug);
                return (
                  <li key={slug}>
                    <button
                      type="button"
                      className={`gn-bc-book${placed ? ' is-placed' : ''}`}
                      data-accent={g.accent}
                      style={{ ['--w' as string]: `${spec.w}px`, ['--h' as string]: `${spec.h}px`, ['--tilt' as string]: `${spec.tilt ?? 0}deg` }}
                      aria-pressed={placed}
                      aria-label={placed ? `رجّع ${g.nameAr} للمكتبة` : `نزّل ${g.nameAr} على الترابيزة`}
                      onClick={() => onPick(slug)}
                    >
                      <span className="gn-bc-spine">
                        <i className="gn-bc-band is-top" aria-hidden="true" />
                        <span className="gn-bc-spine-label">
                          <b>{g.nameAr}</b>
                          <small>{g.nameEn}</small>
                        </span>
                        <i className="gn-bc-band is-bottom" aria-hidden="true" />
                      </span>
                      <span className="gn-bc-gap" aria-hidden="true">+</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <i className="gn-bc-board" aria-hidden="true" />
          </div>
        ))}
      </div>
      <div className="gn-bc-plinth" aria-hidden="true" />
    </div>
  );
}
