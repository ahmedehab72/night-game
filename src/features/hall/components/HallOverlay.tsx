import { useEffect, useRef, useState } from 'react';
import '../hall.css';
import { GAMES } from '../../../shared/data/games';
import type { HallScene } from '../lib/hallScene';

interface Props {
  open: boolean;
  onClose(): void;
  /** Switch to the list view (the collection chapter). */
  onList(): void;
  onOpenGame(slug: string): void;
}

export default function HallOverlay({ open, onClose, onList, onOpenGame }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HallScene | null>(null);
  // Latest callbacks, so the long-lived scene never holds a stale closure.
  const cbRef = useRef({ onClose, onOpenGame });
  cbRef.current = { onClose, onOpenGame };

  const [current, setCurrent] = useState(0);
  const [mode, setMode] = useState<'walk' | 'focus'>('walk');


  // The 3D hall (three.js chunk) is created the first time it opens and then reused.
  useEffect(() => {
    if (!open) {
      sceneRef.current?.exit();
      return;
    }
    let cancelled = false;
    let focusTimer: number | undefined;
    (async () => {
      if (!sceneRef.current) {
        const { createHallScene } = await import('../lib/hallScene');
        if (cancelled) return;
        sceneRef.current ??= createHallScene(canvasRef.current!, {
          games: GAMES,
          host: hostRef.current!,
          pill: pillRef.current!,
          onModeChange: setMode,
          onCurrentGame: setCurrent,
          onOpenGame: (slug) => cbRef.current.onOpenGame(slug),
          onExit: () => cbRef.current.onClose(),
        });
      }
      sceneRef.current.enter();
      // Focus once the fade-in has made the dialog visible.
      focusTimer = window.setTimeout(() => hostRef.current?.querySelector<HTMLElement>('.gn-hall-exit')?.focus(), 80);
    })();
    return () => {
      cancelled = true;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(
    () => () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    },
    []
  );

  const game = GAMES[current];

  return (
    <div
      ref={hostRef}
      className={`gn-hall${open ? ' is-open' : ''}`}
      aria-hidden={!open}
      role="dialog"
      aria-label="قاعة الألعاب"
    >
      <canvas ref={canvasRef} className="gn-hall-canvas" />

      <header className="gn-hall-top">
        <button type="button" className="gn-hall-exit" onClick={onClose} tabIndex={open ? 0 : -1}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="13 6 19 12 13 18" />
          </svg>
          اخرج من القاعة
        </button>
        <div className="gn-hall-toggle" role="group" aria-label="طريقة العرض">
          <button type="button" className="is-on" aria-pressed="true" tabIndex={open ? 0 : -1}>القاعة</button>
          <button type="button" aria-pressed="false" onClick={onList} tabIndex={open ? 0 : -1}>القائمة</button>
        </div>
      </header>

      <div className="gn-hall-bottom">
        <div className="gn-hall-caption" key={game.slug}>
          <span className="gn-hall-kicker">{mode === 'focus' ? 'اللعبة اللي قدامك' : 'بتعدّي قدّام'}</span>
          <h2 className="gn-hall-name">{game.nameAr}</h2>
          <p className="gn-hall-tag">{game.tagline}</p>
        </div>

        <div className="gn-hall-arrows" data-no-walk>
          <button type="button" className="gn-hall-arrow" aria-label="اللعبة السابقة" onClick={() => sceneRef.current?.stepSlot(-1)} tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="11 18 5 12 11 6" />
            </svg>
          </button>
          <button type="button" className="gn-hall-arrow" aria-label="اللعبة التالية" onClick={() => sceneRef.current?.stepSlot(1)} tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="13 6 19 12 13 18" />
            </svg>
          </button>
        </div>

        <p className="gn-hall-hint">
          {mode === 'focus' ? (
            <>
              <span>دوس على اللعبة عشان تفتحها</span>
              <span>Esc أو دوس بعيد للرجوع</span>
            </>
          ) : (
            <>
              <span>اسكرول أو اسحب عشان تتمشى</span>
              <span>دوس على أي لعبة تقرّب عليها</span>
            </>
          )}
        </p>
      </div>

      <div ref={pillRef} className="gn-hall-pill">افتح اللعبة</div>
    </div>
  );
}
