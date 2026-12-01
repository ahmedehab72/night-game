/**
 * SAMPLE reviews so the layout can be designed and tested.
 * These are placeholder text, NOT real customers. Replace them with real reviews
 * (or hide the section) before the site goes public.
 */
export interface Review {
  name: string;
  city: string;
  /** Slug of the game the review is about. */
  game: string;
  stars: 4 | 5;
  text: string;
}

export const REVIEWS: Review[] = [
  { name: 'مريم', city: 'القاهرة', game: 'uno', stars: 5, text: 'لعبناها في تجمّع العيلة وأصغر واحد فينا غلب الكل. شكل الكروت جميل أوي.' },
  { name: 'كريم', city: 'الإسكندرية', game: 'exploding-kittens', stars: 5, text: 'أنا مش بحب ألعاب الكروت، بس القطط المتفجرة خلّتنا نقعد لحد الفجر.' },
  { name: 'سلمى', city: 'المنصورة', game: 'scrabble', stars: 5, text: 'الحروف العربي أخيرًا! الشرح اللي في الموقع وفّر علينا قراءة الكتيّب.' },
  { name: 'يوسف', city: 'الجيزة', game: 'taboo', stars: 4, text: 'ليلة أصحاب مضمونة. الجرس بقى مصدر خناقات أكتر من اللعبة نفسها.' },
  { name: 'ندى', city: 'طنطا', game: 'dobble', stars: 5, text: 'سريعة وبسيطة والأطفال بيحبوها. العلبة المعدنية كمان قوية.' },
  { name: 'عمر', city: 'أسيوط', game: 'monopoly-deal', stars: 4, text: 'نسخة الكروت أسرع بكتير من اللوحة. جولة كاملة في ربع ساعة.' },
];
