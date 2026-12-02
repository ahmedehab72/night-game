/**
 * "Add to bag" animation: a small copy of the game's poster lifts off the button and flies in an arc to the
 * bag icon in the header, which gives a little bump when it lands. `onLand` runs at that moment (so the bag
 * counter changes exactly when the card arrives). With no bag icon on screen, or reduced motion, it just calls
 * `onLand` straight away.
 */
export function flyToBag(from: Element, imageUrl: string, onLand: () => void) {
  const bagBtn = document.querySelector<HTMLElement>('.gn-nav-bag');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!bagBtn || reduced || !imageUrl || typeof Element.prototype.animate !== 'function') {
    onLand();
    return;
  }
  const a = from.getBoundingClientRect();
  const b = bagBtn.getBoundingClientRect();
  const sx = a.left + a.width / 2;
  const sy = a.top + a.height / 2;
  const ex = b.left + b.width / 2;
  const ey = b.top + b.height / 2;
  const W = 78;
  const H = 104;

  const img = document.createElement('img');
  img.src = imageUrl;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  Object.assign(img.style, {
    position: 'fixed',
    left: `${-W / 2}px`,
    top: `${-H / 2}px`,
    width: `${W}px`,
    height: `${H}px`,
    objectFit: 'cover',
    borderRadius: '10px',
    boxShadow: '0 16px 34px rgba(24, 58, 56, 0.4)',
    zIndex: '400',
    pointerEvents: 'none',
    willChange: 'transform, opacity',
  } as Partial<CSSStyleDeclaration>);
  document.body.appendChild(img);

  // an arc: up and a little sideways first, then down into the bag
  const mx = (sx + ex) / 2 + (sx < ex ? -40 : 40);
  const my = Math.min(sy, ey) - 120;
  const anim = img.animate(
    [
      { transform: `translate(${sx}px, ${sy}px) scale(0.5) rotate(0deg)`, opacity: 0.2 },
      { transform: `translate(${sx}px, ${sy - 24}px) scale(1.05) rotate(-6deg)`, opacity: 1, offset: 0.16 },
      { transform: `translate(${mx}px, ${my}px) scale(0.78) rotate(8deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${ex}px, ${ey}px) scale(0.2) rotate(18deg)`, opacity: 0.3 },
    ],
    { duration: 800, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' }
  );
  const done = () => {
    img.remove();
    onLand();
    bagBtn.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.3) rotate(-8deg)', offset: 0.35 }, { transform: 'scale(0.94) rotate(4deg)', offset: 0.7 }, { transform: 'scale(1)' }],
      { duration: 450, easing: 'ease-out' }
    );
  };
  anim.finished.then(done, done);
}
