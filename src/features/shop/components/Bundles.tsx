import { BUNDLES, bundleFullPrice } from '../../../shared/data/catalog';
import { formatPrice, getGame } from '../../../shared/data/games';
import AddButton from './AddButton';

export default function Bundles() {
  return (
    <section className="gn-s gn-s-bundles" id="bundles">
      <div className="gn-s-wrap">
        <h2 className="gn-s-h2">باقات الليلة</h2>
        <p className="gn-s-lead">كذا لعبة في علبة واحدة، بسعر أقل من لو اشتريتهم لوحدهم.</p>

        <ul className="gn-s-bundle-list">
          {BUNDLES.map((b) => {
            const games = b.games.map((s) => getGame(s)!);
            const full = bundleFullPrice(b);
            return (
              <li key={b.slug} className="gn-s-bundle">
                <div className="gn-s-fan" aria-hidden="true">
                  {games.map((g, i) => (
                    <img key={g.slug} src={g.imageUrl} alt="" width={200} height={267} loading="lazy"
                      style={{ ['--i' as string]: i, ['--n' as string]: games.length }} />
                  ))}
                </div>
                <h3>{b.nameAr}</h3>
                <p>{b.tagline}</p>
                <ul className="gn-s-bundle-games">
                  {games.map((g) => (
                    <li key={g.slug}>{g.nameAr}</li>
                  ))}
                </ul>
                <div className="gn-s-bundle-buy">
                  <span className="gn-s-bundle-price">
                    <b>{formatPrice(b.price)}</b>
                    <s>{formatPrice(full)}</s>
                  </span>
                  <span className="gn-s-save">وفّر {formatPrice(full - b.price)}</span>
                </div>
                <AddButton slug={b.slug} className="is-wide" label="أضف الباقة للسلة" />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
