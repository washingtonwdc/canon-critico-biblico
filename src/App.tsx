import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronDown,
  Columns2,
  GitFork,
  Moon,
  RotateCcw,
  Scale,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import booksData from './data/books.json';
import { CATEGORIES, CATEGORY_LIST } from './data/categories';
import { STUDY_TRACKS } from './data/studyTracks';
import type { AnnotationEntry, Book, CategoryId, SortMode } from './types/bible';
import type { BibleVersionId } from './utils/bibleVersions';
import { filterEntries, sortEntries } from './utils/bibleLayout';
import { entryMatchesBibleReferences, parseBibleReferences } from './utils/referenceParser';
import {
  classifyTension,
  TENSION_LIST,
  type TensionType,
} from './utils/tensionClassifier';
import { ArcDiagram } from './components/ArcDiagram';
import { AtlasSplashSkeleton } from './components/AtlasSplashSkeleton';
import { BibleParallelReader } from './components/BibleParallelReader';
import { CatalogView } from './components/CatalogView';
import { CategoryIcon } from './components/CategoryIcon';
import { ComparisonDrawer } from './components/ComparisonDrawer';
import { CompositionTimeline } from './components/CompositionTimeline';
import { GlossaryModal } from './components/GlossaryModal';
import { MethodologyModal } from './components/MethodologyModal';
import { StatsSection } from './components/StatsSection';
import { StudyTracksBar } from './components/StudyTracksBar';

type ActiveTab = 'arcos' | 'catalogo' | 'biblia' | 'estatisticas';
type OutrosSubthemeId =
  | 'all'
  | 'Absurdos e Narrativas Literais'
  | 'Intolerância Religiosa'
  | 'Sexualidade e Normas'
  | 'demais';

const OUTROS_SUBTHEMES: Array<{ id: OutrosSubthemeId; label: string }> = [
  { id: 'all', label: 'Todos em Outros' },
  { id: 'Absurdos e Narrativas Literais', label: 'Absurdos e Narrativas Literais' },
  { id: 'Intolerância Religiosa', label: 'Intolerância Religiosa' },
  { id: 'Sexualidade e Normas', label: 'Sexualidade e Normas' },
  { id: 'demais', label: 'Demais temas' },
];

const OUTROS_MAIN_TAGS = new Set([
  'Absurdos e Narrativas Literais',
  'Intolerância Religiosa',
  'Sexualidade e Normas',
]);

const QUICK_SEARCHES = ['Dilúvio', 'Judas', 'Gênesis', 'Davi', 'Jesus', 'Moisés'];
const FEATURED_ENTRY_LINKS: Array<{ id: string; label: string }> = [
  { id: 'contra-censo-davi', label: 'Censo de Davi' },
  { id: 'contra-criacao-ordem', label: 'Ordem da Criação' },
  { id: 'contra-judas-morte', label: 'Morte de Judas' },
  { id: 'ciencia-sol-parou-josue', label: 'Sol parado em Josué' },
];

let entriesCachePromise: Promise<AnnotationEntry[]> | null = null;

async function fetchEntriesWithProgress(
  url: string,
  onProgress?: (pct: number | null) => void
): Promise<AnnotationEntry[]> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const contentLengthHeader = res.headers.get('content-length');
  const totalBytes = contentLengthHeader ? Number(contentLengthHeader) : 0;

  if (!res.body || !Number.isFinite(totalBytes) || totalBytes <= 0) {
    onProgress?.(null);
    return (await res.json()) as AnnotationEntry[];
  }

  const reader = res.body.getReader();

  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      receivedBytes += value.byteLength;
      onProgress?.(Math.min(99, Math.round((receivedBytes / totalBytes) * 100)));
    }
  }

  onProgress?.(100);
  const merged = new Uint8Array(receivedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const text = new TextDecoder().decode(merged);
  return JSON.parse(text) as AnnotationEntry[];
}

function loadEntriesOnce(
  onProgress?: (pct: number | null) => void
): Promise<AnnotationEntry[]> {
  if (!entriesCachePromise) {
    const base = import.meta.env.BASE_URL ?? '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/entries.json`;
    entriesCachePromise = fetchEntriesWithProgress(url, onProgress);
  }
  return entriesCachePromise;
}

function readAnnotationIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('anotacao')?.trim();
  if (fromQuery) return fromQuery;
  const rawHash = window.location.hash.replace(/^#/, '').trim();
  if (rawHash && rawHash !== 'main-content') {
    return decodeURIComponent(rawHash);
  }
  return null;
}

export function App() {
  const books = booksData as Book[];
  const [entries, setEntries] = useState<AnnotationEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [entriesProgress, setEntriesProgress] = useState<number | null>(null);
  const [entriesError, setEntriesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    loadEntriesOnce((pct) => {
      if (active) setEntriesProgress(pct);
    })
      .then((data) => {
        if (!active) return;
        setEntries(data);
        setEntriesLoading(false);
      })
      .catch(() => {
        if (!active) return;
        entriesCachePromise = null;
        setEntriesError('Não foi possível carregar as anotações bíblicas.');
        setEntriesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>('arcos');
  const [category, setCategory] = useState<CategoryId | 'all'>('all');
  const [outrosSubtheme, setOutrosSubtheme] = useState<OutrosSubthemeId>('all');
  const [tensionFilter, setTensionFilter] = useState<TensionType | 'all'>('all');
  const [activeTrackId, setActiveTrackId] = useState<string | null>(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [testament, setTestament] = useState<'all' | 'AT' | 'NT'>('all');
  const [bookId, setBookId] = useState<string | 'all'>('all');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(query), 180);
    return () => window.clearTimeout(t);
  }, [query]);
  const [sortMode, setSortMode] = useState<SortMode>('canonical');
  const [randomSeed, setRandomSeed] = useState(42);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(() =>
    readAnnotationIdFromUrl()
  );

  // Sync deep link (?anotacao=<id>) with URL without cluttering history
  useEffect(() => {
    if (typeof window === 'undefined' || entriesLoading) return;
    const url = new URL(window.location.href);
    const currentParam = url.searchParams.get('anotacao');
    if (selectedEntryId) {
      if (currentParam !== selectedEntryId) {
        url.searchParams.set('anotacao', selectedEntryId);
        window.history.replaceState(null, '', url.toString());
      }
    } else if (currentParam !== null) {
      url.searchParams.delete('anotacao');
      window.history.replaceState(null, '', url.toString());
    }
  }, [selectedEntryId, entriesLoading]);

  useEffect(() => {
    const handlePopState = () => {
      setSelectedEntryId(readAnnotationIdFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [readerTarget, setReaderTarget] = useState<{
    bookId: string;
    chapter: number;
    v1: BibleVersionId;
    v2: BibleVersionId | 'none';
    verse?: string;
  } | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('canon-critico-mode') === 'light'
        ? 'light'
        : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.mode = themeMode;
    try {
      localStorage.setItem('canon-critico-mode', themeMode);
    } catch {
      // ignore storage errors
    }
  }, [themeMode]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const booksById = useMemo(
    () => Object.fromEntries(books.map((b) => [b.id, b])),
    [books]
  );

  // Keyboard shortcut Ctrl+K to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Compact sticky header + Back-to-top visibility on scroll
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setIsScrolled(y > 40);
      setShowBackToTop(y > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const entryIdSet = useMemo(
    () => new Set(entries.map((e) => e.id)),
    [entries]
  );

  const activeTrack = useMemo(
    () => STUDY_TRACKS.find((t) => t.id === activeTrackId) ?? null,
    [activeTrackId]
  );

  const parsedReferences = useMemo(
    () => parseBibleReferences(debouncedQuery, books),
    [debouncedQuery, books]
  );
  const isReferenceSearch = parsedReferences.length > 0;
  const filteredEntries = useMemo(() => {
    if (activeTrack) {
      const byId = new Map(entries.map((e) => [e.id, e]));
      return activeTrack.entryIds
        .map((id) => byId.get(id))
        .filter((e): e is AnnotationEntry => Boolean(e));
    }

    const filtered = filterEntries(entries, booksById, {
      category,
      testament,
      bookId,
      query: isReferenceSearch ? '' : debouncedQuery,
    });
    const referenceFiltered = isReferenceSearch
      ? filtered.filter((entry) =>
          entryMatchesBibleReferences(entry, parsedReferences, booksById)
        )
      : filtered;
    const subthemeFiltered =
      category === 'outros' && outrosSubtheme !== 'all'
        ? referenceFiltered.filter((entry) =>
            outrosSubtheme === 'demais'
              ? !entry.tags.some((t) => OUTROS_MAIN_TAGS.has(t))
              : entry.tags.includes(outrosSubtheme)
          )
        : referenceFiltered;
    const tensionFiltered =
      category === 'contradicoes' && tensionFilter !== 'all'
        ? subthemeFiltered.filter(
            (entry) => classifyTension(entry)?.id === tensionFilter
          )
        : subthemeFiltered;
    return sortEntries(tensionFiltered, booksById, sortMode, randomSeed);
  }, [
    activeTrack,
    entries,
    booksById,
    category,
    outrosSubtheme,
    tensionFilter,
    testament,
    bookId,
    debouncedQuery,
    isReferenceSearch,
    parsedReferences,
    sortMode,
    randomSeed,
  ]);

  const categoryCounts = useMemo(() => {
    const base = filterEntries(entries, booksById, {
      category: 'all',
      testament,
      bookId,
      query: isReferenceSearch ? '' : debouncedQuery,
    }).filter((entry) =>
      !isReferenceSearch || entryMatchesBibleReferences(entry, parsedReferences, booksById)
    );
    const counts: Record<CategoryId | 'all', number> = {
      all: base.length,
      contradicoes: 0,
      ciencia: 0,
      violencia: 0,
      mulheres: 0,
      outros: 0,
    };
    for (const item of base) {
      counts[item.category] += 1;
    }
    return counts;
  }, [
    entries,
    booksById,
    testament,
    bookId,
    debouncedQuery,
    isReferenceSearch,
    parsedReferences,
  ]);

  const selectedIndex = useMemo(
    () => filteredEntries.findIndex((e) => e.id === selectedEntryId),
    [filteredEntries, selectedEntryId]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedEntryId) return null;
    return entries.find((e) => e.id === selectedEntryId) ?? null;
  }, [entries, selectedEntryId]);

  const featuredEntries = useMemo(() => {
    if (entries.length === 0) return [];
    const byId = new Map(entries.map((e) => [e.id, e]));
    return FEATURED_ENTRY_LINKS.filter((item) => byId.has(item.id));
  }, [entries]);

  const hasSecondaryFilters =
    testament !== 'all' || bookId !== 'all' || sortMode !== 'canonical';

  const hasActiveFilters =
    category !== 'all' ||
    outrosSubtheme !== 'all' ||
    tensionFilter !== 'all' ||
    activeTrackId !== null ||
    testament !== 'all' ||
    bookId !== 'all' ||
    query.trim() !== '';

  const resetFilters = () => {
    setCategory('all');
    setOutrosSubtheme('all');
    setTensionFilter('all');
    setActiveTrackId(null);
    setTestament('all');
    setBookId('all');
    setQuery('');
  };

  const handleFilterByBookFromStats = (targetBookId: string) => {
    setBookId(targetBookId);
    setCategory('all');
    setActiveTab('arcos');
  };

  return (
    <div className="min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Skip link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-amber-400 focus:text-slate-950 focus:font-semibold"
      >
        Ir para o conteúdo principal
      </a>

      {/* Compact Single-Row Sticky Header */}
      <header
        className={`border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-md sticky top-0 z-30 transition-[padding] duration-150 ${
          isScrolled
            ? 'pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-2 sm:py-2'
            : 'pt-[calc(env(safe-area-inset-top,0px)+16px)] pb-2.5 sm:py-2.5'
        } ${selectedEntry ? 'print:hidden' : ''}`}
      >
        <div className="mx-auto w-full min-w-0 max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 lg:gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/35 text-[var(--text-accent)] shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
                aria-hidden="true"
              >
                {/* Open scripture pages */}
                <path d="M3 12.5v6.2c2.8-1.2 6.2-1.2 9 .3 2.8-1.5 6.2-1.5 9-.3v-6.2" />
                <path d="M12 12.2v6.8" />
                {/* Contrasting / cross-reference arcs connecting both sides */}
                <path d="M6.2 11.8C7.6 5.4 16.4 5.4 17.8 11.8" />
                <path d="M9.2 12.2c1-3.2 4.6-3.2 5.6 0" opacity="0.65" />
                <circle cx="6.2" cy="11.8" r="1.15" fill="currentColor" stroke="none" />
                <circle cx="17.8" cy="11.8" r="1.15" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <h1 className="font-display-serif text-xl sm:text-2xl font-semibold tracking-[-0.025em] text-[var(--text-primary)] whitespace-nowrap">
              Cânon Crítico
            </h1>
            {!entriesLoading && (
              <span className="hidden xl:inline-block text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {entries.length.toLocaleString('pt-BR')}
              </span>
            )}
          </div>

          {/* Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Modos de visualização"
            className="order-3 lg:order-2 w-full lg:w-auto flex items-center gap-0.5 xl:gap-1 overflow-x-auto lg:overflow-visible no-scrollbar border-t lg:border-t-0 border-[var(--border-subtle)] pt-1.5 lg:pt-0"
          >
            <button
              type="button"
              role="tab"
              id="tab-arcos"
              aria-selected={activeTab === 'arcos'}
              onClick={() => setActiveTab('arcos')}
              className={`inline-flex items-center gap-1.5 px-2.5 lg:px-2 xl:px-2.5 py-1.5 text-xs sm:text-[13px] xl:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                activeTab === 'arcos'
                  ? 'text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <GitFork className="w-4 h-4 shrink-0" aria-hidden="true" />
              Explorar Arcos
            </button>

            <button
              type="button"
              role="tab"
              id="tab-catalogo"
              aria-selected={activeTab === 'catalogo'}
              onClick={() => setActiveTab('catalogo')}
              className={`inline-flex items-center gap-1.5 px-2.5 lg:px-2 xl:px-2.5 py-1.5 text-xs sm:text-[13px] xl:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                activeTab === 'catalogo'
                  ? 'text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              Catálogo Anotado
              {!entriesLoading && (
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] tabular-nums">
                  {filteredEntries.length.toLocaleString('pt-BR')}
                </span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              id="tab-biblia"
              aria-selected={activeTab === 'biblia'}
              onClick={() => setActiveTab('biblia')}
              className={`inline-flex items-center gap-1.5 px-2.5 lg:px-2 xl:px-2.5 py-1.5 text-xs sm:text-[13px] xl:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                activeTab === 'biblia'
                  ? 'text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Columns2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Bíblia Paralela
            </button>

            <button
              type="button"
              role="tab"
              id="tab-estatisticas"
              aria-selected={activeTab === 'estatisticas'}
              onClick={() => setActiveTab('estatisticas')}
              className={`inline-flex items-center gap-1.5 px-2.5 lg:px-2 xl:px-2.5 py-1.5 text-xs sm:text-[13px] xl:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                activeTab === 'estatisticas'
                  ? 'text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Estatísticas
            </button>
          </div>

          {/* Search + Theme Toggle */}
          <div className="order-2 lg:order-3 flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-0">
            <div className="flex-1 sm:w-[220px] md:w-[230px] lg:w-[210px] xl:w-[235px] min-w-0">
              <label htmlFor="global-search" className="sr-only">
                Buscar por palavra-chave, livro ou tema
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  id="global-search"
                  type="text"
                  role="searchbox"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar tema ou ref…"
                  className="w-full pl-9 pr-14 py-1.5 rounded-xl text-xs sm:text-sm bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-strong)] focus:border-[var(--accent-focus)] transition-colors"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded">
                    Ctrl+K
                  </kbd>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setThemeMode((m) => (m === 'dark' ? 'light' : 'dark'))
              }
              aria-label={
                themeMode === 'dark'
                  ? 'Ativar modo claro'
                  : 'Ativar modo escuro'
              }
              title={
                themeMode === 'dark'
                  ? 'Alternar para Modo Claro'
                  : 'Alternar para Modo Escuro'
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-strong)] transition-colors cursor-pointer shrink-0"
            >
              {themeMode === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                  <span className="hidden xl:inline">Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                  <span className="hidden xl:inline">Escuro</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4 ${
          selectedEntry ? 'print:hidden' : ''
        }`}
      >
        {/* Editorial Opening Strip (only on Arcos tab without active filters after load) */}
        {activeTab === 'arcos' && !entriesLoading && !hasActiveFilters && (
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 pb-2.5 border-b border-[var(--border-subtle)]">
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-snug">
              <strong className="font-semibold text-[var(--text-primary)] tabular-nums">
                {entries.length.toLocaleString('pt-BR')}
              </strong>{' '}
              anotações em 10 traduções com contexto histórico-crítico e leitura apologética.
            </p>
            {featuredEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <span className="text-xs text-[var(--text-muted)] mr-0.5">
                  Comece por:
                </span>
                {featuredEntries.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedEntryId(item.id)}
                    className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-accent)] border border-[var(--border-subtle)] hover:border-amber-500/45 hover:bg-amber-500/10 transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Category Pills + Collapsible Secondary Filters */}
        {(activeTab === 'arcos' || activeTab === 'catalogo') && (
          <section
            aria-label="Filtros por categoria, livro e ordenação"
            className="space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              {/* Category pills */}
              <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 min-w-0">
                <button
                  type="button"
                  onClick={() => setCategory('all')}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    category === 'all'
                      ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border-transparent'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <CategoryIcon category="all" className="w-3.5 h-3.5" />
                  <span>
                    Todas
                    {!entriesLoading && (
                      <>
                        {' ('}
                        <span className="tabular-nums">
                          {categoryCounts.all.toLocaleString('pt-BR')}
                        </span>
                        {')'}
                      </>
                    )}
                  </span>
                </button>

                {CATEGORY_LIST.map((cat) => {
                  const isActive = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        const nextCat = isActive ? 'all' : cat.id;
                        setCategory(nextCat);
                        setActiveTrackId(null);
                        if (nextCat !== 'outros') setOutrosSubtheme('all');
                        if (nextCat !== 'contradicoes') setTensionFilter('all');
                      }}
                      style={
                        isActive
                          ? {
                              backgroundColor: cat.bgSubtle,
                              borderColor: cat.color,
                              color: cat.color,
                            }
                          : undefined
                      }
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                        isActive
                          ? ''
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                      <span>
                        {cat.label}
                        {!entriesLoading && (
                          <>
                            {' ('}
                            <span className="tabular-nums">
                              {categoryCounts[cat.id].toLocaleString('pt-BR')}
                            </span>
                            {')'}
                          </>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Reset & Disclosure Trigger */}
              <div className="flex items-center gap-2 shrink-0">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Contextual Tension Taxonomy Strip when "Contradições" is selected */}
            {category === 'contradicoes' && !activeTrack && (
              <div
                aria-label="Tipo de tensão em Contradições"
                className="flex flex-wrap items-center gap-1.5 pt-1"
              >
                <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
                  Natureza da tensão:
                </span>
                <button
                  type="button"
                  onClick={() => setTensionFilter('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    tensionFilter === 'all'
                      ? 'bg-amber-500/18 text-[var(--text-accent)] border-amber-500/50'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  Todas
                </button>
                {TENSION_LIST.map((t) => {
                  const isActiveT = tensionFilter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      title={t.description}
                      onClick={() => setTensionFilter(t.id)}
                      style={
                        isActiveT
                          ? {
                              color: t.color,
                              backgroundColor: t.bgSubtle,
                              borderColor: t.borderSubtle,
                            }
                          : undefined
                      }
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                        isActiveT
                          ? ''
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Contextual Subthemes Strip when "Outros Temas" is selected */}
            {category === 'outros' && !activeTrack && (
              <div
                aria-label="Subtemas de Outros Temas"
                className="flex flex-wrap items-center gap-1.5 pt-1"
              >
                <span className="text-[11px] font-medium text-[var(--text-muted)] mr-1">
                  Subtema:
                </span>
                {OUTROS_SUBTHEMES.map((sub) => {
                  const isSubActive = outrosSubtheme === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setOutrosSubtheme(sub.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                        isSubActive
                          ? 'bg-teal-500/18 text-[var(--accent-outros)] border-teal-500/50'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Secondary Filters & Quick Suggestions behind native <details> disclosure */}
            <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70">
              <summary className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer select-none list-none">
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                  <span>Filtros, ordenação e sugestões de busca</span>
                  {hasSecondaryFilters && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/18 text-[var(--text-accent)] border border-amber-500/35">
                      Ativo
                    </span>
                  )}
                </span>
                <ChevronDown
                  className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                  aria-hidden="true"
                />
              </summary>

              <div className="px-3.5 pb-3 pt-2.5 border-t border-[var(--border-subtle)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      role="group"
                      aria-label="Filtrar por Testamento"
                      className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5"
                    >
                      {(['all', 'AT', 'NT'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTestament(t)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            testament === t
                              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {t === 'all' ? 'Todos' : t}
                        </button>
                      ))}
                    </div>

                    <label htmlFor="book-select" className="sr-only">
                      Filtrar por livro bíblico
                    </label>
                    <select
                      id="book-select"
                      value={bookId}
                      onChange={(e) => setBookId(e.target.value)}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <option value="all">Todos os 66 livros</option>
                      <optgroup label="Antigo Testamento">
                        {books
                          .filter((b) => b.testament === 'AT')
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.chapters} cap.)
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="Novo Testamento">
                        {books
                          .filter((b) => b.testament === 'NT')
                          .map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name} ({b.chapters} cap.)
                            </option>
                          ))}
                      </optgroup>
                    </select>
                  </div>

                  {/* Sort selector */}
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                    <label htmlFor="sort-select" className="sr-only">
                      Ordenar resultados
                    </label>
                    <select
                      id="sort-select"
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as SortMode)}
                      className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-canvas)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
                    >
                      <option value="canonical">Ordem Canônica (Gênesis a Apocalipse)</option>
                      <option value="passages">Mais textos envolvidos (3+)</option>
                      <option value="random">Aleatório (Descoberta)</option>
                    </select>
                    {sortMode === 'random' && (
                      <button
                        type="button"
                        onClick={() => setRandomSeed((s) => s + 1)}
                        aria-label="Embaralhar novamente"
                        title="Embaralhar novamente"
                        className="p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                  <span className="text-[11px] text-[var(--text-muted)] mr-0.5">
                    Sugestões:
                  </span>
                  {QUICK_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(query === term ? '' : term)}
                      className={`px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap border transition-colors cursor-pointer ${
                        query.toLowerCase() === term.toLowerCase()
                          ? 'bg-amber-500/20 text-[var(--text-accent)] border-amber-500/40'
                          : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </details>
            {/* Guided Study Tracks (6 Curated Dossiers) */}
            {!entriesLoading && (
              <StudyTracksBar
                activeTrackId={activeTrackId}
                availableEntryIds={entryIdSet}
                onSelectTrack={(trackId) => {
                  setActiveTrackId(trackId);
                  if (trackId) {
                    setCategory('all');
                    setOutrosSubtheme('all');
                    setTensionFilter('all');
                    setTestament('all');
                    setBookId('all');
                    setQuery('');
                  }
                }}
              />
            )}
          </section>
        )}

        {/* Active Category Description Banner */}
        {(activeTab === 'arcos' || activeTab === 'catalogo') && category !== 'all' && (
          <div
            className="rounded-xl border px-4 py-3 flex items-center gap-3 text-xs sm:text-sm"
            style={{
              backgroundColor: CATEGORIES[category].bgSubtle,
              borderColor: CATEGORIES[category].borderSubtle,
              color: 'var(--text-primary)',
            }}
          >
            <span style={{ color: CATEGORIES[category].color }}>
              <CategoryIcon category={category} className="w-4 h-4 shrink-0" />
            </span>
            <p className="text-[var(--text-secondary)]">
              <strong className="text-[var(--text-primary)]">
                {CATEGORIES[category].label}:
              </strong>{' '}
              {CATEGORIES[category].description}
            </p>
          </div>
        )}

        {/* Error Banner for async entries.json */}
        {entriesError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-400"
          >
            {entriesError}
          </div>
        )}

        {/* Compact Progress Banner only when loading on non-atlas tabs */}
        {entriesLoading && (activeTab === 'biblia' || activeTab === 'estatisticas') && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-[var(--text-secondary)]"
          >
            <span>Carregando anotações do Cânon Crítico…</span>
            <progress
              className="canon-progress w-36 shrink-0"
              aria-label="Carregando anotações"
              {...(entriesProgress !== null ? { value: entriesProgress, max: 100 } : {})}
            />
          </div>
        )}

        {/* Tab Panel: Explorar Arcos */}
        {activeTab === 'arcos' &&
          (entriesLoading ? (
            <AtlasSplashSkeleton progress={entriesProgress} />
          ) : (
            <div className="space-y-6 atlas-reveal">
              <ArcDiagram
                books={books}
                entries={filteredEntries}
                selectedEntryId={selectedEntryId}
                selectedBookId={bookId}
                onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
                onSelectBook={(id) => setBookId(id)}
              />

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Passagens exibidas no gráfico ({filteredEntries.length.toLocaleString('pt-BR')})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('catalogo')}
                    className="text-xs font-medium text-[var(--text-accent)] hover:opacity-80 cursor-pointer"
                  >
                    Abrir catálogo completo
                  </button>
                </div>
                <CatalogView
                  entries={filteredEntries}
                  selectedEntryId={selectedEntryId}
                  onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
                  onResetFilters={resetFilters}
                />
              </div>
            </div>
          ))}

        {/* Tab Panel: Catálogo Anotado */}
        {activeTab === 'catalogo' &&
          (entriesLoading ? (
            <AtlasSplashSkeleton progress={entriesProgress} />
          ) : (
            <div className="atlas-reveal">
              <CatalogView
                entries={filteredEntries}
                selectedEntryId={selectedEntryId}
                onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
                onResetFilters={resetFilters}
              />
            </div>
          ))}

        {/* Tab Panel: Bíblia Paralela */}
        {activeTab === 'biblia' && (
          <BibleParallelReader
            key={
              readerTarget
                ? `${readerTarget.bookId}-${readerTarget.chapter}-${readerTarget.v1}-${readerTarget.v2}-${readerTarget.verse ?? ''}`
                : 'default'
            }
            books={books}
            entries={entries}
            initialBookId={readerTarget?.bookId ?? bookId}
            initialChapter={readerTarget?.chapter}
            initialLeftVersion={readerTarget?.v1}
            initialRightVersion={readerTarget?.v2}
            initialVerse={readerTarget?.verse}
            onSelectAnnotation={(entry) => setSelectedEntryId(entry.id)}
          />
        )}

        {/* Tab Panel: Estatísticas & Cronologia */}
        {activeTab === 'estatisticas' && (
          <div className="space-y-6">
            <StatsSection
              books={books}
              entries={entries}
              onFilterByBook={handleFilterByBookFromStats}
            />
            <CompositionTimeline
              books={books}
              entries={entries}
              onFilterByBook={handleFilterByBookFromStats}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer
        className={`border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 mt-12 ${
          selectedEntry ? 'print:hidden' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <p>
            Base estruturada com os 66 livros da Bíblia e{' '}
            {entries.length.toLocaleString('pt-BR')} análises em Português do Brasil (10 traduções).
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setGlossaryOpen(true)}
              className="inline-flex items-center gap-1.5 text-[var(--text-accent)] hover:opacity-80 underline underline-offset-4 cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
              Glossário Exegético
            </button>
            <button
              type="button"
              onClick={() => setMethodologyOpen(true)}
              className="inline-flex items-center gap-1.5 text-[var(--text-accent)] hover:opacity-80 underline underline-offset-4 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              Metodologia &amp; Fontes
            </button>
            <a
              href="https://philb61.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-secondary)] underline underline-offset-4"
            >
              BibViz Project
            </a>
            <a
              href="https://www.skepticsannotatedbible.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--text-secondary)] underline underline-offset-4"
            >
              Skeptic’s Annotated Bible
            </a>
          </div>
        </div>
      </footer>

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Voltar ao topo"
          title="Voltar ao topo"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xl hover:border-amber-400 hover:text-amber-200 transition-colors cursor-pointer print:hidden"
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Topo</span>
        </button>
      )}

      {/* Side-by-Side Comparison Drawer */}
      <ComparisonDrawer
        entry={selectedEntry}
        allEntries={entries}
        booksById={booksById}
        currentIndex={selectedIndex}
        totalCount={filteredEntries.length}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredEntries.length - 1}
        onClose={() => setSelectedEntryId(null)}
        onPrev={() => {
          if (selectedIndex > 0) {
            setSelectedEntryId(filteredEntries[selectedIndex - 1].id);
          }
        }}
        onNext={() => {
          if (selectedIndex >= 0 && selectedIndex < filteredEntries.length - 1) {
            setSelectedEntryId(filteredEntries[selectedIndex + 1].id);
          }
        }}
        onSelectEntry={(nextEntry) => setSelectedEntryId(nextEntry.id)}
        onSelectTag={(tag) => setQuery(tag)}
        onOpenGlossary={() => setGlossaryOpen(true)}
        onOpenChapter={(targetBookId, targetChapter, v1, v2, verse) => {
          setReaderTarget({
            bookId: targetBookId,
            chapter: targetChapter,
            v1,
            v2,
            verse,
          });
          setActiveTab('biblia');
          if (!verse) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      {/* Editorial Methodology & Sources Modal */}
      <MethodologyModal
        open={methodologyOpen}
        totalEntries={entries.length}
        onClose={() => setMethodologyOpen(false)}
      />

      {/* Exegetical Glossary Modal */}
      <GlossaryModal
        open={glossaryOpen}
        onClose={() => setGlossaryOpen(false)}
      />
    </div>
  );
}

export default App;
