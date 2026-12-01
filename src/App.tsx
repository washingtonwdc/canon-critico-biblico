import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  BookOpen,
  Columns2,
  GitFork,
  History,
  Moon,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import booksData from './data/books.json';
import { CATEGORIES, CATEGORY_LIST } from './data/categories';
import type { AnnotationEntry, Book, CategoryId, SortMode } from './types/bible';
import type { BibleVersionId } from './utils/bibleVersions';
import { filterEntries, sortEntries } from './utils/bibleLayout';
import { buildDeepLinkQuery, buildShareUrl, parseDeepLink } from './utils/deepLinks';
import {
  clearRecentSearches,
  loadRecentSearches,
  recordRecentSearch,
  type RecentSearch,
} from './utils/recentSearches';
import {
  loadFavoriteIds,
  loadUserNotes,
  saveUserNote,
  toggleFavoriteId,
} from './utils/userNotes';
import { ArcDiagram } from './components/ArcDiagram';
import { BibleParallelReader } from './components/BibleParallelReader';
import { CatalogView } from './components/CatalogView';
import { CategoryIcon } from './components/CategoryIcon';
import { ComparisonDrawer } from './components/ComparisonDrawer';
import { StatsSection } from './components/StatsSection';

type ActiveTab = 'arcos' | 'catalogo' | 'biblia' | 'estatisticas';

const QUICK_SEARCHES = ['Dilúvio', 'Judas', 'Gênesis', 'Davi', 'Jesus', 'Moisés'];

// [plano B7] Semente do dia (AAAAMMDD) fixada no carregamento da página.
const DAILY_SEED = (() => {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
})();

let entriesCachePromise: Promise<AnnotationEntry[]> | null = null;

function loadEntriesOnce(): Promise<AnnotationEntry[]> {
  if (!entriesCachePromise) {
    const base = import.meta.env.BASE_URL ?? '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/entries.json`;
    entriesCachePromise = fetch(url).then((res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.json() as Promise<AnnotationEntry[]>;
    });
  }
  return entriesCachePromise;
}

export function App() {
  const books = booksData as Book[];
  const [entries, setEntries] = useState<AnnotationEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(true);
  const [entriesError, setEntriesError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    loadEntriesOnce()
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

  // [plano B1] Estado inicial lido da URL (deep link): aba, busca, filtros,
  // ordenação, entrada selecionada e filtro de favoritos.
  const [initialLink] = useState(() => {
    try {
      return parseDeepLink(window.location.search);
    } catch {
      return {
        tab: 'arcos' as const,
        query: '',
        category: 'all' as const,
        testament: 'all' as const,
        bookId: 'all',
        sortMode: 'canonical' as const,
        entryId: null as string | null,
        favoritesOnly: false,
      };
    }
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialLink.tab);
  const [category, setCategory] = useState<CategoryId | 'all'>(initialLink.category);
  const [testament, setTestament] = useState<'all' | 'AT' | 'NT'>(initialLink.testament);
  const [bookId, setBookId] = useState<string | 'all'>(() =>
    books.some((b) => b.id === initialLink.bookId) ? initialLink.bookId : 'all',
  );
  const [query, setQuery] = useState(initialLink.query);
  const [sortMode, setSortMode] = useState<SortMode>(initialLink.sortMode);
  const [randomSeed, setRandomSeed] = useState(42);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(initialLink.entryId);
  const [favoritesOnly, setFavoritesOnly] = useState(initialLink.favoritesOnly);

  // [plano B2] Favoritos + anotações do usuário, só em localStorage.
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadFavoriteIds());
  const [userNotes, setUserNotes] = useState<Record<string, string>>(() => loadUserNotes());
  // [plano B13] Histórico de buscas e filtros recentes, só em localStorage.
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(() =>
    loadRecentSearches(),
  );

  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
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

  // [plano B1] Reflete aba, busca, filtros, ordenação, entrada e favoritos na
  // URL (replaceState: não polui o histórico a cada tecla digitada).
  const deepLinkState = useMemo(
    () => ({
      tab: activeTab,
      query,
      category,
      testament,
      bookId,
      sortMode,
      entryId: selectedEntryId,
      favoritesOnly,
    }),
    [activeTab, query, category, testament, bookId, sortMode, selectedEntryId, favoritesOnly],
  );

  useEffect(() => {
    const next = `${window.location.pathname}${buildDeepLinkQuery(deepLinkState)}`;
    if (`${window.location.pathname}${window.location.search}` !== next) {
      window.history.replaceState(null, '', next);
    }
  }, [deepLinkState]);

  // [plano B1] Voltar/avançar do navegador restaura o estado do link.
  useEffect(() => {
    const onPopState = () => {
      const link = parseDeepLink(window.location.search);
      setActiveTab(link.tab);
      setCategory(link.category);
      setTestament(link.testament);
      setBookId(books.some((b) => b.id === link.bookId) ? link.bookId : 'all');
      setQuery(link.query);
      setSortMode(link.sortMode);
      setSelectedEntryId(link.entryId);
      setFavoritesOnly(link.favoritesOnly);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [books]);

  // [plano B2] Favoritos e anotações (localStorage, sem conta nem sync).
  const toggleFavorite = (entryId: string) => {
    setFavoriteIds((ids) => toggleFavoriteId(ids, entryId));
  };

  const handleSaveNote = (entryId: string, text: string) => {
    setUserNotes((notes) => saveUserNote(notes, entryId, text));
  };

  // [plano B13] Registra a busca confirmada (Enter ou ao sair do campo).
  const commitSearchToHistory = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearches((current) =>
      recordRecentSearch(current, { query: trimmed, category, testament, bookId }),
    );
  };

  // [plano B7] "Contradição do dia": determinística por data (semente AAAAMMDD
  // fixada no carregamento da página — a mesma entrada para todo mundo, hoje).
  const dailyEntry = useMemo(() => {
    if (entries.length === 0) return null;
    return entries[DAILY_SEED % entries.length];
  }, [entries]);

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

  const filteredEntries = useMemo(() => {
    const filtered = filterEntries(entries, booksById, {
      category,
      testament,
      bookId,
      query,
    });
    const sorted = sortEntries(filtered, booksById, sortMode, randomSeed);
    // [plano B2] Filtro "só favoritos" aplicado por cima dos demais filtros.
    return favoritesOnly ? sorted.filter((e) => favoriteIdSet.has(e.id)) : sorted;
  }, [entries, booksById, category, testament, bookId, query, sortMode, randomSeed, favoritesOnly, favoriteIdSet]);

  const categoryCounts = useMemo(() => {
    const base = filterEntries(entries, booksById, {
      category: 'all',
      testament,
      bookId,
      query,
    });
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
  }, [entries, booksById, testament, bookId, query]);

  const selectedIndex = useMemo(
    () => filteredEntries.findIndex((e) => e.id === selectedEntryId),
    [filteredEntries, selectedEntryId]
  );

  const selectedEntry = useMemo(() => {
    if (!selectedEntryId) return null;
    return entries.find((e) => e.id === selectedEntryId) ?? null;
  }, [entries, selectedEntryId]);

  const hasActiveFilters =
    category !== 'all' ||
    testament !== 'all' ||
    bookId !== 'all' ||
    query.trim() !== '' ||
    favoritesOnly;

  const resetFilters = () => {
    setCategory('all');
    setTestament('all');
    setBookId('all');
    setQuery('');
    setFavoritesOnly(false);
  };

  // [plano B7] "Surpreenda-me": abre uma entrada aleatória da lista filtrada.
  const openRandomEntry = () => {
    if (filteredEntries.length === 0) return;
    const pick = filteredEntries[Math.floor(Math.random() * filteredEntries.length)];
    setSelectedEntryId(pick.id);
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

      {/* Compact Collapsible Sticky Header */}
      <header
        className={`border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 backdrop-blur-md sticky top-0 z-30 transition-[padding] duration-150 ${
          isScrolled ? 'py-2' : 'py-3.5'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-2.5">
          {/* Top row: Brand + Search */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 shrink-0">
                  <GitFork className="w-4 h-4" aria-hidden="true" />
                </span>
                <h1 className="font-display-serif text-xl sm:text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                  Cânon Crítico
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] tabular-nums">
                  {entries.length.toLocaleString('pt-BR')} anotações
                </span>
              </div>
              {!isScrolled && (
                <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                  Atlas interativo de contradições bíblicas e leitura paralela (NVI e ACF)
                </p>
              )}
            </div>

            {/* Instant Search + Theme Toggle */}
            <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
              <div className="flex-1 md:w-[320px] lg:w-[370px]">
                <label htmlFor="global-search" className="sr-only">
                  Buscar por palavra-chave, livro ou tema
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    id="global-search"
                    type="text"
                    role="searchbox"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitSearchToHistory();
                    }}
                    onBlur={commitSearchToHistory}
                    placeholder="Buscar: Dilúvio, Judas, Gênesis..."
                    className="w-full pl-10 pr-16 py-1.5 sm:py-2 rounded-xl text-sm bg-[var(--bg-canvas)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-strong)] focus:border-[var(--accent-focus)] transition-colors"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Limpar busca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <kbd className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl text-xs font-medium bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-strong)] transition-colors cursor-pointer shrink-0"
              >
                {themeMode === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Escuro</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Row 2: Navigation Tabs (full width, no competing scrollbars) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)]">
            <div
              role="tablist"
              aria-label="Modos de visualização"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                id="tab-arcos"
                aria-selected={activeTab === 'arcos'}
                onClick={() => setActiveTab('arcos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                  activeTab === 'catalogo'
                    ? 'text-[var(--text-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                Catálogo Anotado
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-secondary)] tabular-nums">
                  {filteredEntries.length.toLocaleString('pt-BR')}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                id="tab-biblia"
                aria-selected={activeTab === 'biblia'}
                onClick={() => setActiveTab('biblia')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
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
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium whitespace-nowrap rounded-t-lg transition-colors cursor-pointer ${
                  activeTab === 'estatisticas'
                    ? 'text-[var(--text-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
                Estatísticas
              </button>
            </div>

            {/* Quick keyword chips (wrapped cleanly, hidden on scroll to save vertical space) */}
            {!isScrolled && (activeTab === 'arcos' || activeTab === 'catalogo') && (
              <div className="flex flex-wrap items-center gap-1.5">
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
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5"
      >
        {/* Category, Book & Sort Filter Bar */}
        {(activeTab === 'arcos' || activeTab === 'catalogo') && (
          <section
            aria-label="Filtros por categoria, livro e ordenação"
            className="flex flex-col gap-2.5 sm:gap-3"
          >
            {/* [plano B13] Buscas recentes: restaura termo + filtros com um clique. */}
            {recentSearches.length > 0 && query.trim() === '' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] mr-0.5">
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  Recentes:
                </span>
                {recentSearches.map((item) => (
                  <button
                    key={`${item.at}-${item.query}`}
                    type="button"
                    onClick={() => {
                      setQuery(item.query);
                      setCategory(item.category);
                      setTestament(item.testament);
                      setBookId(item.bookId);
                    }}
                    title="Restaurar esta busca com os filtros usados"
                    className="px-2.5 py-0.5 rounded-full text-xs whitespace-nowrap bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  >
                    {item.query}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    clearRecentSearches();
                    setRecentSearches([]);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Limpar histórico
                </button>
              </div>
            )}

            {/* Category pills: single-row scroll on compact mobile, wrap on sm+ */}
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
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
                  Todas (
                  <span className="tabular-nums">
                    {categoryCounts.all.toLocaleString('pt-BR')}
                  </span>
                  )
                </span>
              </button>

              {CATEGORY_LIST.map((cat) => {
                const isActive = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(isActive ? 'all' : cat.id)}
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
                      {cat.label} (
                      <span className="tabular-nums">
                        {categoryCounts[cat.id].toLocaleString('pt-BR')}
                      </span>
                      )
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Testament, Book select & Sort controls */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtrar por Testamento"
                  className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5"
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
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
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

                {/* [plano B2] Ver só os favoritos (com contador). */}
                <button
                  type="button"
                  onClick={() => setFavoritesOnly((v) => !v)}
                  aria-pressed={favoritesOnly}
                  title={
                    favoritesOnly
                      ? 'Mostrar todas as entradas'
                      : 'Mostrar só as entradas favoritadas'
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    favoritesOnly
                      ? 'bg-amber-500/20 text-[var(--text-accent)] border-amber-500/40'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]'
                  }`}
                >
                  <Star
                    className="w-3.5 h-3.5"
                    aria-hidden="true"
                    fill={favoritesOnly ? 'currentColor' : 'none'}
                  />
                  Favoritos (
                  <span className="tabular-nums">{favoriteIds.length}</span>)
                </button>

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

              {/* Sort selector */}
              <div className="flex items-center gap-1.5">
                {/* [plano B7] Surpreenda-me + Contradição do dia (determinística). */}
                <button
                  type="button"
                  onClick={openRandomEntry}
                  disabled={filteredEntries.length === 0}
                  title="Abrir uma entrada aleatória da lista filtrada"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  Surpreenda-me
                </button>
                <button
                  type="button"
                  onClick={() => dailyEntry && setSelectedEntryId(dailyEntry.id)}
                  disabled={!dailyEntry}
                  title="A mesma entrada para todo mundo, hoje — muda à meia-noite"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Contradição do dia
                </button>
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <label htmlFor="sort-select" className="sr-only">
                  Ordenar resultados
                </label>
                <select
                  id="sort-select"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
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
                    className="p-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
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

        {/* Loading / Error Banner for async entries.json */}
        {entriesLoading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 flex items-center gap-3 text-xs sm:text-sm text-[var(--text-secondary)]"
          >
            <span
              className="w-4 h-4 rounded-full border-2 border-[var(--text-accent)] border-t-transparent animate-spin shrink-0"
              aria-hidden="true"
            />
            <span>Carregando 8.415 anotações críticas do Cânon…</span>
          </div>
        )}

        {entriesError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-400"
          >
            {entriesError}
          </div>
        )}

        {/* Tab Panel: Explorar Arcos */}
        {activeTab === 'arcos' && (
          <div className="space-y-6">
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
                booksById={booksById}
                selectedEntryId={selectedEntryId}
                favoriteIds={favoriteIdSet}
                onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
                onResetFilters={resetFilters}
              />
            </div>
          </div>
        )}

        {/* Tab Panel: Catálogo Anotado */}
        {activeTab === 'catalogo' && (
          <CatalogView
            entries={filteredEntries}
            booksById={booksById}
            selectedEntryId={selectedEntryId}
            favoriteIds={favoriteIdSet}
            onSelectEntry={(entry) => setSelectedEntryId(entry.id)}
            onResetFilters={resetFilters}
          />
        )}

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

        {/* Tab Panel: Estatísticas */}
        {activeTab === 'estatisticas' && (
          <StatsSection
            books={books}
            entries={entries}
            onFilterByBook={handleFilterByBookFromStats}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
          <p>
            Base estruturada com os 66 livros da Bíblia e{' '}
            {entries.length.toLocaleString('pt-BR')} análises em Português do Brasil (NVI &amp; ACF).
          </p>
          <div className="flex items-center gap-4">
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
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-xl hover:border-amber-400 hover:text-amber-200 transition-colors cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Topo</span>
        </button>
      )}

      {/* Side-by-Side Comparison Drawer */}
      <ComparisonDrawer
        entry={selectedEntry}
        booksById={booksById}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredEntries.length - 1}
        isFavorite={selectedEntry ? favoriteIdSet.has(selectedEntry.id) : false}
        onToggleFavorite={() => selectedEntry && toggleFavorite(selectedEntry.id)}
        note={selectedEntry ? (userNotes[selectedEntry.id] ?? '') : ''}
        onSaveNote={(text) => selectedEntry && handleSaveNote(selectedEntry.id, text)}
        shareUrl={buildShareUrl(deepLinkState)}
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
        onSelectTag={(tag) => setQuery(tag)}
        onOpenChapter={(targetBookId, targetChapter, v1, v2, verse) => {
          setReaderTarget({
            bookId: targetBookId,
            chapter: targetChapter,
            v1,
            v2,
            verse,
          });
          setActiveTab('biblia');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}

export default App;
