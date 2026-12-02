import { getGame } from '../../../shared/data/games';
import { REVIEWS } from '../../../shared/data/reviews.sample';

export default function Reviews() {
  return (
    <section className="gn-s gn-s-reviews" id="reviews">
      <div className="gn-s-wrap">
        <span className="gn-s-kicker">٠٦</span>
        <h2 className="gn-s-h2">ليالي لعبوها</h2>
      </div>
      {/* Scrolls by itself; pauses on hover/focus. The second copy only exists to make the loop seamless. */}
      <div className="gn-s-marquee-wrap" role="region" aria-label="آراء" tabIndex={0}>
        <div className="gn-s-marquee">
          {[false, true].map((copy) => (
            <ul key={String(copy)} className="gn-s-reviews-row" aria-hidden={copy || undefined}>
              {REVIEWS.map((r) => (
                <li key={r.name} className="gn-s-review">
                  <div className="gn-s-stars" role="img" aria-label={`${r.stars} من 5`}>
                    {'★★★★★'.slice(0, r.stars)}
                    <span>{'★★★★★'.slice(r.stars)}</span>
                  </div>
                  <p>{r.text}</p>
                  <footer>
                    <b>{r.name}</b>
                    <span>{r.city} · {getGame(r.game)?.nameAr}</span>
                  </footer>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
