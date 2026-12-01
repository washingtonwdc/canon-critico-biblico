export type BibleVersionId =
  | 'nvi'
  | 'ntlh'
  | 'acf'
  | 'ara'
  | 'arc'
  | 'naa'
  | 'nvt'
  | 'kja'
  | 'as21'
  | 'aa';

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
  ntlh: {
    id: 'ntlh',
    code: 'NTLH',
    name: 'Nova Tradução na Linguagem de Hoje',
  },
  acf: {
    id: 'acf',
    code: 'ACF',
    name: 'Almeida Corrigida Fiel',
  },
  ara: {
    id: 'ara',
    code: 'ARA',
    name: 'Almeida Revista e Atualizada',
  },
  arc: {
    id: 'arc',
    code: 'ARC',
    name: 'Almeida Revista e Corrigida',
  },
  naa: {
    id: 'naa',
    code: 'NAA',
    name: 'Nova Almeida Atualizada',
  },
  nvt: {
    id: 'nvt',
    code: 'NVT',
    name: 'Nova Versão Transformadora',
  },
  kja: {
    id: 'kja',
    code: 'KJA',
    name: 'King James Atualizada',
  },
  as21: {
    id: 'as21',
    code: 'AS21',
    name: 'Almeida Século 21',
  },
  aa: {
    id: 'aa',
    code: 'AA',
    name: 'Almeida Revisada Imprensa Bíblica',
  },
};

export const BIBLE_VERSION_LIST: BibleVersionMeta[] = [
  BIBLE_VERSIONS.nvi,
  BIBLE_VERSIONS.ntlh,
  BIBLE_VERSIONS.acf,
  BIBLE_VERSIONS.ara,
  BIBLE_VERSIONS.arc,
  BIBLE_VERSIONS.naa,
  BIBLE_VERSIONS.nvt,
  BIBLE_VERSIONS.kja,
  BIBLE_VERSIONS.as21,
  BIBLE_VERSIONS.aa,
];

export interface RawBibleBook {
  abbrev: string;
  name: string;
  chapters: string[][];
}

const cache = new Map<BibleVersionId, RawBibleBook[]>();
const pending = new Map<BibleVersionId, Promise<RawBibleBook[]>>();

export interface BibleLoadProgress {
  loadedBytes: number;
  totalBytes: number | null;
}

export async function loadBibleVersion(
  versionId: BibleVersionId,
  onProgress?: (progress: BibleLoadProgress) => void
): Promise<RawBibleBook[]> {
  const cached = cache.get(versionId);
  if (cached) return cached;

  const inflight = pending.get(versionId);
  if (inflight) return inflight;

  const promise = fetch(`/bibles/${versionId}.json`)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Falha ao carregar tradução ${versionId.toUpperCase()}`);
      }
      // U9: sem onProgress (ou sem stream no response), o caminho é o de
      // antes. Com onProgress, os bytes são lidos em pedaços para o leitor
      // mostrar quantos MB já baixaram de cada tradução (~4 MB cada).
      if (!onProgress || !res.body) {
        return res.json() as Promise<RawBibleBook[]>;
      }
      const totalHeader = res.headers.get('content-length');
      const totalBytes = totalHeader ? parseInt(totalHeader, 10) : null;
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let loadedBytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loadedBytes += value.length;
          onProgress({ loadedBytes, totalBytes });
        }
      }
      const bytes = new Uint8Array(loadedBytes);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      return JSON.parse(
        new TextDecoder('utf-8').decode(bytes)
      ) as RawBibleBook[];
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
