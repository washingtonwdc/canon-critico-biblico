import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import {
  BIBLE_VERSION_LIST,
  BIBLE_VERSIONS,
  getChapterVerses,
  loadBibleVersion,
  type BibleVersionId,
  type RawBibleBook,
} from '../utils/bibleVersions';
import { CategoryIcon } from './CategoryIcon';

interface BibleParallelReaderProps {
  books: Book[];
  entries: AnnotationEntry[];
  initialBookId?: string;
  initialChapter?: number;
  initialLeftVersion?: BibleVersionId;
  initialRightVersion?: BibleVersionId | 'none';
  onSelectAnnotation: (entry: AnnotationEntry) => void;
}

function verseMatchesRange(verseNum: number, verseSpec: string): boolean {
  const m = String(verseSpec).match(/^(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return false;
  const start = parseInt(m[1], 10);
  const end = m[2] ? parseInt(m[2], 10) : start;
  return verseNum >= start && verseNum <= end;
}

export function BibleParallelReader({
  books,
  entries,
  initialBookId,
  initialChapter,
  initialLeftVersion,
  initialRightVersion,
  onSelectAnnotation,
}: BibleParallelReaderProps) {
  const [bookId, setBookId] = useState(
    initialBookId && initialBookId !== 'all' ? initialBookId : 'gen'
  );
  const [chapter, setChapter] = useState(initialChapter ?? 1);
  const [leftVersion, setLeftVersion] = useState<BibleVersionId>(
    initialLeftVersion ?? 'nvi'
  );
  const [rightVersion, setRightVersion] = useState<BibleVersionId | 'none'>(
    initialRightVersion ?? 'acf'
  );

  const [bibles, setBibles] = useState<
    Partial<Record<BibleVersionId, RawBibleBook[]>>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const booksById = useMemo(
    () => Object.fromEntries(books.map((b) => [b.id, b])),
    [books]
  );

  const currentBook = booksById[bookId] ?? books[0];

  useEffect(() => {
    if (initialBookId && initialBookId !== 'all' && booksById[initialBookId]) {
      setBookId(initialBookId);
      setChapter(
        initialChapter
          ? Math.max(1, Math.min(initialChapter, booksById[initialBookId].chapters))
          : 1
      );
    }
    if (initialLeftVersion) setLeftVersion(initialLeftVersion);
    if (initialRightVersion) setRightVersion(initialRightVersion);
  }, [initialBookId, initialChapter, initialLeftVersion, initialRightVersion, booksById]);

  useEffect(() => {
    let cancelled = false;
    const needed: BibleVersionId[] =
      rightVersion !== 'none' && rightVersion !== leftVersion
        ? [leftVersion, rightVersion]
        : [leftVersion];

    setLoading(true);
    setError(null);

    Promise.all(
      needed.map(async (v) => {
        const data = await loadBibleVersion(v);
        return [v, data] as const;
      })
    )
      .then((loaded) => {
        if (cancelled) return;
        setBibles((prev) => {
          const next = { ...prev };
          for (const [v, data] of loaded) next[v] = data;
          return next;
        });
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar Bíblia');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [leftVersion, rightVersion]);

  const leftVerses = useMemo(
    () => getChapterVerses(bibles[leftVersion], currentBook.order, chapter),
    [bibles, leftVersion, currentBook.order, chapter]
  );

  const rightVerses = useMemo(() => {
    if (rightVersion === 'none') return [];
    return getChapterVerses(bibles[rightVersion], currentBook.order, chapter);
  }, [bibles, rightVersion, currentBook.order, chapter]);

  // Annotations matching this book & chapter
  const chapterAnnotations = useMemo(() => {
    return entries.filter((e) =>
      e.passages.some((p) => p.bookId === currentBook.id && p.chapter === chapter)
    );
  }, [entries, currentBook.id, chapter]);

  const annotationsByVerse = useMemo(() => {
    const map = new Map<number, AnnotationEntry[]>();
    for (const entry of chapterAnnotations) {
      for (const p of entry.passages) {
        if (p.bookId !== currentBook.id || p.chapter !== chapter) continue;
        const m = String(p.verse).match(/^(\d+)/);
        const startV = m ? parseInt(m[1], 10) : 1;
        const list = map.get(startV) ?? [];
        if (!list.some((x) => x.id === entry.id)) {
          list.push(entry);
          map.set(startV, list);
        }
      }
    }
    return map;
  }, [chapterAnnotations, currentBook.id, chapter]);

  const handleBookChange = (nextBookId: string) => {
    setBookId(nextBookId);
    setChapter(1);
  };

  const handlePrevChapter = () => {
    if (chapter > 1) {
      setChapter((c) => c - 1);
    } else if (currentBook.order > 1) {
      const prevBook = books[currentBook.order - 2];
      setBookId(prevBook.id);
      setChapter(prevBook.chapters);
    }
  };

  const handleNextChapter = () => {
    if (chapter < currentBook.chapters) {
      setChapter((c) => c + 1);
    } else if (currentBook.order < books.length) {
      const nextBook = books[currentBook.order];
      setBookId(nextBook.id);
      setChapter(1);
    }
  };

  const swapVersions = () => {
    if (rightVersion === 'none') return;
    const prevLeft = leftVersion;
    setLeftVersion(rightVersion);
    setRightVersion(prevLeft);
  };

  const isParallel = rightVersion !== 'none';
  const maxVerses = Math.max(leftVerses.length, rightVerses.length);

  return (
    <section
      aria-label="Leitor Bíblico Paralelo"
      className="space-y-5"
    >
      {/* Bible.com-inspired Control Bar */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Book & Chapter Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 mr-1">
            <BookOpen className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Passagem
            </span>
          </div>

          <label htmlFor="reader-book" className="sr-only">
            Livro bíblico
          </label>
          <select
            id="reader-book"
            value={currentBook.id}
            onChange={(e) => handleBookChange(e.target.value)}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] cursor-pointer"
          >
            <optgroup label="Antigo Testamento">
              {books
                .filter((b) => b.testament === 'AT')
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Novo Testamento">
              {books
                .filter((b) => b.testament === 'NT')
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
            </optgroup>
          </select>

          <label htmlFor="reader-chapter" className="sr-only">
            Capítulo
          </label>
          <select
            id="reader-chapter"
            value={chapter}
            onChange={(e) => setChapter(Number(e.target.value))}
            className="px-3 py-1.5 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] tabular-nums cursor-pointer"
          >
            {Array.from({ length: currentBook.chapters }, (_, i) => i + 1).map(
              (ch) => (
                <option key={ch} value={ch}>
                  Capítulo {ch}
                </option>
              )
            )}
          </select>

          <div className="inline-flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={handlePrevChapter}
              disabled={currentBook.order === 1 && chapter === 1}
              aria-label="Capítulo anterior"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextChapter}
              disabled={
                currentBook.order === books.length &&
                chapter === currentBook.chapters
              }
              aria-label="Próximo capítulo"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Parallel Version Selectors */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Columns2 className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
            <label htmlFor="reader-v1" className="sr-only">
              Versão principal
            </label>
            <select
              id="reader-v1"
              value={leftVersion}
              onChange={(e) => setLeftVersion(e.target.value as BibleVersionId)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-strong)] cursor-pointer"
            >
              {BIBLE_VERSION_LIST.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} — {v.name}
                </option>
              ))}
            </select>
          </div>

          {isParallel && (
            <button
              type="button"
              onClick={swapVersions}
              aria-label="Inverter colunas das versões"
              title="Inverter colunas"
              className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <label htmlFor="reader-v2" className="sr-only">
              Versão paralela
            </label>
            <select
              id="reader-v2"
              value={rightVersion}
              onChange={(e) =>
                setRightVersion(e.target.value as BibleVersionId | 'none')
              }
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent-sky)] border border-[var(--border-strong)] cursor-pointer"
            >
              <option value="none">Modo coluna única</option>
              {BIBLE_VERSION_LIST.map((v) => (
                <option key={v.id} value={v.id}>
                  Paralelo: {v.code} — {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Chapter Title & Annotation Count */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 className="font-display-serif text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
          {currentBook.name} {chapter}
        </h2>
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {chapterAnnotations.length > 0
            ? `${chapterAnnotations.length} ${
                chapterAnnotations.length === 1
                  ? 'anotação crítica neste capítulo'
                  : 'anotações críticas neste capítulo'
              }`
            : 'Nenhuma anotação crítica catalogada neste capítulo'}
        </span>
      </div>

      {/* Reading Area */}
      {error ? (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-6 text-sm text-[var(--text-primary)]">
          {error}
        </div>
      ) : loading && leftVerses.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
          Carregando texto bíblico...
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 overflow-hidden">
          {/* Column Headers in Parallel Mode */}
          {isParallel && (
            <div className="grid grid-cols-1 md:grid-cols-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80">
              <div className="px-5 py-2.5 text-xs font-semibold text-[var(--text-accent)]">
                {BIBLE_VERSIONS[leftVersion].code} —{' '}
                {BIBLE_VERSIONS[leftVersion].name}
              </div>
              <div className="px-5 py-2.5 text-xs font-semibold text-[var(--text-accent-sky)] md:border-l md:border-[var(--border-subtle)]">
                {BIBLE_VERSIONS[rightVersion].code} —{' '}
                {BIBLE_VERSIONS[rightVersion].name}
              </div>
            </div>
          )}

          {/* Verse-by-Verse Rows */}
          <div className="divide-y divide-[var(--border-subtle)]">
            {Array.from({ length: maxVerses }, (_, idx) => {
              const verseNum = idx + 1;
              const textLeft = leftVerses[idx] ?? '';
              const textRight = rightVerses[idx] ?? '';
              const verseNotes = annotationsByVerse.get(verseNum) ?? [];
              const isHighlightedRow = chapterAnnotations.some((e) =>
                e.passages.some(
                  (p) =>
                    p.bookId === currentBook.id &&
                    p.chapter === chapter &&
                    verseMatchesRange(verseNum, p.verse)
                )
              );

              return (
                <div
                  key={verseNum}
                  className={`transition-colors ${
                    isHighlightedRow ? 'bg-amber-500/[0.04]' : ''
                  }`}
                >
                  <div
                    className={`grid ${
                      isParallel
                        ? 'grid-cols-1 md:grid-cols-2'
                        : 'grid-cols-1 max-w-3xl mx-auto'
                    }`}
                  >
                    {/* Left Version */}
                    <div className="px-5 py-3.5">
                      <p className="font-serif-verse text-[17px] leading-relaxed text-[var(--text-primary)]">
                        <sup className="text-[11px] font-sans font-semibold text-[var(--text-muted)] mr-1.5 tabular-nums select-none">
                          {verseNum}
                        </sup>
                        {textLeft}
                      </p>
                    </div>

                    {/* Right Version (Parallel) */}
                    {isParallel && (
                      <div className="px-5 py-3.5 md:border-l md:border-[var(--border-subtle)] bg-[var(--bg-surface)]/25">
                        <p className="font-serif-verse text-[17px] leading-relaxed text-[var(--text-secondary)]">
                          <sup className="text-[11px] font-sans font-semibold text-[var(--text-muted)] mr-1.5 tabular-nums select-none">
                            {verseNum}
                          </sup>
                          {textRight}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Annotation Pills for this verse */}
                  {verseNotes.length > 0 && (
                    <div className="px-5 pb-3 flex flex-wrap items-center gap-2">
                      {verseNotes.map((note) => {
                        const cat = CATEGORIES[note.category];
                        return (
                          <button
                            key={note.id}
                            type="button"
                            onClick={() => onSelectAnnotation(note)}
                            style={{
                              color: cat.color,
                              backgroundColor: cat.bgSubtle,
                              borderColor: cat.borderSubtle,
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            <CategoryIcon
                              category={note.category}
                              className="w-3.5 h-3.5"
                            />
                            <span>{note.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
