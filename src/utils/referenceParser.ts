import { bcv_parser } from 'bible-passage-reference-parser/esm/bcv_parser.js';
import * as portuguese from 'bible-passage-reference-parser/esm/lang/pt.js';
import type { AnnotationEntry, Book } from '../types/bible';

const parser = new bcv_parser(portuguese);
parser.set_options({
  osis_compaction_strategy: 'bcv',
  passage_existence_strategy: 'bcv',
  sequence_combination_strategy: 'separate',
  testaments: 'on',
});

const osisOrder = parser.translation_info().order;

export interface ParsedBibleReference {
  osis: string;
  start: { bookId: string; order: number; chapter: number; verse: number };
  end: { bookId: string; order: number; chapter: number; verse: number };
}

export interface ExtractedBibleTarget {
  bookId: string;
  bookName: string;
  chapter: number;
  verse?: string;
  label: string;
}

export function extractBibleReferences(
  input: string,
  books: Book[]
): ExtractedBibleTarget[] {
  const text = input.trim();
  if (!text) return [];

  const parsed = parser.parse(text).osis_and_indices() as Array<{
    osis: string;
    indices: [number, number];
  }>;
  if (parsed.length === 0) return [];

  const grouped = new Map<
    string,
    { bookId: string; bookName: string; chapter: number; verseParts: string[] }
  >();

  for (const item of parsed) {
    for (const osis of item.osis.split(',')) {
      const ref = parseOsis(osis, books);
      if (!ref) continue;
      const book = books.find((b) => b.id === ref.start.bookId);
      if (!book) continue;

      const hasExplicitVerse = /\.\d+\.\d+/.test(osis);
      const chapter = ref.start.chapter;
      const key = `${book.id}:${chapter}`;
      let entry = grouped.get(key);
      if (!entry) {
        entry = {
          bookId: book.id,
          bookName: book.name,
          chapter,
          verseParts: [],
        };
        grouped.set(key, entry);
      }

      if (hasExplicitVerse) {
        const endVerse =
          ref.end.bookId === ref.start.bookId && ref.end.chapter === chapter
            ? ref.end.verse
            : ref.start.verse;
        const part =
          endVerse > ref.start.verse
            ? `${ref.start.verse}-${endVerse}`
            : `${ref.start.verse}`;
        if (!entry.verseParts.includes(part)) {
          entry.verseParts.push(part);
        }
      }
    }
  }

  return Array.from(grouped.values()).map((g) => {
    const verse = g.verseParts.length > 0 ? g.verseParts.join(', ') : undefined;
    const label = verse
      ? `${g.bookName} ${g.chapter}:${verse}`
      : `${g.bookName} ${g.chapter}`;
    return {
      bookId: g.bookId,
      bookName: g.bookName,
      chapter: g.chapter,
      verse,
      label,
    };
  });
}

interface Location {
  order: number;
  chapter: number;
  verse: number;
}

function parseOsis(osis: string, books: Book[]): ParsedBibleReference | null {
  const match = osis.match(
    /^([A-Za-z0-9]+)\.(\d+)(?:\.(\d+))?(?:-([A-Za-z0-9]+)\.(\d+)(?:\.(\d+))?)?$/
  );
  if (!match) return null;

  const [, startOsisBook, startChapterRaw, startVerseRaw, endOsisBook, endChapterRaw, endVerseRaw] = match;
  const startOrder = osisOrder[startOsisBook];
  const endOrder = osisOrder[endOsisBook ?? startOsisBook];
  const startBook = books.find((book) => book.order === startOrder);
  const endBook = books.find((book) => book.order === endOrder);
  if (!startBook || !endBook || !startOrder || !endOrder) return null;

  const startChapter = Number(startChapterRaw);
  const endChapter = Number(endChapterRaw ?? startChapterRaw);
  const startVerse = Number(startVerseRaw ?? 1);
  const endVerse = Number(endVerseRaw ?? startVerseRaw ?? 999);
  if (![startChapter, endChapter, startVerse, endVerse].every(Number.isFinite)) return null;

  return {
    osis,
    start: { bookId: startBook.id, order: startOrder, chapter: startChapter, verse: startVerse },
    end: { bookId: endBook.id, order: endOrder, chapter: endChapter, verse: endVerse },
  };
}

export function parseBibleReferences(input: string, books: Book[]): ParsedBibleReference[] {
  const query = input.trim();
  if (!query) return [];

  const parsed = parser.parse(query).osis_and_indices() as Array<{
    osis: string;
    indices: [number, number];
  }>;
  if (
    parsed.length === 0 ||
    parsed[0].indices[0] !== 0 ||
    parsed[parsed.length - 1].indices[1] !== query.length
  ) {
    return [];
  }

  return parsed
    .flatMap((item) => item.osis.split(','))
    .map((osis) => parseOsis(osis, books))
    .filter((reference): reference is ParsedBibleReference => reference !== null);
}

export function toOsisReference(reference: string): string | null {
  const query = reference.trim();
  if (!query) return null;
  const parsed = parser.parse(query).osis_and_indices() as Array<{
    osis: string;
    indices: [number, number];
  }>;
  if (
    parsed.length === 0 ||
    parsed[0].indices[0] !== 0 ||
    parsed[parsed.length - 1].indices[1] !== query.length
  ) {
    return null;
  }
  return parsed.map((item) => item.osis).filter(Boolean).join(',') || null;
}

function compareLocation(a: Location, b: Location): number {
  return a.order - b.order || a.chapter - b.chapter || a.verse - b.verse;
}

function passageVerseBounds(verseSpec: string): [number, number] {
  const numbers = verseSpec.match(/\d+/g)?.map(Number) ?? [];
  if (numbers.length === 0) return [1, 999];
  return [numbers[0], numbers.length > 1 ? numbers[numbers.length - 1] : numbers[0]];
}

export function entryMatchesBibleReferences(
  entry: AnnotationEntry,
  references: ParsedBibleReference[],
  booksById: Record<string, Book>
): boolean {
  if (references.length === 0) return false;

  return entry.passages.some((passage) => {
    const book = booksById[passage.bookId];
    if (!book) return false;
    const [firstVerse, lastVerse] = passageVerseBounds(passage.verse);
    const passageStart = { order: book.order, chapter: passage.chapter, verse: firstVerse };
    const passageEnd = { order: book.order, chapter: passage.chapter, verse: lastVerse };

    return references.some(
      ({ start, end }) =>
        compareLocation(passageStart, end) <= 0 && compareLocation(passageEnd, start) >= 0
    );
  });
}
