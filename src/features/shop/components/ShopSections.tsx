import '../shop.css';
import Collection from './Collection';
import Reviews from './Reviews';
import LastHand from './LastHand';

/** Chapters 04-06 of the home page, in story order. (Bundles and Rules have their own pages.) */
export default function ShopSections() {
  return (
    <>
      <Collection />
      <Reviews />
      <LastHand />
    </>
  );
}
