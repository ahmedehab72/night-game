import { getGame } from './games';

/**
 * Everything that can sit in the bag: single games and bundles.
 * Bundle contents/prices and the shipping rules below are PLACEHOLDERS: edit them
 * to the real offers before launch.
 */
export interface Bundle {
  /** Bag key, always prefixed with "bundle-". */
  slug: string;
  nameAr: string;
  tagline: string;
  /** Slugs of the games inside. */
  games: string[];
  /** Bundle price in EGP (less than the sum of the parts). */
  price: number;
}

export const BUNDLES: Bundle[] = [
  {
    slug: 'bundle-family',
    nameAr: 'ليلة عيلة',
    tagline: 'ألعاب بسيطة يلعبها الكبير والصغير.',
    games: ['uno', 'domino', 'kotshina'],
    price: 440,
  },
  {
    slug: 'bundle-friends',
    nameAr: 'ليلة أصحاب',
    tagline: 'ضحك وخداع وصوت عالي.',
    games: ['taboo', 'dobble', 'exploding-kittens'],
    price: 780,
  },
  {
    slug: 'bundle-gift',
    nameAr: 'هدية',
    tagline: 'اتنين لعبتهم تفرّق في أي قعدة.',
    games: ['scrabble', 'monopoly-deal'],
    price: 580,
  },
];

export const getBundle = (slug: string) => BUNDLES.find((b) => b.slug === slug);

export const bundleFullPrice = (b: Bundle) =>
  b.games.reduce((sum, s) => sum + (getGame(s)?.price ?? 0), 0);

export interface CatalogItem {
  slug: string;
  kind: 'game' | 'bundle';
  name: string;
  sub: string;
  price: number;
  /** Thumbnail (a poster; bundles use their first game's). */
  image: string;
  /** Where the item's own page lives. */
  href: string;
}

export function getItem(slug: string): CatalogItem | undefined {
  const g = getGame(slug);
  if (g) {
    return { slug, kind: 'game', name: g.nameAr, sub: g.nameEn, price: g.price, image: g.imageUrl, href: `/game/${g.slug}` };
  }
  const b = getBundle(slug);
  if (b) {
    const first = getGame(b.games[0]);
    return { slug, kind: 'bundle', name: b.nameAr, sub: `${b.games.length} ألعاب`, price: b.price, image: first?.imageUrl ?? '', href: '/bundles' };
  }
  return undefined;
}

// Shipping (placeholder): flat fee under the free-shipping threshold.
export const SHIPPING_FLAT = 50;
export const FREE_SHIPPING_FROM = 500;
export const shippingFor = (subtotal: number) =>
  subtotal === 0 || subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FLAT;

