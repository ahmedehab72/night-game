/**
 * Normalise Arabic for forgiving search: drop diacritics/tatweel and unify the
 * letter variants people type interchangeably (أ إ آ → ا, ة → ه, ى → ي).
 */
export function normalizeArabic(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
}

/** Word tokens of normalised text, with a second form that drops the leading "ال". */
export function searchTokens(input: string): string[] {
  const out: string[] = [];
  for (const w of normalizeArabic(input).split(/[^\p{L}\p{N}]+/u).filter(Boolean)) {
    out.push(w);
    if (w.startsWith('ال') && w.length > 3) out.push(w.slice(2));
  }
  return out;
}

/** Every word of the query must start some word of the text ("قطه" matches "قطة" but not "نقطة"). */
export function matchesQuery(text: string, query: string): boolean {
  const need = normalizeArabic(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (need.length === 0) return true;
  const have = searchTokens(text);
  return need.every((n) => have.some((h) => h.startsWith(n)));
}
