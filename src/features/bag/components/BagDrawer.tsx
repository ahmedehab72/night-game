import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import '../bag.css';
import { FREE_SHIPPING_FROM, getItem, shippingFor } from '../../../shared/data/catalog';
import { formatPrice } from '../../../shared/data/games';
import { bag, bagCount, bagDrawer, bagSubtotal, useBag, useBagDrawer } from '../../../shared/lib/bagStore';

const ar = (n: number) => n.toLocaleString('ar-EG');

export default function BagDrawer() {
  const open = useBagDrawer();
  const lines = useBag();
  const closeRef = useRef<HTMLButtonElement>(null);

  const count = bagCount(lines);
  const subtotal = bagSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const toFree = Math.max(0, FREE_SHIPPING_FROM - subtotal);

  // Esc closes; focus moves into the drawer when it opens and the page behind stops scrolling.
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        bagDrawer.close();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')
      ).filter((el) => el.tabIndex >= 0);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    // The panel is still visibility:hidden for the first frame of its slide-in, so focus a beat later.
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 60);
    document.documentElement.classList.add('gn-bag-open');
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('gn-bag-open');
      opener?.focus?.();
    };
  }, [open]);

  return (
    <>
      <div className={`gn-bag-backdrop${open ? ' is-open' : ''}`} onClick={bagDrawer.close} aria-hidden="true" />
      <aside ref={panelRef} className={`gn-bag${open ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-label="السلة" aria-hidden={!open}>
        <header className="gn-bag-head">
          <h2>
            السلة <span>{ar(count)}</span>
          </h2>
          <button ref={closeRef} type="button" className="gn-bag-x" onClick={bagDrawer.close} aria-label="اقفل السلة" tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="gn-bag-empty">
            <p>السلة فاضية.</p>
            <p>اتمشّى في القاعة واختار لعبة ليلتك.</p>
            <a href="/#hall" className="gn-bag-btn" onClick={bagDrawer.close} tabIndex={open ? 0 : -1}>ادخل القاعة</a>
          </div>
        ) : (
          <>
            {shipping > 0 ? (
              <p className="gn-bag-ship">
                فاضل <b>{formatPrice(toFree)}</b> على الشحن المجاني
                <i style={{ ['--p' as string]: Math.min(1, subtotal / FREE_SHIPPING_FROM) }} />
              </p>
            ) : (
              <p className="gn-bag-ship is-free">الشحن عليك مجاني ✓</p>
            )}

            <ul className="gn-bag-lines">
              {lines.map((l) => {
                const item = getItem(l.slug)!;
                return (
                  <li key={l.slug}>
                    <img src={item.image} alt="" width={56} height={74} />
                    <div className="gn-bag-info">
                      <Link to={item.href} onClick={bagDrawer.close} tabIndex={open ? 0 : -1}>{item.name}</Link>
                      <small>{item.kind === 'bundle' ? item.sub : item.sub}</small>
                      <div className="gn-bag-qty">
                        <button type="button" onClick={() => bag.setQty(l.slug, l.qty - 1)} aria-label="قلّل" tabIndex={open ? 0 : -1}>−</button>
                        <span>{ar(l.qty)}</span>
                        <button type="button" onClick={() => bag.setQty(l.slug, l.qty + 1)} aria-label="زوّد" tabIndex={open ? 0 : -1}>+</button>
                      </div>
                    </div>
                    <div className="gn-bag-side">
                      <b>{formatPrice(item.price * l.qty)}</b>
                      <button type="button" className="gn-bag-rm" onClick={() => bag.remove(l.slug)} tabIndex={open ? 0 : -1}>شيل</button>
                    </div>
                  </li>
                );
              })}
            </ul>

            <footer className="gn-bag-foot">
              <dl>
                <div><dt>المجموع</dt><dd>{formatPrice(subtotal)}</dd></div>
                <div><dt>الشحن</dt><dd>{shipping === 0 ? 'مجاني' : formatPrice(shipping)}</dd></div>
                <div className="is-total"><dt>الإجمالي</dt><dd>{formatPrice(subtotal + shipping)}</dd></div>
              </dl>
              <Link to="/checkout" className="gn-bag-btn" onClick={bagDrawer.close} tabIndex={open ? 0 : -1}>كمّل للدفع</Link>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
