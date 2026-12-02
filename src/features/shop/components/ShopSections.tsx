import '../shop.css';
import GameShelf from './GameShelf';
import Reviews from './Reviews';
import LastHand from './LastHand';

/**
 * Chapters 04-06 of the home page, in story order. (Bundles and Rules have their own pages.)
 * Collection.tsx is the previous filter + grid version of chapter 04, kept for reuse but not rendered.
 */
export default function ShopSections() {
  return (
    <>
      <GameShelf />
      <Reviews />
      <LastHand />
    </>
  );
}
