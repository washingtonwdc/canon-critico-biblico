import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Highlighter,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import { CATEGORIES, CATEGORY_LIST } from '../data/categories';
import type { AnnotationEntry, Book, CategoryId } from '../types/bible';
import {
  BIBLE_VERSION_LIST,
  BIBLE_VERSIONS,
  getChapterVerses,
  loadBibleVersion,
  type BibleVersionId,
  type RawBibleBook,
} from '../utils/bibleVersions';
import { CategoryIcon } from './CategoryIcon';

type ReaderFontFamily = 'serif' | 'sans';
type ReaderThemeId = 'auto' | 'sepia' | 'paper' | 'night' | 'contrast';

const ALL_CATEGORY_IDS: CategoryId[] = CATEGORY_LIST.map((c) => c.id);

interface ReaderPrefs {
  fontSize: number;
  lineHeight: number;
  fontFamily: ReaderFontFamily;
  theme: ReaderThemeId;
  highlightAnnotatedVerses: boolean;
  highlightedCategories: CategoryId[];
}

const DEFAULT_READER_PREFS: ReaderPrefs = {
  fontSize: 18,
  lineHeight: 1.85,
  fontFamily: 'serif',
  theme: 'auto',
  highlightAnnotatedVerses: false,
  highlightedCategories: ALL_CATEGORY_IDS,
};

const READER_THEMES: Record<
  ReaderThemeId,
  { label: string; bg: string; fg: string; muted: string; swatch: string }
> = {
  auto: {
    label: 'Padrão',
    bg: '',
    fg: '',
    muted: '',
    swatch: 'linear-gradient(135deg, #f7f4ec 50%, #121620 50%)',
  },
  sepia: {
    label: 'Sépia',
    bg: '#f5ecd7',
    fg: '#2c2214',
    muted: '#6b5a42',
    swatch: '#f5ecd7',
  },
  paper: {
    label: 'Branco',
    bg: '#ffffff',
    fg: '#181c24',
    muted: '#525b6c',
    swatch: '#ffffff',
  },
  night: {
    label: 'Noturno',
    bg: '#101520',
    fg: '#e8e4d9',
    muted: '#9aa4b8',
    swatch: '#101520',
  },
  contrast: {
    label: 'Contraste',
    bg: '#05070a',
    fg: '#f8fafc',
    muted: '#cbd5e1',
    swatch: '#05070a',
  },
};

function loadReaderPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem('canon-critico-reader-prefs');
    if (!raw) return DEFAULT_READER_PREFS;
    return { ...DEFAULT_READER_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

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
  const parts = String(verseSpec)
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);

  for (const part of parts) {
    const m = part.match(/^(\d+)[a-zA-Z]?(?:\s*[-–—]\s*(\d+)[a-zA-Z]?)?/);
    if (!m) continue;
    const start = parseInt(m[1], 10);
    const end = m[2] ? parseInt(m[2], 10) : start;
    if (verseNum >= start && verseNum <= end) {
      return true;
    }
  }
  return false;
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
  prefs,
  onSelectVerseNote,
  mutedText = false,
  markScrollTarget = false,
}: {
  verses: string[];
  bookId: string;
  chapter: number;
  booksById: Record<string, Book>;
  chapterAnnotations: AnnotationEntry[];
  highlightedVerseSpec: string | null;
  highlightTick: number;
  prefs: ReaderPrefs;
  onSelectVerseNote: (entry: AnnotationEntry, verseNum: number) => void;
  mutedText?: boolean;
  markScrollTarget?: boolean;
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

  const themeStyle = READER_THEMES[prefs.theme];
  const textColor =
    prefs.theme !== 'auto'
      ? mutedText
        ? themeStyle.muted
        : themeStyle.fg
      : undefined;

  return (
    <p
      style={{
        fontSize: `${prefs.fontSize}px`,
        lineHeight: prefs.lineHeight,
        color: textColor,
      }}
      className={`${
        prefs.fontFamily === 'serif' ? 'font-serif-verse' : 'font-sans'
      } ${
        prefs.theme === 'auto'
          ? mutedText
            ? 'text-[var(--text-secondary)]'
            : 'text-[var(--text-primary)]'
          : ''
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

        const isTargetHighlighted =
          highlightedVerseSpec !== null &&
          verseMatchesRange(verseNum, highlightedVerseSpec);
        const isFirstTargetVerse =
          markScrollTarget &&
          isTargetHighlighted &&
          (verseNum === 1 ||
            !verseMatchesRange(verseNum - 1, highlightedVerseSpec));
        const activeHighlightCats = new Set(prefs.highlightedCategories);
        const matchingHighlightEntry =
          prefs.highlightAnnotatedVerses && info
            ? chapterAnnotations.find(
                (e) =>
                  activeHighlightCats.has(e.category) &&
                  e.passages.some(
                    (p) =>
                      p.bookId === bookId &&
                      p.chapter === chapter &&
                      verseMatchesRange(verseNum, p.verse)
                  )
              )
            : undefined;
        const highlightCat = matchingHighlightEntry
          ? CATEGORIES[matchingHighlightEntry.category]
          : null;
        const isAnnotatedHighlighted =
          !isTargetHighlighted &&
          Boolean(matchingHighlightEntry && highlightCat);

        return (
          <span
            key={verseNum}
            data-target-verse={isFirstTargetVerse ? 'true' : undefined}
            className="inline scroll-mt-28"
          >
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
                className="inline text-[11px] font-sans font-bold px-1 py-0.5 mr-1 rounded border tabular-nums cursor-pointer hover:brightness-110 transition-[filter]"
              >
                {verseNum}
              </sup>
            ) : (
              <sup className="text-[11px] font-sans font-semibold text-[var(--text-muted)] mr-1 tabular-nums select-none">
                {verseNum}
              </sup>
            )}
            <span
              key={
                isTargetHighlighted
                  ? `hl-${verseNum}-${highlightTick}`
                  : `txt-${verseNum}`
              }
              onClick={
                isAnnotatedHighlighted && matchingHighlightEntry
                  ? () => onSelectVerseNote(matchingHighlightEntry, verseNum)
                  : undefined
              }
              title={
                isAnnotatedHighlighted && matchingHighlightEntry && highlightCat
                  ? `${highlightCat.label}: ${matchingHighlightEntry.title}${crossRefHint} (clique para abrir)`
                  : undefined
              }
              style={
                isAnnotatedHighlighted && highlightCat
                  ? {
                      backgroundColor: highlightCat.bgSubtle,
                      borderBottom: `1.5px solid ${highlightCat.borderSubtle}`,
                    }
                  : undefined
              }
              className={
                isTargetHighlighted
                  ? 'verse-target-highlight'
                  : isAnnotatedHighlighted
                    ? 'verse-annotated-highlight'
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

  const [prefs, setPrefs] = useState<ReaderPrefs>(loadReaderPrefs);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const readerContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('canon-critico-reader-prefs', JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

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

  // Smoothly scroll to the highlighted passage once the chapter verses render
  useEffect(() => {
    if (!highlightState.spec || leftVerses.length === 0) return;
    const frame = window.requestAnimationFrame(() => {
      const target = readerContainerRef.current?.querySelector<HTMLElement>(
        '[data-target-verse="true"]'
      );
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [highlightState.spec, highlightState.tick, leftVerses.length, bookId, chapter]);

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
    setHighlightState((prev) => (prev.spec ? { ...prev, spec: null } : prev));
  };

  const handleChapterChange = (nextChapter: number) => {
    setChapter(nextChapter);
    setHighlightState((prev) => (prev.spec ? { ...prev, spec: null } : prev));
  };

  const handlePrevChapter = () => {
    setHighlightState((prev) => (prev.spec ? { ...prev, spec: null } : prev));
    if (chapter > 1) {
      setChapter((c) => c - 1);
    } else if (currentBook.order > 1) {
      const prevBook = books[currentBook.order - 2];
      setBookId(prevBook.id);
      setChapter(prevBook.chapters);
    }
  };

  const handleNextChapter = () => {
    setHighlightState((prev) => (prev.spec ? { ...prev, spec: null } : prev));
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
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        {/* Passage Navigation Group */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 shrink-0 pr-1">
            <BookOpen className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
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
            className="h-9 flex-1 sm:flex-none min-w-0 sm:min-w-[165px] px-3 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] cursor-pointer"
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

          <div className="inline-flex items-center gap-1.5 shrink-0">
            <label htmlFor="reader-chapter" className="sr-only">
              Capítulo
            </label>
            <select
              id="reader-chapter"
              value={chapter}
              onChange={(e) => handleChapterChange(Number(e.target.value))}
              className="h-9 px-3 rounded-lg text-sm font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] tabular-nums cursor-pointer"
            >
              {Array.from({ length: currentBook.chapters }, (_, i) => i + 1).map(
                (ch) => (
                  <option key={ch} value={ch}>
                    Capítulo {ch}
                  </option>
                )
              )}
            </select>

            <div className="inline-flex items-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] overflow-hidden shrink-0">
              <button
                type="button"
                onClick={handlePrevChapter}
                disabled={currentBook.order === 1 && chapter === 1}
                aria-label="Capítulo anterior"
                title="Capítulo anterior"
                className="h-9 w-8 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-px h-4 bg-[var(--border-subtle)]" aria-hidden="true" />
              <button
                type="button"
                onClick={handleNextChapter}
                disabled={
                  currentBook.order === books.length &&
                  chapter === currentBook.chapters
                }
                aria-label="Próximo capítulo"
                title="Próximo capítulo"
                className="h-9 w-8 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div className="hidden xl:block w-px h-6 bg-[var(--border-subtle)] shrink-0" aria-hidden="true" />

        {/* Translation / Parallel Mode Group */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 shrink-0 pr-1">
            <Columns2 className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Versões
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 flex-1">
            <label htmlFor="reader-v1" className="sr-only">
              Versão principal
            </label>
            <select
              id="reader-v1"
              value={leftVersion}
              onChange={(e) => setLeftVersion(e.target.value as BibleVersionId)}
              className="h-9 w-full sm:w-[225px] min-w-0 px-2.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-strong)] cursor-pointer truncate"
            >
              {BIBLE_VERSION_LIST.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} — {v.name}
                </option>
              ))}
            </select>

            {isParallel && (
              <button
                type="button"
                onClick={swapVersions}
                aria-label="Inverter colunas das versões"
                title="Inverter colunas"
                className="h-9 w-9 shrink-0 self-center inline-flex items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-canvas)] cursor-pointer transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            <label htmlFor="reader-v2" className="sr-only">
              Versão paralela
            </label>
            <select
              id="reader-v2"
              value={rightVersion}
              onChange={(e) =>
                setRightVersion(e.target.value as BibleVersionId | 'none')
              }
              className="h-9 w-full sm:w-[215px] min-w-0 px-2.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent-sky)] border border-[var(--border-strong)] cursor-pointer truncate"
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

      {/* Chapter Title & Reader Settings Gear */}
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0 flex-1">
          <h2 className="font-display-serif text-xl sm:text-3xl font-medium text-[var(--text-primary)] leading-tight">
            {currentBook.name} {chapter}
          </h2>
          <p className="text-xs text-[var(--text-muted)] tabular-nums mt-0.5">
            {chapterAnnotations.length > 0
              ? `${chapterAnnotations.length} ${
                  chapterAnnotations.length === 1
                    ? 'anotação crítica com referências cruzadas'
                    : 'anotações críticas com referências cruzadas'
                }`
              : 'Nenhuma anotação crítica catalogada neste capítulo'}
          </p>
        </div>

        {/* Top-right Settings Gear */}
        <div ref={settingsRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen((o) => !o)}
            aria-expanded={settingsOpen}
            aria-label="Personalizar fonte, espaçamento, destaque e cor da leitura"
            title="Configurações de leitura"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              settingsOpen
                ? 'bg-[var(--bg-elevated)] text-[var(--text-accent)] border-[var(--accent-focus)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-strong)]'
            }`}
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Configurações</span>
            {prefs.highlightAnnotatedVerses && (
              <span
                className="w-2 h-2 rounded-full bg-amber-500"
                title="Destaque das anotações ativado"
              />
            )}
          </button>

          {settingsOpen && (
            <div
              role="dialog"
              aria-label="Configurações de leitura"
              className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 shadow-2xl z-30 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Personalizar leitura
                </span>
                <button
                  type="button"
                  onClick={() => setPrefs(DEFAULT_READER_PREFS)}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Restaurar
                </button>
              </div>

              {/* Font Family */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Fonte
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'serif', label: 'Serifa (Livro)' },
                      { id: 'sans', label: 'Sem Serifa' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({ ...p, fontFamily: f.id }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        prefs.fontFamily === f.id
                          ? 'bg-amber-500/15 text-[var(--text-accent)] border-amber-500/45'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[var(--text-muted)]">
                    Tamanho da fonte
                  </span>
                  <span className="text-[var(--text-primary)] tabular-nums font-semibold">
                    {prefs.fontSize}px
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[15, 17, 18, 20, 23].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setPrefs((p) => ({ ...p, fontSize: sz }))}
                      className={`py-1.5 rounded-lg text-xs font-medium border tabular-nums transition-colors cursor-pointer ${
                        prefs.fontSize === sz
                          ? 'bg-amber-500/15 text-[var(--text-accent)] border-amber-500/45'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Height */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Espaçamento entre linhas
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { val: 1.55, label: 'Compacto' },
                      { val: 1.85, label: 'Confortável' },
                      { val: 2.2, label: 'Amplo' },
                    ] as const
                  ).map((lh) => (
                    <button
                      key={lh.val}
                      type="button"
                      onClick={() =>
                        setPrefs((p) => ({ ...p, lineHeight: lh.val }))
                      }
                      className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        prefs.lineHeight === lh.val
                          ? 'bg-amber-500/15 text-[var(--text-accent)] border-amber-500/45'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      {lh.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reading Color Theme */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                  Cor de fundo da leitura
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    Object.entries(READER_THEMES) as Array<
                      [ReaderThemeId, (typeof READER_THEMES)[ReaderThemeId]]
                    >
                  ).map(([id, t]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPrefs((p) => ({ ...p, theme: id }))}
                      title={t.label}
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                        prefs.theme === id
                          ? 'border-[var(--accent-focus)] text-[var(--text-primary)] font-semibold'
                          : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-slate-500/40"
                        style={{ background: t.swatch }}
                        aria-hidden="true"
                      />
                      <span className="w-full text-center leading-tight">
                        {t.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              {/* Highlight All Annotated Verses Toggle */}
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Highlighter className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                      Destacar versículos anotados
                    </span>
                    <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">
                      Realça no texto todos os versículos listados nas{' '}
                      <span className="tabular-nums font-medium">
                        {entries.length.toLocaleString('pt-BR')}
                      </span>{' '}
                      anotações.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs.highlightAnnotatedVerses}
                    aria-label="Destacar todos os versículos anotados na Bíblia completa"
                    onClick={() =>
                      setPrefs((p) => ({
                        ...p,
                        highlightAnnotatedVerses: !p.highlightAnnotatedVerses,
                      }))
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      prefs.highlightAnnotatedVerses
                        ? 'bg-amber-500 border-amber-500'
                        : 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                        prefs.highlightAnnotatedVerses
                          ? 'translate-x-5'
                          : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {prefs.highlightAnnotatedVerses && (
                  <div className="pt-2 space-y-1.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Filtrar categorias destacadas
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORY_LIST.map((cat) => {
                        const isCatOn = prefs.highlightedCategories.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            aria-pressed={isCatOn}
                            onClick={() =>
                              setPrefs((p) => {
                                const exists = p.highlightedCategories.includes(cat.id);
                                const next = exists
                                  ? p.highlightedCategories.filter((id) => id !== cat.id)
                                  : [...p.highlightedCategories, cat.id];
                                return {
                                  ...p,
                                  highlightedCategories:
                                    next.length > 0 ? next : ALL_CATEGORY_IDS,
                                };
                              })
                            }
                            style={
                              isCatOn
                                ? {
                                    color: cat.color,
                                    backgroundColor: cat.bgSubtle,
                                    borderColor: cat.borderSubtle,
                                  }
                                : undefined
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                              isCatOn
                                ? ''
                                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] opacity-60'
                            }`}
                          >
                            <CategoryIcon category={cat.id} className="w-3 h-3" />
                            <span>{cat.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active Highlighted Passage Banner */}
      {highlightState.spec && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-amber-500/40 bg-amber-500/12 text-xs text-[var(--text-primary)]">
          <div className="flex items-center gap-2">
            <Highlighter className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
            <span>
              Trecho em destaque:{' '}
              <strong className="font-semibold">
                {currentBook.name} {chapter}:{highlightState.spec}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHighlightState((prev) => ({ ...prev, spec: null }))}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Limpar destaque
          </button>
        </div>
      )}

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
        <div
          ref={readerContainerRef}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 overflow-hidden"
        >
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
            style={
              prefs.theme !== 'auto'
                ? { backgroundColor: READER_THEMES[prefs.theme].bg }
                : undefined
            }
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
                  prefs={prefs}
                  onSelectVerseNote={handleSelectVerseNote}
                  markScrollTarget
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
                  prefs={prefs}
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
