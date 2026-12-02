import { forwardRef } from 'react';
import type { Game } from '../../../shared/data/games';

// Card colours that come out of the box, per game accent.
const CARD_COLORS: Record<Game['accent'], string[]> = {
  orange: ['#183a38', '#fdfbef', '#235451', '#c8462a', '#183a38'],
  green: ['#ec5d3d', '#fdfbef', '#c8462a', '#183a38', '#ec5d3d'],
  cream: ['#235451', '#ec5d3d', '#183a38', '#c8462a', '#235451'],
};

/**
 * A game box in CSS 3D. Closed it just shows the poster on its lid. The parent drives two CSS variables on the root:
 *   --open  0..1  how far the lid is lifted (and the cards inside rise)
 *   --px/--py -1..1  pointer tilt
 * All sizes follow --w (the box width), so it scales with a single value.
 */
const GameBox = forwardRef<HTMLDivElement, { game: Game; className?: string }>(function GameBox({ game, className = '' }, ref) {
  const colors = CARD_COLORS[game.accent];
  return (
    <div className={`gb ${className}`} data-accent={game.accent} ref={ref} aria-hidden="true">
      <div className="gb-float">
        <div className="gb-tilt">
          <div className="gb-base">
            <i className="gb-floor" />
            <i className="gb-in" />
            <i className="gb-wall gb-wf" />
            <i className="gb-wall gb-wb" />
            <i className="gb-wall gb-wl" />
            <i className="gb-wall gb-wr" />
            {colors.map((c, i) => (
              <i key={i} className="gb-card" style={{ ['--i' as string]: i, ['--c' as string]: c }} />
            ))}
          </div>
          <div className="gb-lid">
            <i className="gb-under" />
            <img className="gb-top" src={game.imageUrl} alt="" width={900} height={1200} decoding="async" draggable={false} />
            <i className="gb-wall gb-lf" />
            <i className="gb-wall gb-lb" />
            <i className="gb-wall gb-ll" />
            <i className="gb-wall gb-lr" />
          </div>
        </div>
      </div>
    </div>
  );
});

export default GameBox;
