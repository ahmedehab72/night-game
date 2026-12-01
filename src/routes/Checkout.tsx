import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';
import { FREE_SHIPPING_FROM, getItem, shippingFor } from '../shared/data/catalog';
import { formatPrice } from '../shared/data/games';
import { bag, bagCount, bagDrawer, bagSubtotal, useBag, type BagLine } from '../shared/lib/bagStore';
import '../features/checkout/checkout.css';

const ar = (n: number) => n.toLocaleString('ar-EG');

interface Placed {
  id: string;
  total: number;
  lines: BagLine[];
}

/**
 * Checkout. DESIGN ONLY: nothing is sent anywhere and no payment is taken.
 * Submitting just clears the bag and shows the confirmation screen.
 */
export default function Checkout() {
  const lines = useBag();
  const [payment, setPayment] = useState<'cod' | 'card'>('cod');
  const [placed, setPlaced] = useState<Placed | null>(null);

  useEffect(() => {
    document.documentElement.classList.add('gn-page');
    document.body.classList.add('gn-page');
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove('gn-page');
      document.body.classList.remove('gn-page');
    };
  }, []);

  const subtotal = bagSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.reportValidity()) return;
    const id = `GN-${Math.floor(1000 + Math.random() * 9000)}`;
    setPlaced({ id, total, lines });
    bag.clear();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (placed) {
    return (
      <main id="main" className="gn-co gn-co-done">
        <SiteNav />
        <div className="gn-co-wrap">
          <div className="gn-co-card" aria-hidden="true">
            <span>♠</span>
          </div>
          <h1>الليلة بدأت!</h1>
          <p className="gn-co-lead">طلبك اتسجّل برقم <b dir="ltr">{placed.id}</b>. (ده تصميم تجريبي، مفيش طلب حقيقي اتبعت.)</p>
          <ul className="gn-co-recap">
            {placed.lines.map((l) => {
              const it = getItem(l.slug)!;
              return (
                <li key={l.slug}>
                  <img src={it.image} alt="" width={44} height={58} />
                  <span>{it.name}</span>
                  <b>× {ar(l.qty)}</b>
                </li>
              );
            })}
          </ul>
          <p className="gn-co-total">الإجمالي: <b>{formatPrice(placed.total)}</b></p>
          <Link to="/" className="gn-co-btn">ارجع للصفحة الرئيسية</Link>
        </div>
        <SiteFooter />
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main id="main" className="gn-co">
        <SiteNav />
        <div className="gn-co-wrap gn-co-empty">
          <h1>السلة فاضية</h1>
          <p className="gn-co-lead">اختار لعبة الأول وبعدين ارجع نقفل الليلة.</p>
          <a href="/#collection" className="gn-co-btn">شوف الألعاب</a>
        </div>
        <SiteFooter />
      </main>
    );
  }

  return (
    <main id="main" className="gn-co">
      <SiteNav />
      <div className="gn-co-wrap">
        <span className="gn-co-kicker">آخر ورقة</span>
        <h1>اقفل الليلة</h1>

        <div className="gn-co-grid">
          <form className="gn-co-form" onSubmit={onSubmit}>
            <fieldset>
              <legend>بياناتك</legend>
              <label>
                الاسم
                <input name="name" required autoComplete="name" minLength={3} placeholder="اسمك بالكامل" />
              </label>
              <label>
                رقم الموبايل
                <input name="phone" required type="tel" inputMode="numeric" autoComplete="tel" pattern="01[0-9]{9}" title="رقم موبايل مصري من ١١ رقم يبدأ بـ 01" placeholder="01xxxxxxxxx" dir="ltr" />
              </label>
              <div className="gn-co-row">
                <label>
                  المحافظة
                  <input name="city" required autoComplete="address-level1" placeholder="القاهرة" />
                </label>
                <label>
                  المنطقة
                  <input name="area" required autoComplete="address-level2" placeholder="مدينة نصر" />
                </label>
              </div>
              <label>
                العنوان بالتفصيل
                <textarea name="address" required rows={3} autoComplete="street-address" placeholder="الشارع، رقم العمارة، الدور، الشقة" />
              </label>
              <label>
                ملاحظات (اختياري)
                <input name="notes" placeholder="أي حاجة نعرفها عن التوصيل" />
              </label>
            </fieldset>

            <fieldset>
              <legend>الدفع</legend>
              <div className="gn-co-pay" role="radiogroup" aria-label="طريقة الدفع">
                <label className={payment === 'cod' ? 'is-on' : ''}>
                  <input type="radio" name="pay" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                  <b>الدفع عند الاستلام</b>
                  <small>ادفع كاش لما الطلب يوصلك.</small>
                </label>
                <label className={payment === 'card' ? 'is-on' : ''}>
                  <input type="radio" name="pay" checked={payment === 'card'} onChange={() => setPayment('card')} />
                  <b>كارت بنكي</b>
                  <small>شكل تصميم فقط.</small>
                </label>
              </div>
              {payment === 'card' && (
                <div className="gn-co-cardmock">
                  <p>الدفع بالكارت لسه مش متفعّل. الحقول دي للتصميم بس ومش بتاخد أي بيانات.</p>
                  <input disabled placeholder="•••• •••• •••• ••••" dir="ltr" aria-label="رقم الكارت (غير متاح)" />
                  <div className="gn-co-row">
                    <input disabled placeholder="MM / YY" dir="ltr" aria-label="تاريخ الانتهاء (غير متاح)" />
                    <input disabled placeholder="CVC" dir="ltr" aria-label="الرمز (غير متاح)" />
                  </div>
                </div>
              )}
            </fieldset>

            <button type="submit" className="gn-co-btn gn-co-place" disabled={payment === 'card'}>
              ضع آخر ورقة · {formatPrice(total)}
            </button>
            {payment === 'card' && <p className="gn-co-note">اختار الدفع عند الاستلام عشان تكمّل.</p>}
          </form>

          <aside className="gn-co-sum" aria-label="ملخص الطلب">
            <h2>طلبك ({ar(bagCount(lines))})</h2>
            <ul>
              {lines.map((l) => {
                const it = getItem(l.slug)!;
                return (
                  <li key={l.slug}>
                    <img src={it.image} alt="" width={52} height={69} />
                    <span>
                      <b>{it.name}</b>
                      <small>× {ar(l.qty)}</small>
                    </span>
                    <em>{formatPrice(it.price * l.qty)}</em>
                  </li>
                );
              })}
            </ul>
            <dl>
              <div><dt>المجموع</dt><dd>{formatPrice(subtotal)}</dd></div>
              <div><dt>الشحن</dt><dd>{shipping === 0 ? 'مجاني' : formatPrice(shipping)}</dd></div>
              <div className="is-total"><dt>الإجمالي</dt><dd>{formatPrice(total)}</dd></div>
            </dl>
            {shipping > 0 && <p className="gn-co-hint">فاضل {formatPrice(FREE_SHIPPING_FROM - subtotal)} على الشحن المجاني.</p>}
            <button type="button" className="gn-co-edit" onClick={bagDrawer.open}>
              عدّل السلة
            </button>
          </aside>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
