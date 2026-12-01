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
  initialVerse?: string;
  onSelectAnnotation: (entry: AnnotationEntry) => void;
}

function verseMatchesRange(verseNum: number, verseSpec: string): boolean {
  const m = String(verseSpec).match(/^(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return false;
  const start = parseInt(m[1], 10);
  const end = m[2] ? parseInt(m[2], 10) : start;
  return verseNum >= start && verseNum <= end;
}

interface VerseCrossRef {
  entry: AnnotationEntry;
  otherRefs: Array<{ ref: string; bookId: string; chapter: number }>;
}

function RunningChapterText({
  verses,
  bookId,
  chapter,
  booksById,
  chapterAnnotations,
  highlightedVerseSpec,
  highlightTick,
  onSelectVerseNote,
  mutedText = false,
}: {
  verses: string[];
  bookId: string;
  chapter: number;
  booksById: Record<string, Book>;
  chapterAnnotations: AnnotationEntry[];
  highlightedVerseSpec: string | null;
  highlightTick: number;
  onSelectVerseNote: (entry: AnnotationEntry, verseNum: number) => void;
  mutedText?: boolean;
}) {
  // Map each verse to its primary note + study-Bible cross-references to other passages
  const verseInfoMap = useMemo(() => {
    const map = new Map<
      number,
      { primary: AnnotationEntry; crossRefs: VerseCrossRef[] }
    >();

    for (let v = 1; v <= verses.length; v++) {
      const matching = chapterAnnotations.filter((e) =>
        e.passages.some(
          (p) =>
            p.bookId === bookId &&
            p.chapter === chapter &&
            verseMatchesRange(v, p.verse)
        )
      );
      if (matching.length === 0) continue;

      // Prioritize contradictions first so cross-references stand out
      const sorted = [...matching].sort((a, b) =>
        a.category === 'contradicoes' && b.category !== 'contradicoes'
          ? -1
          : a.category !== 'contradicoes' && b.category === 'contradicoes'
            ? 1
            : 0
      );

      const crossRefs: VerseCrossRef[] = [];
      for (const entry of sorted) {
        if (entry.passages.length < 2) continue;
        const others = entry.passages
          .filter((p) => !(p.bookId === bookId && p.chapter === chapter && verseMatchesRange(v, p.verse)))
          .map((p) => {
            const b = booksById[p.bookId];
            return {
              ref: b ? `${b.abbrev} ${p.chapter}:${p.verse}` : p.ref,
              bookId: p.bookId,
              chapter: p.chapter,
            };
          });
        if (others.length > 0) {
          crossRefs.push({ entry, otherRefs: others });
        }
      }

      map.set(v, { primary: sorted[0], crossRefs });
    }

    return map;
  }, [verses.length, chapterAnnotations, bookId, chapter, booksById]);

  return (
    <p
      className={`font-serif-verse text-[17.5px] sm:text-[18.5px] leading-[1.85] ${
        mutedText ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
      }`}
    >
      {verses.map((verseText, idx) => {
        const verseNum = idx + 1;
        const info = verseInfoMap.get(verseNum);
        const cat = info ? CATEGORIES[info.primary.category] : null;
        const crossRefHint =
          info && info.crossRefs.length > 0
            ? ` · Ref: ${info.crossRefs
                .slice(0, 2)
                .map((c) => c.otherRefs[0].ref)
                .join(', ')}`
            : '';

        const isTempHighlighted =
          highlightedVerseSpec !== null &&
          verseMatchesRange(verseNum, highlightedVerseSpec);

        return (
          <span key={verseNum} className="inline">
            {info && cat ? (
              <sup
                role="button"
                tabIndex={0}
                onClick={() => onSelectVerseNote(info.primary, verseNum)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectVerseNote(info.primary, verseNum);
                  }
                }}
                title={`${cat.label}: ${info.primary.title}${crossRefHint} (clique para abrir)`}
                style={{
                  color: cat.color,
                  backgroundColor: cat.bgSubtle,
                  borderColor: cat.borderSubtle,
                }}
                className="inline text-[11px] font-sans font-bold px-1 py-0.5 mr-1 rounded border tabular-nums cursor-pointer hover:brightness-110 transition-all"
              >
                {verseNum}
              </sup>
            ) : (
              <sup className="text-[11px] font-sans font-semibold text-[var(--text-muted)] mr-1 tabular-nums select-none">
                {verseNum}
              </sup>
            )}
            <span
              key={isTempHighlighted ? `hl-${verseNum}-${highlightTick}` : `txt-${verseNum}`}
              className={
                isTempHighlighted
                  ? 'verse-temp-highlight'
                  : 'verse-hover-trail'
              }
            >
              {verseText}
            </span>
            {idx < verses.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </p>
  );
}

export function BibleParallelReader({
  books,
  entries,
  initialBookId,
  initialChapter,
  initialLeftVersion,
  initialRightVersion,
  initialVerse,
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
    initialRightVersion ?? 'none'
  );

  const [highlightState, setHighlightState] = useState<{
    spec: string | null;
    tick: number;
  }>(() => ({ spec: initialVerse ?? null, tick: initialVerse ? 1 : 0 }));

  useEffect(() => {
    if (!highlightState.spec) return;
    const timer = window.setTimeout(() => {
      setHighlightState((prev) => ({ ...prev, spec: null }));
    }, 30000);
    return () => window.clearTimeout(timer);
  }, [highlightState]);

  const handleSelectVerseNote = (entry: AnnotationEntry, verseNum: number) => {
    setHighlightState({ spec: String(verseNum), tick: Date.now() });
    onSelectAnnotation(entry);
  };

  const [bibles, setBibles] = useState<
    Partial<Record<BibleVersionId, RawBibleBook[]>>
  >({});
  const [error, setError] = useState<string | null>(null);

  const booksById = useMemo(
    () => Object.fromEntries(books.map((b) => [b.id, b])),
    [books]
  );

  const currentBook = booksById[bookId] ?? books[0];

  useEffect(() => {
    let cancelled = false;
    const needed: BibleVersionId[] =
      rightVersion !== 'none' && rightVersion !== leftVersion
        ? [leftVersion, rightVersion]
        : [leftVersion];

    Promise.all(
      needed.map(async (v) => {
        const data = await loadBibleVersion(v);
        return [v, data] as const;
      })
    )
      .then((loaded) => {
        if (cancelled) return;
        setError(null);
        setBibles((prev) => {
          const next = { ...prev };
          for (const [v, data] of loaded) next[v] = data;
          return next;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Erro ao carregar Bíblia');
      });

    return () => {
      cancelled = true;
    };
  }, [leftVersion, rightVersion]);

  const loading =
    !bibles[leftVersion] ||
    (rightVersion !== 'none' && !bibles[rightVersion]);

  const leftVerses = useMemo(
    () => getChapterVerses(bibles[leftVersion], currentBook.order, chapter),
    [bibles, leftVersion, currentBook.order, chapter]
  );

  const rightVerses = useMemo(() => {
    if (rightVersion === 'none') return [];
    return getChapterVerses(bibles[rightVersion], currentBook.order, chapter);
  }, [bibles, rightVersion, currentBook.order, chapter]);

  const chapterAnnotations = useMemo(() => {
    return entries.filter((e) =>
      e.passages.some((p) => p.bookId === currentBook.id && p.chapter === chapter)
    );
  }, [entries, currentBook.id, chapter]);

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

  return (
    <section
      aria-label="Leitor Bíblico Paralelo"
      className="space-y-5"
    >
      {/* Bible.com-inspired Control Bar */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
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
            className="flex-1 sm:flex-none min-w-0 px-3 py-1.5 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] cursor-pointer"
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <Columns2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <label htmlFor="reader-v1" className="sr-only">
              Versão principal
            </label>
            <select
              id="reader-v1"
              value={leftVersion}
              onChange={(e) => setLeftVersion(e.target.value as BibleVersionId)}
              className="w-full sm:w-auto max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-strong)] cursor-pointer"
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

          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <label htmlFor="reader-v2" className="sr-only">
              Versão paralela
            </label>
            <select
              id="reader-v2"
              value={rightVersion}
              onChange={(e) =>
                setRightVersion(e.target.value as BibleVersionId | 'none')
              }
              className="w-full sm:w-auto max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent-sky)] border border-[var(--border-strong)] cursor-pointer"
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

      {/* Chapter Title */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <h2 className="font-display-serif text-2xl sm:text-3xl font-medium text-[var(--text-primary)]">
          {currentBook.name} {chapter}
        </h2>
        <span className="text-xs text-[var(--text-muted)] tabular-nums">
          {chapterAnnotations.length > 0
            ? `${chapterAnnotations.length} ${
                chapterAnnotations.length === 1
                  ? 'anotação crítica com referências cruzadas'
                  : 'anotações críticas com referências cruzadas'
              }`
            : 'Nenhuma anotação crítica catalogada neste capítulo'}
        </span>
      </div>

      {/* Running Prose Reading Area (Texto Corrido com Referências Cruzadas) */}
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
          {isParallel && (
            <div className="grid grid-cols-1 md:grid-cols-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80">
              <div className="px-6 py-2.5 text-xs font-semibold text-[var(--text-accent)]">
                {BIBLE_VERSIONS[leftVersion].code} —{' '}
                {BIBLE_VERSIONS[leftVersion].name}
              </div>
              <div className="px-6 py-2.5 text-xs font-semibold text-[var(--text-accent-sky)] md:border-l md:border-[var(--border-subtle)]">
                {BIBLE_VERSIONS[rightVersion].code} —{' '}
                {BIBLE_VERSIONS[rightVersion].name}
              </div>
            </div>
          )}

          <div
            className={`grid ${
              isParallel ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <article className="px-6 sm:px-8 py-6 sm:py-8">
              <div className={isParallel ? '' : 'max-w-3xl mx-auto'}>
                {!isParallel && (
                  <p className="text-xs font-semibold text-[var(--text-accent)] mb-4">
                    {BIBLE_VERSIONS[leftVersion].code} —{' '}
                    {BIBLE_VERSIONS[leftVersion].name}
                  </p>
                )}
                <RunningChapterText
                  verses={leftVerses}
                  bookId={currentBook.id}
                  chapter={chapter}
                  booksById={booksById}
                  chapterAnnotations={chapterAnnotations}
                  highlightedVerseSpec={highlightState.spec}
                  highlightTick={highlightState.tick}
                  onSelectVerseNote={handleSelectVerseNote}
                />
              </div>
            </article>

            {isParallel && (
              <article className="px-5 sm:px-8 py-6 sm:py-8 border-t md:border-t-0 md:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]/25">
                <p className="md:hidden text-xs font-semibold text-[var(--text-accent-sky)] mb-3">
                  {BIBLE_VERSIONS[rightVersion].code} —{' '}
                  {BIBLE_VERSIONS[rightVersion].name}
                </p>
                <RunningChapterText
                  verses={rightVerses}
                  bookId={currentBook.id}
                  chapter={chapter}
                  booksById={booksById}
                  chapterAnnotations={chapterAnnotations}
                  highlightedVerseSpec={highlightState.spec}
                  highlightTick={highlightState.tick}
                  onSelectVerseNote={handleSelectVerseNote}
                  mutedText
                />
              </article>
            )}
          </div>

          {/* Study-Bible Footnotes / Cross-References Index at Chapter Footer */}
          {chapterAnnotations.length > 0 && (
            <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 space-y-2.5">
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                Notas e referências cruzadas em {currentBook.name} {chapter}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {chapterAnnotations.map((note) => {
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
                      <CategoryIcon category={note.category} className="w-3.5 h-3.5" />
                      <span>{note.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
