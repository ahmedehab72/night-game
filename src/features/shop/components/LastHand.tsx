import { Link } from 'react-router-dom';
import { FREE_SHIPPING_FROM, getItem, shippingFor } from '../../../shared/data/catalog';
import { formatPrice } from '../../../shared/data/games';
import { bagCount, bagDrawer, bagSubtotal, useBag } from '../../../shared/lib/bagStore';

const ar = (n: number) => n.toLocaleString('ar-EG');

/** Final chapter: the bag as "your last hand" and the way to checkout. */
export default function LastHand() {
  const lines = useBag();
  const count = bagCount(lines);
  const subtotal = bagSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const shown = lines.slice(0, 5).map((l) => getItem(l.slug)!);

  return (
    <section className="gn-s gn-s-last" id="last-hand">
      <div className="gn-s-wrap gn-s-last-grid">
        <div>
          <span className="gn-s-kicker">٠٦</span>
          <h2 className="gn-s-h2">آخر ورقة</h2>
          {count === 0 ? (
            <>
              <p className="gn-s-lead">إيدك فاضية دلوقتي. اختار لعبة وارجع نقفل الليلة.</p>
              <a href="/#collection" className="gn-s-cta">اختار لعبة</a>
            </>
          ) : (
            <>
              <p className="gn-s-lead">
                معاك {ar(count)} {count === 1 ? 'لعبة' : 'ألعاب'} في السلة.
                {shipping === 0 ? ' الشحن عليك مجاني.' : ` فاضل ${formatPrice(FREE_SHIPPING_FROM - subtotal)} على الشحن المجاني.`}
              </p>
              <div className="gn-s-last-actions">
                <Link to="/checkout" className="gn-s-cta">اقفل الليلة · {formatPrice(subtotal + shipping)}</Link>
                <button type="button" className="gn-s-link" onClick={bagDrawer.open}>راجع السلة</button>
              </div>
            </>
          )}
        </div>

        <div className="gn-s-hand" aria-hidden="true">
          {count === 0 ? (
            <div className="gn-s-hand-empty">♠ ♥ ♦ ♣</div>
          ) : (
            shown.map((it, i) => (
              <img key={it.slug} src={it.image} alt="" width={180} height={240}
                style={{ ['--i' as string]: i, ['--n' as string]: shown.length }} />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
