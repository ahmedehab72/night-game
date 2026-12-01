import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../story.css';
import type { StoryScene } from '../lib/storyScene';
import HallOverlay from '../../hall/components/HallOverlay';
import ShopSections from '../../shop/components/ShopSections';
import SiteFooter from '../../nav/components/SiteFooter';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export default function StoryPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<StoryScene | null>(null);
  const navigate = useNavigate();
  // The table canvas only needs to draw while the hero/deal chapters are on screen.
  const hallOpenRef = useRef(false);
  const pastStoryRef = useRef(false);
  // Coming back from a game page (/#hall) drops the visitor straight into the hall.
  const [hallOpen, setHallOpen] = useState(() => window.location.hash === '#hall');

  const openHall = useCallback(() => {
    window.history.replaceState(null, '', '#hall');
    setHallOpen(true);
  }, []);
  const closeHall = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname);
    setHallOpen(false);
  }, []);
  // "List" view: leave the hall and land on the collection chapter.
  const hallToList = useCallback(() => {
    closeHall();
    window.setTimeout(() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }), 60);
  }, [closeHall]);

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const deal = root.querySelector<HTMLElement>('#deal')!;

    // The legacy gallery locks page scroll; this page needs it.
    document.documentElement.classList.add('gn-story');
    document.body.classList.add('gn-story');

    // three.js is its own chunk, so the intro logo shows while it downloads.
    let disposed = false;
    import('../lib/storyScene').then(({ createStoryScene }) => {
      if (disposed) return;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sceneRef.current = createStoryScene(canvas, {
        reducedMotion: reduced,
        onReady: () => {
          root.classList.add('is-ready');
          // The intro loader waits for this before flying the logo into the header.
          document.documentElement.dataset.gnStoryReady = '1';
        },
      });
      update(); // apply the current scroll position right away
    });

    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const y = window.scrollY;
      // Story spans the hero plus the whole deal section.
      const span = Math.max(1, deal.offsetTop + deal.offsetHeight - vh);
      const s = clamp01(y / span);
      const dealSpan = Math.max(1, deal.offsetHeight - vh);
      const d = clamp01((y - deal.offsetTop) / dealSpan);
      root.style.setProperty('--s', s.toFixed(4));
      root.style.setProperty('--deal', d.toFixed(4));
      sceneRef.current?.setProgress(s);
      pastStoryRef.current = y > deal.offsetTop + deal.offsetHeight + vh * 0.5;
      sceneRef.current?.setPaused(hallOpenRef.current || pastStoryRef.current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      disposed = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      document.documentElement.classList.remove('gn-story', 'gn-hall-open');
      delete document.documentElement.dataset.gnStoryReady;
      document.body.classList.remove('gn-story');
    };
  }, []);

  // The nav links to /#hall; honour it when the visitor is already on this page.
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#hall') setHallOpen(true);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // While the hall is open: freeze page scroll and stop drawing the table.
  useEffect(() => {
    document.documentElement.classList.toggle('gn-hall-open', hallOpen);
    hallOpenRef.current = hallOpen;
    const root = rootRef.current;
    const hall = root?.querySelector('.gn-hall');
    root && Array.from(root.children).forEach((el) => el !== hall && el.toggleAttribute('inert', hallOpen));
    document.querySelector('.gn-nav')?.toggleAttribute('inert', hallOpen);
    sceneRef.current?.setPaused(hallOpen || pastStoryRef.current);
  }, [hallOpen]);

  return (
    <main id="main" className="gn-root" ref={rootRef}>
      <canvas className="gn-canvas" ref={canvasRef} aria-hidden="true" />
      <div className="gn-loader" aria-hidden="true">
        <img src="/brand/logo.webp" alt="" width={1262} height={641} />
      </div>

      <section className="gn-hero" id="top">
        <div className="gn-hero-copy">
          <p className="gn-kicker">متجر ألعاب ورقية</p>
          <h1 className="gn-h1">
            ليلة <span>لعب</span>
          </h1>
          <p className="gn-lead">اقعد، وزّع، والعب. كل لعبة هنا بتحكي ليلة.</p>
          <a className="gn-cta" href="#deal">
            ابدأ الليلة
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <polyline points="6 13 12 19 18 13" />
            </svg>
          </a>
        </div>
        <div className="gn-scroll-hint" aria-hidden="true">
          <span>اسحب لتحت</span>
          <i />
        </div>
      </section>

      <section className="gn-deal" id="deal">
        <div className="gn-deal-sticky">
          <div className="gn-chapter">
            <span className="gn-chapter-num">٠٢</span>
            <h2 className="gn-h2">التوزيع</h2>
            <p className="gn-step gn-step-1">الكروت اتخلطت.</p>
            <p className="gn-step gn-step-2">٧ كروت لكل لاعب…</p>
            <p className="gn-step gn-step-3">والليلة بدأت.</p>
          </div>
        </div>
      </section>

      <section className="gn-next" id="games">
        <span className="gn-chapter-num">٠٣</span>
        <h2 className="gn-h2">قاعة الألعاب</h2>
        <p>٨ ألعاب معلّقة على الحيطان. تمشّى بينهم، قرّب على أي واحدة، وافتحها.</p>
        <button type="button" className="gn-cta" onClick={openHall}>
          ادخل القاعة
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="11 18 5 12 11 6" />
          </svg>
        </button>
      </section>

      <ShopSections />
      <SiteFooter />

      <HallOverlay open={hallOpen} onClose={closeHall} onList={hallToList} onOpenGame={(slug) => navigate(`/game/${slug}`)} />
    </main>
  );
}
