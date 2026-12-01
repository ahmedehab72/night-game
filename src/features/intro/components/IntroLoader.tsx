import { useEffect, useRef, useState } from 'react';
import '../intro.css';

const MIN_MS = 1500; // the logo stays at least this long (1.5 s)
const MAX_MS = 7000; // ...and never waits for the page longer than this
const LOGO = '/brand/logo.webp';

// Card suits and sparkles drifting around the logo: [symbol, left (vw), top (vh), size (px), delay (s), orange?]
const FX: [string, number, number, number, number, boolean][] = [
  ['♠', -31, -16, 34, 0.0, false],
  ['♥', 29, -20, 40, 0.5, true],
  ['✦', -18, 22, 26, 0.9, true],
  ['♦', 33, 12, 36, 0.3, true],
  ['♣', -35, 6, 30, 1.2, false],
  ['✦', 16, -27, 22, 1.5, false],
  ['♥', -9, -29, 28, 0.7, true],
  ['♠', 20, 25, 32, 1.0, false],
];

/**
 * Plays on every full page load, on any page: the logo bounces in, glows and floats for ~2 s
 * while the page loads, then swoops into its spot in the header and the page is revealed.
 */
export default function IntroLoader() {
  // Skip only when deep-linking straight into the game hall (it covers the header anyway).
  const [active, setActive] = useState(() => window.location.hash !== '#hall');
  const flyRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    const html = document.documentElement;
    html.classList.add('gn-intro-lock');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let cancelled = false;
    let flown = false;

    const finish = () => {
      if (cancelled) return;
      html.classList.remove('gn-intro-lock');
      setActive(false);
      // The real header logo takes over: a little squash-and-bounce plus a burst of sparkles.
      requestAnimationFrame(() => {
        const target = document.getElementById('gn-nav-logo-img');
        if (!target || reduced) return;
        target.animate(
          [
            { transform: 'scale(1.22) rotate(-5deg)' },
            { transform: 'scale(0.94) rotate(2.5deg)', offset: 0.45 },
            { transform: 'scale(1.05) rotate(-1deg)', offset: 0.75 },
            { transform: 'none' },
          ],
          { duration: 650, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' }
        );
        sparkle(target.getBoundingClientRect());
      });
    };

    const fly = () => {
      if (flown || cancelled) return;
      flown = true;
      const wrap = flyRef.current;
      const img = imgRef.current;
      const target = document.getElementById('gn-nav-logo-img');
      const fadeOut = (ms: number, delay = 0) =>
        document.querySelectorAll('.gn-intro-glow, .gn-intro-fx, .gn-intro-ui').forEach((el) =>
          el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, delay, fill: 'forwards' })
        );
      if (!wrap || !img || !target || reduced) {
        // No target (or reduced motion): simply fade out.
        bgRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
        fadeOut(300);
        wrap?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished.then(finish);
        return;
      }
      // Freeze the idle float, then travel from where the logo is to where the header logo is.
      img.style.animationPlayState = 'paused';
      const a = img.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      const s = b.width / a.width;
      const mid = s + (1 - s) * 0.22;
      fadeOut(300);
      bgRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 400, easing: 'ease-in', fill: 'forwards' });
      wrap
        .animate(
          [
            { transform: 'translate(0px, 0px) scale(1, 1) rotate(0deg)' },
            // anticipation: squash down, then hop up with a stretch
            { transform: 'translate(0px, 8px) scale(1.05, 0.93) rotate(0deg)', offset: 0.1, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
            { transform: `translate(${dx * 0.1}px, ${dy * 0.1 - 54}px) scale(0.97, 1.08) rotate(-5deg)`, offset: 0.28 },
            // a looping arc toward the header, slightly overshooting
            { transform: `translate(${dx * 0.72}px, ${dy * 0.72 - 18}px) scale(${mid}) rotate(4deg)`, offset: 0.72 },
            { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(0deg)` },
          ],
          { duration: 1300, easing: 'cubic-bezier(0.55, 0, 0.25, 1)', fill: 'forwards' }
        )
        .finished.then(finish);
    };

    // Leave once the minimum time has passed AND the page is ready (home: the 3D table; others: their <main>).
    const pageReady = () =>
      html.dataset.gnStoryReady === '1' ||
      (window.location.pathname !== '/' && !!document.querySelector('main') && !!document.getElementById('gn-nav-logo-img'));
    const tick = window.setInterval(() => {
      const elapsed = performance.now() - t0;
      if ((elapsed >= MIN_MS && pageReady()) || elapsed >= MAX_MS) {
        window.clearInterval(tick);
        fly();
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearInterval(tick);
      html.classList.remove('gn-intro-lock');
    };
  }, [active]);

  if (!active) return null;

  return (
    <div className="gn-intro" role="status" aria-live="polite" aria-label="جاري التحميل">
      <div className="gn-intro-bg" ref={bgRef} />
      <div className="gn-intro-glow" aria-hidden="true" />
      <div className="gn-intro-fx" aria-hidden="true">
        {FX.map(([ch, x, y, size, delay, orange], i) => (
          <span
            key={i}
            className={orange ? 'is-orange' : undefined}
            style={{ ['--x' as string]: `${x}vw`, ['--y' as string]: `${y}vh`, ['--size' as string]: `${size}px`, ['--delay' as string]: `${delay}s` }}
          >
            {ch}
          </span>
        ))}
      </div>
      <div className="gn-intro-stack">
        <div className="gn-intro-fly" ref={flyRef}>
          <div className="gn-intro-shine" style={{ ['--logo' as string]: `url(${LOGO})` }}>
            <img ref={imgRef} className="gn-intro-img" src={LOGO} alt="Game Night، ليلة لعب" width={1262} height={641} />
          </div>
        </div>
        <div className="gn-intro-ui">
          <div className="gn-intro-bar" aria-hidden="true"><i /></div>
          <p>بنوزّع الكروت<span>.</span><span>.</span><span>.</span></p>
        </div>
      </div>
    </div>
  );
}

/** Small burst of sparkles around a rect (used when the logo lands in the header). */
function sparkle(r: DOMRect) {
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const marks = ['✦', '♠', '♥', '♦', '♣', '✦', '✦', '♥'];
  marks.forEach((m, i) => {
    const el = document.createElement('span');
    el.textContent = m;
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, {
      position: 'fixed',
      left: `${cx}px`,
      top: `${cy}px`,
      zIndex: '250',
      pointerEvents: 'none',
      fontSize: `${16 + (i % 3) * 5}px`,
      color: i % 2 ? '#EC5D3D' : '#235451',
      lineHeight: '1',
    });
    document.body.appendChild(el);
    const ang = (i / marks.length) * Math.PI * 2 + 0.4;
    const dist = 46 + (i % 3) * 16;
    el
      .animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.4) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(1.1) rotate(${i % 2 ? 140 : -140}deg)`, opacity: 0 },
        ],
        { duration: 750 + (i % 3) * 120, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }
      )
      .finished.then(() => el.remove());
  });
}
