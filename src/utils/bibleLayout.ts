import type { AnnotationEntry, Book, CategoryId, SortMode } from '../types/bible';

export interface BookPosition {
  book: Book;
  startChapter: number;
  endChapter: number;
  xStart: number;
  xEnd: number;
  xCenter: number;
  width: number;
}

export const TOTAL_CHAPTERS = 1189;

export const FOCUSED_BOOK_WIDTH = 0.8;

export function buildBookLayout(
  books: Book[],
  focusedBookId: string | 'all' = 'all'
): {
  positions: BookPosition[];
  byId: Record<string, BookPosition>;
} {
  const hasFocusedBook = books.some((book) => book.id === focusedBookId);
  const otherChapterCount = books.reduce(
    (total, book) => total + (book.id === focusedBookId ? 0 : book.chapters),
    0
  );
  let chapterCursor = 0;
  let layoutCursor = 0;
  const positions: BookPosition[] = [];
  const byId: Record<string, BookPosition> = {};

  for (const book of books) {
    const startChapter = chapterCursor;
    const endChapter = chapterCursor + book.chapters;
    const width = hasFocusedBook
      ? book.id === focusedBookId
        ? FOCUSED_BOOK_WIDTH
        : ((1 - FOCUSED_BOOK_WIDTH) * book.chapters) / otherChapterCount
      : book.chapters / TOTAL_CHAPTERS;
    const xStart = layoutCursor;
    const xEnd = xStart + width;
    const pos: BookPosition = {
      book,
      startChapter,
      endChapter,
      xStart,
      xEnd,
      xCenter: (xStart + xEnd) / 2,
      width,
    };
    positions.push(pos);
    byId[book.id] = pos;
    chapterCursor = endChapter;
    layoutCursor = xEnd;
  }

  return { positions, byId };
}

export function getPassageNormalizedX(
  bookId: string,
  chapter: number,
  byId: Record<string, BookPosition>
): number {
  const pos = byId[bookId];
  if (!pos) return 0.5;
  const clampedChapter = Math.max(1, Math.min(chapter, pos.book.chapters));
  const chapterOffset = (clampedChapter - 0.5) / pos.book.chapters;
  return pos.xStart + chapterOffset * pos.width;
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function filterEntries(
  entries: AnnotationEntry[],
  booksById: Record<string, Book>,
  options: {
    category: CategoryId | 'all';
    testament: 'all' | 'AT' | 'NT';
    bookId: string | 'all';
    query: string;
  }
): AnnotationEntry[] {
  const q = normalizeText(options.query.trim());

  return entries.filter((entry) => {
    if (options.category !== 'all' && entry.category !== options.category) {
      return false;
    }

    if (options.testament !== 'all') {
      const matchesTestament = entry.passages.some(
        (p) => booksById[p.bookId]?.testament === options.testament
      );
      if (!matchesTestament) return false;
    }

    if (options.bookId !== 'all') {
      const matchesBook = entry.passages.some((p) => p.bookId === options.bookId);
      if (!matchesBook) return false;
    }

    if (q) {
      const haystackParts = [
        entry.title,
        entry.summary,
        ...entry.tags,
        ...entry.passages.flatMap((p) => [
          p.ref,
          p.text,
          p.textAlt ?? '',
          p.label,
          booksById[p.bookId]?.name ?? '',
        ]),
      ];
      const haystack = normalizeText(haystackParts.join(' '));
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function sortEntries(
  entries: AnnotationEntry[],
  booksById: Record<string, Book>,
  mode: SortMode,
  randomSeed: number
): AnnotationEntry[] {
  if (mode === 'canonical') {
    return [...entries].sort((a, b) => {
      const pa = a.passages[0];
      const pb = b.passages[0];
      const oa = pa ? booksById[pa.bookId]?.order ?? 99 : 99;
      const ob = pb ? booksById[pb.bookId]?.order ?? 99 : 99;
      if (oa !== ob) return oa - ob;
      return (pa?.chapter ?? 0) - (pb?.chapter ?? 0);
    });
  }

  if (mode === 'passages') {
    return [...entries].sort((a, b) => b.passages.length - a.passages.length);
  }

  // Deterministic pseudo-random shuffle using seed
  const copy = [...entries];
  let s = randomSeed || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const STOP_WORDS = new Set([
  'para', 'pelo', 'pela', 'pelos', 'pelas', 'como', 'mais', 'muito',
  'todos', 'todas', 'tudo', 'sobre', 'entre', 'depois', 'antes', 'ainda',
  'quando', 'onde', 'quem', 'qual', 'quais', 'porque', 'pois', 'assim',
  'disse', 'entao', 'senhor', 'deus', 'disseram', 'foram', 'estava',
  'tinha', 'havia', 'fazer', 'feito', 'foram', 'eram', 'seus', 'suas',
  'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'aquele', 'aquela',
  'neste', 'nesta', 'nele', 'nela', 'comigo', 'contigo', 'vosso', 'vossa',
]);

/**
 * Returns normalized tokens (numbers and distinctive nouns/verbs) that appear
 * in one passage of a contradiction but NOT in the others, so the UI can
 * highlight the exact divergent words/numbers.
 */
export function getDivergentTokenSet(
  texts: string[]
): Set<string> {
  if (texts.length < 2) return new Set();

  const tokenSets = texts.map((t) => {
    const words = normalizeText(t)
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
    return new Set(words);
  });

  const freq = new Map<string, number>();
  for (const set of tokenSets) {
    for (const w of set) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }

  const divergent = new Set<string>();
  for (const [w, count] of freq.entries()) {
    // Highlight numbers or distinctive words (>=5 chars) that don't appear in all passages
    const isNumber = /^\d+$/.test(w);
    if (count < texts.length && (isNumber || w.length >= 6)) {
      divergent.add(w);
    }
  }
  return divergent;
}
