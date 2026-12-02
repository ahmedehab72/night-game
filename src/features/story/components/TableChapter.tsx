import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '../story.css'; // the lamp, cta buttons and hover label live here
import '../table-chapter.css';
import type { Mood, TableScene } from '../lib/tableScene';
import Lamp from './Lamp';
import Bookcase from './Bookcase';
import { GAMES, formatPrice } from '../../../shared/data/games';
import { getBundle, shippingFor } from '../../../shared/data/catalog';
import { bag, bagDrawer, bagSubtotal, useBag } from '../../../shared/lib/bagStore';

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
 * "Your night". A bookcase on the left holds the games like books; pull one out and its box lands on the realistic
 * card table. The games on the table ARE the bag: picking = adding, putting it back = removing. The lamp's pull cord
 * switches this section between night and day.
 */
export default function TableChapter() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TableScene | null>(null);
  const [mood, setMood] = useState<Mood>(readMood);

  const lines = useBag();
  const { onTable, direct } = useMemo(() => {
    const table = new Set<string>();
    const dir = new Set<string>();
    for (const l of lines) {
      const b = getBundle(l.slug);
      if (b) b.games.forEach((s) => table.add(s));
      else {
        table.add(l.slug);
        dir.add(l.slug);
      }
    }
    return { onTable: table, direct: dir };
  }, [lines]);
  const slugs = useMemo(() => [...onTable], [onTable]);
  const slugsRef = useRef(slugs);
  const moodRef = useRef(mood);

  // The one action: a game on the table <-> a game in the bag.
  const toggle = (slug: string) => {
    if (!onTable.has(slug)) bag.add(slug);
    else if (direct.has(slug)) bag.remove(slug);
    else bagDrawer.open(); // it is there through a bundle: manage it in the bag
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;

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
    const copy = copyRef.current!;
    let alive = true;
    let loading = false;
    let near = true;

    // three.js + the table model load a couple of screens before the section; it draws only while near
    const loader = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !sceneRef.current && !loading) {
          loading = true;
          import('../lib/tableScene').then(({ createTableScene }) => {
            if (!alive) return;
            const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            sceneRef.current = createTableScene(canvas, {
              reducedMotion: reduced,
              mood: moodRef.current,
              selected: slugsRef.current,
              games: GAMES.map((g) => ({ slug: g.slug, imageUrl: g.imageUrl, accent: g.accent })),
              onLayout: ({ tableX, floorY, lampY, beam }) => {
                section.style.setProperty('--lamp-x', `${tableX}px`);
                section.style.setProperty('--floor', `${floorY}px`);
                const lamp = lampRef.current;
                lamp?.style.setProperty('--rod', `max(0px, calc(${lampY}px / var(--lamp-scale) - var(--shade-opening)))`);
                lamp?.style.setProperty('--beam', `calc(${beam}px / var(--lamp-scale))`);
              },
              onToggle: (slug) => toggleRef.current(slug),
              onHover: (slug, x, y) => {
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
      { rootMargin: '40% 0px' }
    );
    runner.observe(section);
    const copySize = new ResizeObserver(() => {
      section.style.setProperty('--rod-clearance', `${copy.offsetTop + copy.offsetHeight + 10}px`);
    });
    copySize.observe(copy);

    return () => {
      alive = false;
      loader.disconnect();
      runner.disconnect();
      copySize.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const count = slugs.length;
  const subtotal = bagSubtotal(lines);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  const word = count === 1 ? 'لعبة' : count === 2 ? 'لعبتين' : 'ألعاب';

  return (
    <section className="gn-tc" id="collection" ref={sectionRef} data-mood={mood} aria-label="ليلتك">
      <canvas className="gn-tc-canvas" ref={canvasRef} aria-hidden="true" />
      <Lamp mood={mood} onToggle={() => setMood((m) => (m === 'dark' ? 'light' : 'dark'))} lampRef={lampRef} />

      <div className="gn-tc-copy" ref={copyRef}>
        <span className="gn-tc-kicker">٠٤</span>
        <h2>{count ? 'ليلتك جاهزة' : 'ليلتك لسه فاضية'}</h2>
        <p aria-live="polite">
          {count
            ? `${ar(count)} ${word} على الترابيزة. الإجمالي ${formatPrice(total)}${shipping === 0 ? '، والشحن مجاني' : ''}.`
            : 'اختار لعبة من المكتبة وهتنزل علبتها على الترابيزة.'}
        </p>
        {count > 0 && (
          <div className="gn-tc-ctas">
            <Link className="gn-cta" to="/checkout">
              اقفل الليلة · {formatPrice(total)}
            </Link>
            <button type="button" className="gn-cta-ghost" onClick={bagDrawer.open}>
              راجع السلة
            </button>
          </div>
        )}
      </div>

      <Bookcase games={GAMES} onTable={onTable} onPick={toggle} />

      <div className="gn-box-tip" ref={tipRef} aria-hidden="true">
        <b />
        <small>اضغط ترجّعها للمكتبة</small>
      </div>
    </section>
  );
}
