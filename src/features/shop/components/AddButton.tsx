import { useEffect, useRef, useState } from 'react';
import { bag } from '../../../shared/lib/bagStore';
import { flyToBag } from '../../../shared/lib/flyToBag';
import { getItem } from '../../../shared/data/catalog';

/** "Add to bag" with a short confirmation state. Works for games and bundles. */
export default function AddButton({ slug, className = '', label = 'أضف للسلة' }: { slug: string; className?: string; label?: string }) {
  const [added, setAdded] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      className={`gn-s-add ${className}`}
      onClick={(e) => {
        // the poster flies to the bag icon; the count changes when it lands
        flyToBag(e.currentTarget, getItem(slug)?.image ?? '', () => bag.add(slug));
        setAdded(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setAdded(false), 1600);
      }}
    >
      {added ? 'اتضافت ✓' : label}
    </button>
  );
}
