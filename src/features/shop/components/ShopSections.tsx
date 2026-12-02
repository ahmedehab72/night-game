import '../shop.css';
// import GameShelf from './GameShelf'; // the horizontal shelf of boxes (chapter 04): switched off for now, kept for reuse
import TableChapter from '../../story/components/TableChapter';
import Reviews from './Reviews';

/**
 * Chapters 04-05 of the home page, in story order. (Bundles and Rules have their own pages.)
 * 04 "your night": the bookcase of games + the realistic card table (the games on it are the bag) and checkout,
 * 05 reviews.
 * GameShelf.tsx (the old chapter 04), Collection.tsx and LastHand.tsx are kept but not rendered.
 */
export default function ShopSections() {
  return (
    <>
      {/* <GameShelf /> */}
      <TableChapter />
      <Reviews />
    </>
  );
}
