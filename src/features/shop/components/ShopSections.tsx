import '../shop.css';
import GameShelf from './GameShelf';
import TableChapter from '../../story/components/TableChapter';
import Reviews from './Reviews';

/**
 * Chapters 04-06 of the home page, in story order. (Bundles and Rules have their own pages.)
 * 04 the shelf of games, 05 "your night" (the card table, fed by the bag and ending in checkout), 06 reviews.
 * Collection.tsx (filter + grid) and LastHand.tsx are the previous versions of 04 and 05, kept but not rendered.
 */
export default function ShopSections() {
  return (
    <>
      <GameShelf />
      <TableChapter />
      <Reviews />
    </>
  );
}
