import { useEffect } from 'react';
import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';

export default function NotFound() {
  useEffect(() => {
    document.title = 'الصفحة مش موجودة | Game Night';
  }, []);

  return (
    <>
      <SiteNav />
      <main
        id="main"
        style={{ minHeight: '70vh', display: 'grid', placeContent: 'center', justifyItems: 'center', gap: 16, textAlign: 'center', padding: '120px 24px 60px' }}
      >
        <p style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#C8462A' }}>٤٠٤</p>
        <h1 style={{ margin: 0, fontSize: 'clamp(44px, 8vw, 96px)', lineHeight: 1, fontWeight: 800 }}>الصفحة دي مش موجودة</h1>
        <p style={{ margin: 0, fontSize: 20, opacity: 0.8 }}>يمكن اللينك قديم، أو الورقة دي لسه ما اتوزّعتش.</p>
        <a
          href="/"
          style={{ marginTop: 12, padding: '14px 32px', borderRadius: 999, background: '#C8462A', color: '#FDFBEF', fontSize: 19, fontWeight: 800 }}
        >
          ارجع للرئيسية
        </a>
      </main>
      <SiteFooter />
    </>
  );
}
