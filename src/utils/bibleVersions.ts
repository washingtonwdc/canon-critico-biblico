export type BibleVersionId = 'nvi' | 'acf' | 'aa';

export interface BibleVersionMeta {
  id: BibleVersionId;
  code: string;
  name: string;
}

export const BIBLE_VERSIONS: Record<BibleVersionId, BibleVersionMeta> = {
  nvi: {
    id: 'nvi',
    code: 'NVI',
    name: 'Nova Versão Internacional',
  },
  acf: {
    id: 'acf',
    code: 'ACF',
    name: 'Almeida Corrigida Fiel',
  },
  aa: {
    id: 'aa',
    code: 'AA',
    name: 'Almeida Revisada Imprensa Bíblica',
  },
};

export const BIBLE_VERSION_LIST: BibleVersionMeta[] = [
  BIBLE_VERSIONS.nvi,
  BIBLE_VERSIONS.acf,
  BIBLE_VERSIONS.aa,
];

export interface RawBibleBook {
  abbrev: string;
  name: string;
  chapters: string[][];
}

const cache = new Map<BibleVersionId, RawBibleBook[]>();
const pending = new Map<BibleVersionId, Promise<RawBibleBook[]>>();

export async function loadBibleVersion(
  versionId: BibleVersionId
): Promise<RawBibleBook[]> {
  const cached = cache.get(versionId);
  if (cached) return cached;

  const inflight = pending.get(versionId);
  if (inflight) return inflight;

  const promise = fetch(`/bibles/${versionId}.json`)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Falha ao carregar tradução ${versionId.toUpperCase()}`);
      }
      return res.json() as Promise<RawBibleBook[]>;
    })
    .then((data) => {
      cache.set(versionId, data);
      pending.delete(versionId);
      return data;
    })
    .catch((err) => {
      pending.delete(versionId);
      throw err;
    });

  pending.set(versionId, promise);
  return promise;
}

export function getChapterVerses(
  bible: RawBibleBook[] | undefined,
  bookOrder: number,
  chapter: number
): string[] {
  if (!bible) return [];
  const book = bible[bookOrder - 1];
  if (!book) return [];
  return book.chapters[chapter - 1] ?? [];
}

export function getVerseRangeText(
  bible: RawBibleBook[] | undefined,
  bookOrder: number,
  chapter: number,
  verseSpec: string
): string {
  const verses = getChapterVerses(bible, bookOrder, chapter);
  if (verses.length === 0) return '';

  const m = String(verseSpec).match(/^(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return verses[0] ?? '';

  const start = Math.max(1, parseInt(m[1], 10));
  const end = m[2] ? Math.min(verses.length, parseInt(m[2], 10)) : start;

  const slice: string[] = [];
  for (let v = start; v <= Math.min(end, start + 4); v++) {
    if (verses[v - 1]) slice.push(verses[v - 1]);
  }
  let text = slice.join(' ');
  if (end - start > 4) text += ' (...)';
  return text;
}
