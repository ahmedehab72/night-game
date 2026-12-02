import SiteNav from '../features/nav/components/SiteNav';
import SiteFooter from '../features/nav/components/SiteFooter';
import HallHero from '../features/hall/components/HallHero';
import ShopSections from '../features/shop/components/ShopSections';

/**
 * The home page opens on the game hall (scroll to walk through it), then the shop chapters.
 * The old table hero + dealing scene lives on in features/story/ (StoryPage.tsx) for reuse elsewhere.
 */
export default function Home() {
  return (
    <>
      <SiteNav />
      <main id="main">
        <HallHero />
        <ShopSections />
      </main>
      <SiteFooter />
    </>
  );
}
