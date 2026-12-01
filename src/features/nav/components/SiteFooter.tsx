import { useState } from 'react';
import '../site-footer.css';

// FAQ answers are placeholder copy: replace with the real policies before launch.
const FAQ = [
  { q: 'الشحن بياخد قد إيه؟', a: 'من ٢ لـ٤ أيام عمل داخل مصر. بنبعتلك رسالة أول ما الطلب يتشحن.' },
  { q: 'ينفع أرجّع اللعبة؟', a: 'ينفع خلال ١٤ يوم لو العلبة متفتحتش ولسه زي ما جتلك.' },
  { q: 'الدفع إزاي؟', a: 'الدفع عند الاستلام. الدفع بالكارت هيتضاف قريب.' },
];

export default function SiteFooter() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState(false);

  return (
    <footer className="gn-foot">
      <div className="gn-foot-wrap">
        <div className="gn-foot-brand">
          <a className="gn-foot-logo" href="/#top">
            <img src="/brand/logo.webp" alt="Game Night، ليلة لعب" width={1262} height={641} loading="lazy" />
          </a>
          <p>متجر ألعاب ورقية لليالي الكويسة.</p>

          <form
            className="gn-foot-news"
            onSubmit={(e) => {
              e.preventDefault();
              // Design only: nothing is sent anywhere yet.
              setDone(true);
            }}
          >
            <label htmlFor="gn-news">خلّيك عارف بأي لعبة جديدة</label>
            {done ? (
              <p className="gn-foot-thanks">شكرًا! هنبعتلك لما تيجي لعبة جديدة. ✓</p>
            ) : (
              <div>
                <input id="gn-news" type="email" required placeholder="إيميلك" value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
                <button type="submit">اشترك</button>
              </div>
            )}
          </form>
        </div>

        <nav className="gn-foot-links" aria-label="روابط">
          <h3>تصفّح</h3>
          <a href="/#hall">القاعة</a>
          <a href="/#collection">الألعاب</a>
          <a href="/bundles">الباقات</a>
          <a href="/rules">مكتبة القواعد</a>
        </nav>

        <div className="gn-foot-faq">
          <h3>أسئلة بتتكرر</h3>
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
      <p className="gn-foot-copy">© Game Night. موقع تجريبي، مفيش دفع حقيقي.</p>
    </footer>
  );
}
