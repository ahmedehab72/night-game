import { useRef, useState, type RefObject } from 'react';
import type { Mood } from '../lib/storyScene';

interface Props {
  mood: Mood;
  onToggle(): void;
  lampRef: RefObject<HTMLDivElement | null>;
}

const PULL_MAX = 70; // px the cord can be stretched
const PULL_TOGGLE = 24; // px needed to switch

/**
 * Pendant lamp over the table. Its pull cord switches the mood: lamp on in a dark room
 * (night) or room lights on (day). Drag the knob down and let go, or click / press Enter.
 */
export default function Lamp({ mood, onToggle, lampRef }: Props) {
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [swing, setSwing] = useState(0);
  const [hinted, setHinted] = useState(false);
  const drag = useRef<{ id: number; y: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  const toggle = () => {
    onToggle();
    setSwing((s) => s + 1);
    setHinted(true);
  };

  return (
    <div className={`gn-lamp is-${mood}`} ref={lampRef}>
      <span className="gn-lamp-rod" aria-hidden="true" />
      <div className={`gn-lamp-body${swing ? ' is-swing' : ''}`} key={swing}>
        <span className="gn-lamp-beam" aria-hidden="true" />
        <svg className="gn-lamp-shade" viewBox="0 0 160 92" aria-hidden="true">
          <rect x="72" y="0" width="16" height="12" rx="3" fill="#c9a45c" />
          <path d="M16 82 Q18 24 80 12 Q142 24 144 82 Z" fill="#183a38" />
          <path d="M30 70 Q36 34 80 24" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="6" fill="none" strokeLinecap="round" />
          <ellipse cx="80" cy="82" rx="64" ry="9" fill="#c9a45c" />
          <ellipse className="gn-lamp-inner" cx="80" cy="82" rx="57" ry="6" />
        </svg>
        <span className="gn-lamp-bulb" aria-hidden="true" />

        <button
          type="button"
          className={`gn-lamp-cord${dragging ? ' is-drag' : ''}`}
          style={{ ['--pull' as string]: `${pull}px` }}
          aria-pressed={mood === 'light'}
          aria-label={mood === 'dark' ? 'شد الحبل ونوّر الأوضة' : 'شد الحبل وطفّي النور'}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || drag.current) return;
            skipClick.current = false;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: e.pointerId, y: e.clientY, moved: false };
            setDragging(true);
          }}
          onPointerMove={(e) => {
            if (drag.current?.id !== e.pointerId) return;
            const dy = Math.min(PULL_MAX, Math.max(0, e.clientY - drag.current.y));
            if (dy > 3) drag.current.moved = true;
            setPull(dy);
          }}
          onPointerUp={(e) => {
            if (drag.current?.id !== e.pointerId) return;
            const distance = e.clientY - drag.current.y;
            if (drag.current.moved || distance > 3) {
              skipClick.current = true; // the click that follows a drag is not a second toggle
              if (distance >= PULL_TOGGLE) toggle();
            }
            drag.current = null;
            setDragging(false);
            setPull(0);
          }}
          onLostPointerCapture={(e) => {
            if (drag.current?.id !== e.pointerId) return;
            drag.current = null;
            setDragging(false);
            setPull(0);
          }}
          onClick={(e) => {
            if (e.detail > 0 && skipClick.current) {
              skipClick.current = false;
              return;
            }
            toggle();
          }}
        >
          <i />
          <b />
          {!hinted && <span className="gn-lamp-hint">شدّ الحبل</span>}
        </button>
      </div>
    </div>
  );
}
