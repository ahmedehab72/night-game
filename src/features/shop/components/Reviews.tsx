import { useRef } from 'react';
import { getGame } from '../../../shared/data/games';
import { REVIEWS } from '../../../shared/data/reviews.sample';

export default function Reviews() {
  const marqueeRef = useRef<HTMLDivElement>(null);

  function setMarqueeSpeed(speed: number) {
    marqueeRef.current?.getAnimations()[0]?.updatePlaybackRate(speed);
  }

  return (
    <section className="gn-s gn-s-reviews" id="reviews">
      <div className="gn-s-wrap">
        <span className="gn-s-kicker">٠٥</span>
        <h2 className="gn-s-h2">ليالي لعبوها</h2>
      </div>
      <div
        className="gn-s-marquee-wrap"
        role="region"
        aria-label="آراء"
        tabIndex={0}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setMarqueeSpeed(0.65);
        }}
        onPointerLeave={() => setMarqueeSpeed(1)}
      >
        {/* The second copy makes the loop seamless. */}
        <div className="gn-s-marquee" ref={marqueeRef}>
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
