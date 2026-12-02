import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../story.css'; // lamp, cta buttons and the hover label live here
import '../table-chapter.css';
import type { Mood, StoryScene } from '../lib/storyScene';
import Lamp from './Lamp';
import { GAMES, formatPrice } from '../../../shared/data/games';
import { getBundle, shippingFor } from '../../../shared/data/catalog';
import { bagDrawer, bagSubtotal, useBag } from '../../../shared/lib/bagStore';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ar = (n: number) => n.toLocaleString('ar-EG');
const MOOD_KEY = 'gn-mood';
const readMood = (): Mood => {
  try {
    return localStorage.getItem(MOOD_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

/**
 * "Your night": the card table under the lamp. The game boxes standing on it are the games in the bag
 * (an empty dashed spot for the rest); scrolling deals the cards, and the closing button takes you to
 * checkout. The lamp's pull cord switches this chapter between night and day.
 */
export default function TableChapter() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StoryScene | null>(null);
  const navigate = useNavigate();
  const [mood, setMood] = useState<Mood>(readMood);

  // Games on the table = games in the bag (a bundle puts all of its games there).
  const lines = useBag();
  const slugs = useMemo(() => {
    const out = new Set<string>();
    for (const l of lines) {
      const b = getBundle(l.slug);
      if (b) b.games.forEach((s) => out.add(s));
      else out.add(l.slug);
    }
    return [...out];
  }, [lines]);
  const slugsRef = useRef(slugs);
  const moodRef = useRef(mood);

  useEffect(() => {
    slugsRef.current = slugs;
    sceneRef.current?.setSelected(slugs);
  }, [slugs]);

  useEffect(() => {
    moodRef.current = mood;
    sceneRef.current?.setMood(mood);
    try {
      localStorage.setItem(MOOD_KEY, mood);
    } catch {
      /* ignore */
    }
  }, [mood]);

  useEffect(() => {
    const section = sectionRef.current!;
    const canvas = canvasRef.current!;
    let disposed = false;
    let loading = false;
    let near = false; // is the chapter within ~a screen of the viewport (then, and only then, we draw)

    const update = () => {
      const span = Math.max(1, section.offsetHeight - window.innerHeight);
      const p = clamp01(-section.getBoundingClientRect().top / span);
      section.style.setProperty('--s', p.toFixed(4));
      sceneRef.current?.setProgress(p);
      // The title/closing button show at the start and again at the end; the cards dealing is the middle.
      copyRef.current?.classList.toggle('is-on', p < 0.18 || p > 0.76);
      // At the end the camera is down on the felt: the text must be light whatever the mood.
      copyRef.current?.classList.toggle('is-end', p > 0.5);
    };
    let raf = 0;
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), update()));
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Build the 3D scene a couple of screens ahead (so it is ready on arrival), draw it only while near.
    const loader = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !sceneRef.current && !loading) {
          loading = true;
          import('../lib/storyScene').then(({ createStoryScene }) => {
            if (disposed) return;
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            sceneRef.current = createStoryScene(canvas, {
              reducedMotion: reduced,
              mood: moodRef.current,
              selected: slugsRef.current,
              games: GAMES.map((g) => ({ slug: g.slug, imageUrl: g.imageUrl, accent: g.accent })),
              onTableX: (x) => lampRef.current?.style.setProperty('--lamp-x', `${x}px`),
              onOpenGame: (slug) => navigate(`/game/${slug}`),
              onHoverGame: (slug, x, y) => {
                const tip = tipRef.current;
                if (!tip) return;
                const g = slug ? GAMES.find((gg) => gg.slug === slug) : null;
                tip.classList.toggle('is-on', Boolean(g));
                if (!g) return;
                tip.querySelector('b')!.textContent = g.nameAr;
                tip.style.transform = `translate(${x}px, ${y}px)`;
              },
            });
            sceneRef.current.setPaused(!near);
            update();
          });
        }
      },
      { rootMargin: '250% 0px' }
    );
    loader.observe(section);
    const runner = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        sceneRef.current?.setPaused(!near);
      },
      { rootMargin: '60% 0px' }
    );
    runner.observe(section);

    return () => {
      disposed = true;
      loader.disconnect();
      runner.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [navigate]);

  const count = slugs.length;
  const subtotal = bagSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  const word = count === 1 ? 'لعبة' : count === 2 ? 'لعبتين' : 'ألعاب';

  return (
    <section className="gn-tc" id="last-hand" ref={sectionRef} data-mood={mood} aria-label="ليلتك">
      <div className="gn-tc-sticky">
        <canvas className="gn-tc-canvas" ref={canvasRef} aria-hidden="true" />
        <Lamp mood={mood} onToggle={() => setMood((m) => (m === 'dark' ? 'light' : 'dark'))} lampRef={lampRef} />

        <div className="gn-tc-copy is-on" ref={copyRef}>
          <span className="gn-tc-kicker">٠٥</span>
          <h2>{count ? 'ليلتك جاهزة' : 'الترابيزة لسه فاضية'}</h2>
          <p aria-live="polite">
            {count
              ? `${ar(count)} ${word} على الترابيزة. الإجمالي ${formatPrice(total)}${shipping === 0 ? '، والشحن مجاني' : ''}.`
              : 'ضيف لعبة من الرف وهتنزل علبتها هنا.'}
          </p>
          <div className="gn-tc-ctas">
            {count ? (
              <>
                <Link className="gn-cta" to="/checkout">
                  اقفل الليلة · {formatPrice(total)}
                </Link>
                <button type="button" className="gn-cta-ghost" onClick={bagDrawer.open}>
                  راجع السلة
                </button>
              </>
            ) : (
              <a
                className="gn-cta"
                href="#collection"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                اختار لعبة
              </a>
            )}
          </div>
        </div>

        <div className="gn-box-tip" ref={tipRef} aria-hidden="true">
          <b />
          <small>اضغط تفتحها</small>
        </div>
      </div>
    </section>
  );
}
