import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  BookMarked,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ImageDown,
  Link2,
  Loader2,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { getTranslationDivergenceForEntry } from '../data/translationDivergences';
import type { AnnotationEntry, Book } from '../types/bible';
import { getDivergentTokenSet, normalizeText } from '../utils/bibleLayout';
import { getAnalyticalSummary } from '../utils/contextAnalyzer';
import { classifyTension } from '../utils/tensionClassifier';
import {
  BIBLE_VERSION_LIST,
  BIBLE_VERSIONS,
  getVerseRangeText,
  loadBibleVersion,
  type BibleVersionId,
  type RawBibleBook,
} from '../utils/bibleVersions';
import { CategoryIcon } from './CategoryIcon';
import { ContextPanel } from './ContextPanel';
import { ExportCardPng } from './ExportCardPng';

interface ComparisonDrawerProps {
  entry: AnnotationEntry | null;
  allEntries: AnnotationEntry[];
  booksById: Record<string, Book>;
  currentIndex: number;
  totalCount: number;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectEntry: (entry: AnnotationEntry) => void;
  onSelectTag: (tag: string) => void;
  onOpenGlossary?: () => void;
  onOpenChapter: (
    bookId: string,
    chapter: number,
    v1: BibleVersionId,
    v2: BibleVersionId | 'none',
    verse?: string
  ) => void;
}

function sanitizeFilenameSlug(value: string): string {
  return (
    normalizeText(value)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'anotacao'
  );
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function HighlightedText({
  text,
  divergentTokens,
  accentColor,
}: {
  text: string;
  divergentTokens: Set<string>;
  accentColor: string;
}) {
  if (divergentTokens.size === 0) {
    return <>{text}</>;
  }

  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((part, idx) => {
        const clean = normalizeText(part).replace(/[^\p{L}\p{N}]/gu, '');
        if (clean && divergentTokens.has(clean)) {
          return (
            <mark
              key={idx}
              className="rounded px-1 py-0.5 font-medium text-[var(--text-primary)]"
              style={{
                backgroundColor: 'rgba(229, 169, 60, 0.22)',
                borderBottom: `1.5px solid ${accentColor}`,
              }}
            >
              {part}
            </mark>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

export function ComparisonDrawer({
  entry,
  allEntries,
  booksById,
  currentIndex,
  totalCount,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onSelectEntry,
  onSelectTag,
  onOpenGlossary,
  onOpenChapter,
}: ComparisonDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const exportCardRef = useRef<HTMLDivElement>(null);
  const contextDetailsRef = useRef<HTMLDetailsElement>(null);
  const pressedOutsideRef = useRef(false);

  const [primaryVersion, setPrimaryVersion] = useState<BibleVersionId>('nvi');
  const [parallelVersion, setParallelVersion] = useState<BibleVersionId | 'none'>('none');
  const [loadedBibles, setLoadedBibles] = useState<
    Partial<Record<BibleVersionId, RawBibleBook[]>>
  >({});
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [copiedLinkEntryId, setCopiedLinkEntryId] = useState<string | null>(null);
  const [copiedPassageState, setCopiedPassageState] = useState<{
    entryId: string;
    key: string;
  } | null>(null);

  const linkCopied = Boolean(entry && copiedLinkEntryId === entry.id);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (entry && !dialog.open) {
      dialog.showModal();
    } else if (!entry && dialog.open) {
      dialog.close();
    }
  }, [entry]);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [exportMenuOpen]);

  // Keyboard navigation: ArrowLeft, ArrowRight, Escape (dropdown-first)
  useEffect(() => {
    if (!entry) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && exportMenuOpen) {
        e.preventDefault();
        e.stopPropagation();
        setExportMenuOpen(false);
        return;
      }

      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        setExportMenuOpen(false);
        onPrev();
      } else if (e.key === 'ArrowRight' && hasNext) {
        e.preventDefault();
        setExportMenuOpen(false);
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [entry, exportMenuOpen, hasPrev, hasNext, onPrev, onNext]);

  // Lazy-load any requested Bible version among the 10 PT-BR translations
  useEffect(() => {
    if (!entry) return;
    const needed: BibleVersionId[] = [];
    if (!loadedBibles[primaryVersion]) needed.push(primaryVersion);
    if (
      parallelVersion !== 'none' &&
      parallelVersion !== primaryVersion &&
      !loadedBibles[parallelVersion]
    ) {
      needed.push(parallelVersion);
    }

    if (needed.length === 0) return;

    let cancelled = false;
    Promise.all(
      needed.map(async (v) => [v, await loadBibleVersion(v)] as const)
    )
      .then((res) => {
        if (cancelled) return;
        setLoadedBibles((prev) => {
          const next = { ...prev };
          for (const [v, data] of res) next[v] = data;
          return next;
        });
      })
      .catch(() => {
        // Fallback to embedded NVI/ACF in entry
      });

    return () => {
      cancelled = true;
    };
  }, [entry, primaryVersion, parallelVersion, loadedBibles]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  const resolvePassageText = useCallback(
    (
      p: AnnotationEntry['passages'][number],
      version: BibleVersionId
    ): string => {
      const book = booksById[p.bookId];
      const bible = loadedBibles[version];
      if (bible && book) {
        const text = getVerseRangeText(bible, book.order, p.chapter, p.verse);
        if (text) return text;
      }
      if (version === 'acf' && p.textAlt) return p.textAlt;
      return p.text;
    },
    [booksById, loadedBibles]
  );

  const divergentTokens = useMemo(() => {
    if (!entry || entry.passages.length < 2) return new Set<string>();
    const texts = entry.passages.map((p) =>
      resolvePassageText(p, primaryVersion)
    );
    return getDivergentTokenSet(texts);
  }, [entry, primaryVersion, resolvePassageText]);

  const category = entry ? CATEGORIES[entry.category] : null;
  const tensionMeta = useMemo(
    () => (entry ? classifyTension(entry) : null),
    [entry]
  );
  const translationDivergence = useMemo(
    () => (entry ? getTranslationDivergenceForEntry(entry) : null),
    [entry]
  );
  const analyticalSummary = useMemo(
    () => (entry ? getAnalyticalSummary(entry) : ''),
    [entry]
  );
  const isParallel = parallelVersion !== 'none';

  // Contextual internal cross-links: same passage under another category lens + same-chapter related analyses
  const { otherLensEntries, relatedChapterEntries } = useMemo(() => {
    if (!entry || allEntries.length === 0) {
      return { otherLensEntries: [], relatedChapterEntries: [] };
    }
    const normalizedTitle = normalizeText(entry.title.trim());
    const exactRefs = new Set(
      entry.passages.map((p) => `${p.bookId}:${p.chapter}:${p.verse}`)
    );
    const chapterKeys = new Set(
      entry.passages.map((p) => `${p.bookId}:${p.chapter}`)
    );

    const otherLens: AnnotationEntry[] = [];
    const seenOtherIds = new Set<string>();
    const chapterRelated: AnnotationEntry[] = [];

    for (const candidate of allEntries) {
      if (candidate.id === entry.id) continue;

      const sameTitle =
        normalizeText(candidate.title.trim()) === normalizedTitle;
      const sharesExactRef = candidate.passages.some((p) =>
        exactRefs.has(`${p.bookId}:${p.chapter}:${p.verse}`)
      );

      if (candidate.category !== entry.category && (sameTitle || sharesExactRef)) {
        if (otherLens.length < 4) {
          otherLens.push(candidate);
          seenOtherIds.add(candidate.id);
        }
        continue;
      }

      if (
        chapterRelated.length < 4 &&
        !seenOtherIds.has(candidate.id) &&
        candidate.passages.some((p) => chapterKeys.has(`${p.bookId}:${p.chapter}`))
      ) {
        chapterRelated.push(candidate);
      }

      if (otherLens.length >= 4 && chapterRelated.length >= 4) break;
    }

    return {
      otherLensEntries: otherLens,
      relatedChapterEntries: chapterRelated,
    };
  }, [entry, allEntries]);

  const deepLinkUrl = useMemo(() => {
    if (!entry || typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.searchParams.set('anotacao', entry.id);
    url.hash = '';
    return url.toString();
  }, [entry]);

  const handleCopyLink = async () => {
    if (!deepLinkUrl || !entry) return;
    const targetId = entry.id;
    const ok = await copyToClipboard(deepLinkUrl);
    if (ok) {
      setCopiedLinkEntryId(targetId);
      window.setTimeout(() => {
        setCopiedLinkEntryId((prev) => (prev === targetId ? null : prev));
      }, 2200);
    }
  };

  const handleCopyPassage = async (
    passageKey: string,
    refLabel: string,
    primaryText: string,
    secondaryText: string
  ) => {
    if (!entry) return;
    const targetId = entry.id;
    const primaryCode = BIBLE_VERSIONS[primaryVersion].code;
    const formatted = isParallel
      ? `${refLabel} (${primaryCode})\n“${primaryText}”\n\n${refLabel} (${BIBLE_VERSIONS[parallelVersion].code})\n“${secondaryText}”`
      : `${refLabel} (${primaryCode})\n“${primaryText}”`;
    const ok = await copyToClipboard(formatted);
    if (ok) {
      setCopiedPassageState({ entryId: targetId, key: passageKey });
      window.setTimeout(() => {
        setCopiedPassageState((prev) =>
          prev && prev.entryId === targetId && prev.key === passageKey
            ? null
            : prev
        );
      }, 2200);
    }
  };

  const handleExportPng = async () => {
    if (!entry || !exportCardRef.current || isExportingPng) return;
    setExportMenuOpen(false);
    setIsExportingPng(true);
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      const dataUrl = await toPng(exportCardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement('a');
      link.download = `canon-critico-${sanitizeFilenameSlug(entry.id || entry.title)}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      // Ignore export errors gracefully
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportPdf = () => {
    setExportMenuOpen(false);
    if (contextDetailsRef.current) {
      contextDetailsRef.current.open = true;
    }
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <>
      <dialog
        ref={dialogRef}
        closedby="any"
        aria-labelledby="drawer-title"
        onCancel={(e) => {
          if (exportMenuOpen) {
            e.preventDefault();
            setExportMenuOpen(false);
          }
        }}
        onClose={() => {
          setExportMenuOpen(false);
          onClose();
        }}
        onPointerDown={(e) => {
          pressedOutsideRef.current = isOutside(e);
        }}
        onPointerUp={(e) => {
          if (pressedOutsideRef.current && isOutside(e)) {
            dialogRef.current?.close();
          }
          pressedOutsideRef.current = false;
        }}
        className="annotation-modal m-auto h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-3rem)] max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] w-[calc(100%-1.25rem)] sm:w-[calc(100%-2.5rem)] max-w-4xl rounded-2xl border border-[var(--border-strong)] overflow-hidden bg-[var(--bg-surface)] text-[var(--text-primary)] p-0 shadow-2xl open:flex open:flex-col"
      >
        {entry && category && (
          <>
            {/* Sticky Header */}
            <header className="flex flex-col gap-2.5 px-4 sm:px-7 py-3.5 sm:py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 print:bg-transparent print:px-0 print:pt-0 print:pb-4">
              {/* Top Row: Category badge + Actions */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0"
                    style={{
                      color: category.color,
                      backgroundColor: category.bgSubtle,
                      borderColor: category.borderSubtle,
                    }}
                  >
                    <CategoryIcon category={entry.category} className="w-3.5 h-3.5" />
                    {category.label}
                  </span>
                  {tensionMeta && (
                    <span
                      title={tensionMeta.description}
                      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0"
                      style={{
                        color: tensionMeta.color,
                        backgroundColor: tensionMeta.bgSubtle,
                        borderColor: tensionMeta.borderSubtle,
                      }}
                    >
                      {tensionMeta.shortLabel}
                    </span>
                  )}
                  <span className="hidden sm:inline text-xs text-[var(--text-muted)] tabular-nums">
                    {entry.passages.length}{' '}
                    {entry.passages.length === 1 ? 'passagem' : 'passagens comparadas'}
                  </span>
                </div>

                {/* Header Action Group */}
                <div className="shrink-0 flex items-center gap-1.5 print:hidden">
                  {/* Export Dropdown */}
                  <div ref={exportMenuRef} className="relative">
                    <button
                      type="button"
                      disabled={isExportingPng}
                      onClick={() => setExportMenuOpen((v) => !v)}
                      aria-haspopup="menu"
                      aria-expanded={exportMenuOpen}
                      className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {isExportingPng ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Gerando PNG...</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Exportar</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              exportMenuOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </>
                      )}
                    </button>

                    {exportMenuOpen && (
                      <div
                        role="menu"
                        aria-label="Opções de exportação"
                        className="absolute right-0 mt-1.5 w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-xl p-1.5 z-30"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleExportPng}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer text-left"
                        >
                          <ImageDown className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                          <span>Salvar Card (PNG)</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleExportPdf}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer text-left"
                        >
                          <FileText className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                          <span>Salvar Estudo Completo (PDF)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Copy Deep Link */}
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    aria-label="Copiar link desta anotação"
                    title="Copiar link direto para esta anotação"
                    className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      linkCopied
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {linkCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Link copiado!</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Copiar link</span>
                      </>
                    )}
                  </button>

                  {/* Close Button */}
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    aria-label="Fechar painel de comparação"
                    className="shrink-0 p-1.5 sm:p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Full-width Editorial Title */}
              <h1
                id="drawer-title"
                className="font-display-serif text-lg sm:text-2xl font-medium text-[var(--text-primary)] leading-snug"
              >
                {entry.title}
              </h1>
            </header>

            {/* Scrollable Body */}
            <div className="annotation-modal-body flex-1 overflow-y-auto px-4 sm:px-7 py-5 sm:py-6 space-y-5 sm:space-y-6 print:overflow-visible print:px-0 print:py-4">
              {analyticalSummary && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-4 sm:p-5 break-inside-avoid">
                  <h2 className="text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Síntese da anotação
                  </h2>
                  <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                    {analyticalSummary}
                  </p>
                </div>
              )}

              {/* Responsive Version + Parallel Selector */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                    <h2 className="text-xs font-semibold text-[var(--text-secondary)]">
                      Leitura bíblica {entry.passages.length >= 2 ? 'lado a lado' : 'anotada'}
                    </h2>
                  </div>
                  <span className="hidden print:inline text-xs font-medium text-[var(--text-muted)]">
                    Tradução: {BIBLE_VERSIONS[primaryVersion].code}
                    {isParallel ? ` / ${BIBLE_VERSIONS[parallelVersion].code}` : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <label htmlFor="drawer-v1" className="sr-only">
                    Versão principal
                  </label>
                  <select
                    id="drawer-v1"
                    value={primaryVersion}
                    onChange={(e) =>
                      setPrimaryVersion(e.target.value as BibleVersionId)
                    }
                    className="max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-strong)] cursor-pointer"
                  >
                    {BIBLE_VERSION_LIST.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.code} — {v.name}
                      </option>
                    ))}
                  </select>

                  <div className="inline-flex items-center gap-1.5">
                    <Columns2 className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                    <label htmlFor="drawer-v2" className="sr-only">
                      Versão paralela
                    </label>
                    <select
                      id="drawer-v2"
                      value={parallelVersion}
                      onChange={(e) =>
                        setParallelVersion(
                          e.target.value as BibleVersionId | 'none'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent-sky)] border border-[var(--border-strong)] cursor-pointer"
                    >
                      <option value="none">Sem paralelo</option>
                      {BIBLE_VERSION_LIST.map((v) => (
                        <option key={v.id} value={v.id}>
                          Paralelo: {v.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {entry.passages.length >= 2 && divergentTokens.size > 0 && (
                <p className="text-[11px] text-[var(--text-muted)] -mt-3">
                  Termos e números divergentes entre as passagens estão destacados.
                </p>
              )}

              {/* Manuscript / Translation Divergence Callout (ACF x NVI) */}
              {translationDivergence && (
                <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 break-inside-avoid">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-accent-sky)]">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Divergência entre traduções: {translationDivergence.title}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {translationDivergence.note}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPrimaryVersion(translationDivergence.recommendedVersions[1]);
                      setParallelVersion(translationDivergence.recommendedVersions[0]);
                    }}
                    className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent-sky)] border border-sky-500/40 hover:brightness-110 transition-[filter] cursor-pointer print:hidden"
                  >
                    <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Comparar{' '}
                    {BIBLE_VERSIONS[translationDivergence.recommendedVersions[0]].code} ×{' '}
                    {BIBLE_VERSIONS[translationDivergence.recommendedVersions[1]].code}
                  </button>
                </div>
              )}

              {/* Side-by-side Passages */}
              <div
                className={`grid gap-4 ${
                  entry.passages.length >= 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {entry.passages.map((passage, idx) => {
                  const book = booksById[passage.bookId];
                  const primaryText = resolvePassageText(passage, primaryVersion);
                  const secondaryText = isParallel
                    ? resolvePassageText(passage, parallelVersion)
                    : '';
                  const passageKey = `${passage.ref}-${idx}`;
                  const isPassageCopied =
                    copiedPassageState?.entryId === entry.id &&
                    copiedPassageState?.key === passageKey;

                  return (
                    <article
                      key={passageKey}
                      className="flex flex-col justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/65 p-4 sm:p-5 break-inside-avoid"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-md"
                            style={{
                              color: category.color,
                              backgroundColor: category.bgSubtle,
                            }}
                          >
                            {passage.label}
                          </span>
                          {book && (
                            <span className="text-[11px] text-[var(--text-muted)]">
                              {book.testament} ({book.group})
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                          <p className="text-sm font-bold text-[var(--text-primary)]">
                            {passage.ref}
                            <span className="hidden print:inline font-normal text-[var(--text-muted)]">
                              {' '}
                              — {BIBLE_VERSIONS[primaryVersion].code}
                              {isParallel ? ` / ${BIBLE_VERSIONS[parallelVersion].code}` : ''}
                            </span>
                          </p>
                          <div className="flex items-center gap-3 print:hidden">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyPassage(
                                  passageKey,
                                  passage.ref,
                                  primaryText,
                                  secondaryText
                                )
                              }
                              className={`inline-flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                                isPassageCopied
                                  ? 'text-emerald-600 dark:text-emerald-300'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {isPassageCopied ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  Copiado
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  Copiar texto
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onOpenChapter(
                                  passage.bookId,
                                  passage.chapter,
                                  primaryVersion,
                                  parallelVersion,
                                  passage.verse
                                );
                                dialogRef.current?.close();
                              }}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-accent)] hover:underline underline-offset-4 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              Abrir capítulo {passage.chapter}
                            </button>
                          </div>
                        </div>

                        {isParallel ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <span className="inline-block text-[10px] font-semibold text-[var(--text-accent)] mb-1">
                                {BIBLE_VERSIONS[primaryVersion].code}
                              </span>
                              <blockquote
                                className="font-serif-verse text-[15.5px] leading-relaxed text-[var(--text-primary)]/95 border-l-2 pl-3"
                                style={{ borderColor: category.color }}
                              >
                                “
                                <HighlightedText
                                  text={primaryText}
                                  divergentTokens={divergentTokens}
                                  accentColor={category.color}
                                />
                                ”
                              </blockquote>
                            </div>
                            <div>
                              <span className="inline-block text-[10px] font-semibold text-[var(--text-accent-sky)] mb-1">
                                {BIBLE_VERSIONS[parallelVersion].code}
                              </span>
                              <blockquote className="font-serif-verse text-[15.5px] leading-relaxed text-[var(--text-secondary)] border-l-2 border-slate-500/50 pl-3">
                                “
                                <HighlightedText
                                  text={secondaryText}
                                  divergentTokens={divergentTokens}
                                  accentColor="var(--accent-ciencia)"
                                />
                                ”
                              </blockquote>
                            </div>
                          </div>
                        ) : (
                          <blockquote
                            className="font-serif-verse text-[16.5px] sm:text-[17.5px] leading-relaxed text-[var(--text-primary)]/95 border-l-2 pl-3.5"
                            style={{ borderColor: category.color }}
                          >
                            “
                            <HighlightedText
                              text={primaryText}
                              divergentTokens={divergentTokens}
                              accentColor={category.color}
                            />
                            ”
                          </blockquote>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Historical Context & Apologetic Counterpoint (open by default, collapsible) */}
              <details
                ref={contextDetailsRef}
                open
                className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 print:border-0 print:bg-transparent"
              >
                <summary className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-sm font-semibold text-[var(--text-primary)] cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden print:hidden">
                  <span>Contexto histórico e leituras apologéticas desta entrada</span>
                  <ChevronDown
                    className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                    aria-hidden="true"
                  />
                </summary>
                <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[var(--border-subtle)] print:border-0 print:p-0">
                  <ContextPanel
                    entry={entry}
                    books={Object.values(booksById)}
                    onOpenPassage={(targetBookId, targetChapter, targetVerse) => {
                      onOpenChapter(
                        targetBookId,
                        targetChapter,
                        primaryVersion,
                        parallelVersion,
                        targetVerse
                      );
                      dialogRef.current?.close();
                    }}
                  />
                </div>
              </details>

              {/* Contextual Cross-Links: Other Category Lenses & Related Chapter Analyses */}
              {(otherLensEntries.length > 0 || relatedChapterEntries.length > 0) && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 p-4 space-y-3.5 print:hidden">
                  {otherLensEntries.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Ver este trecho sob outra lente
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {otherLensEntries.map((rel) => {
                          const relCat = CATEGORIES[rel.category];
                          return (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => {
                                setExportMenuOpen(false);
                                onSelectEntry(rel);
                              }}
                              style={{
                                color: relCat.color,
                                backgroundColor: relCat.bgSubtle,
                                borderColor: relCat.borderSubtle,
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border hover:brightness-110 transition-[filter] cursor-pointer text-left"
                            >
                              <CategoryIcon category={rel.category} className="w-3.5 h-3.5 shrink-0" />
                              <span>{relCat.shortLabel}:</span>
                              <span className="text-[var(--text-primary)] line-clamp-1">
                                {rel.title}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {relatedChapterEntries.length > 0 && (
                    <div
                      className={`space-y-2 ${
                        otherLensEntries.length > 0
                          ? 'pt-3 border-t border-[var(--border-subtle)]'
                          : ''
                      }`}
                    >
                      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Análises relacionadas neste capítulo
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {relatedChapterEntries.map((rel) => {
                          const relCat = CATEGORIES[rel.category];
                          return (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => {
                                setExportMenuOpen(false);
                                onSelectEntry(rel);
                              }}
                              className="flex items-start gap-2 p-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] transition-colors cursor-pointer text-left"
                            >
                              <span
                                className="mt-0.5 shrink-0"
                                style={{ color: relCat.color }}
                              >
                                <CategoryIcon category={rel.category} className="w-3.5 h-3.5" />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-xs font-medium text-[var(--text-primary)] line-clamp-1">
                                  {rel.title}
                                </span>
                                <span className="block text-[11px] text-[var(--text-muted)] truncate">
                                  {rel.passages.map((p) => p.ref).join(' · ')}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tags & SAB Link */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)] print:hidden">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[var(--text-muted)] mr-1" aria-hidden="true" />
                  {entry.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        onSelectTag(tag);
                        dialogRef.current?.close();
                      }}
                      className="px-2.5 py-1 rounded-md text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                    >
                      #{tag}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {onOpenGlossary && (
                    <button
                      type="button"
                      onClick={() => {
                        dialogRef.current?.close();
                        onOpenGlossary();
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-4 cursor-pointer"
                    >
                      <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                      Glossário exegético
                    </button>
                  )}

                  {entry.sabUrl && (
                    <a
                      href={entry.sabUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-accent)] hover:opacity-80 underline underline-offset-4"
                    >
                      Ver referência original no SAB
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>

              {/* Print-Only Editorial Footer */}
              <div className="hidden print:flex items-center justify-between gap-4 pt-4 mt-4 border-t border-[var(--border-strong)] text-[11px] text-[var(--text-muted)]">
                <span>Cânon Crítico • canon-critico.washingtonwdc.workers.dev</span>
                {deepLinkUrl && <span className="truncate">{deepLinkUrl}</span>}
              </div>
            </div>

            {/* Footer Navigation */}
            <footer className="flex items-center justify-between gap-2 px-4 sm:px-7 py-3 sm:py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 print:hidden">
              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onPrev();
                }}
                disabled={!hasPrev}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Anterior
              </button>

              {currentIndex >= 0 && totalCount > 0 ? (
                <span
                  className="text-xs font-medium text-[var(--text-muted)] tabular-nums"
                  aria-live="polite"
                >
                  {(currentIndex + 1).toLocaleString('pt-BR')} de{' '}
                  {totalCount.toLocaleString('pt-BR')}
                </span>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => {
                  setExportMenuOpen(false);
                  onNext();
                }}
                disabled={!hasNext}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                Próxima
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </footer>
          </>
        )}
      </dialog>

      {/* Dedicated Off-Screen 800px Editorial Card for PNG Export */}
      {entry && (
        <ExportCardPng
          ref={exportCardRef}
          entry={entry}
          analyticalSummary={analyticalSummary}
          booksById={booksById}
          primaryVersion={primaryVersion}
          parallelVersion={parallelVersion}
          resolvePassageText={resolvePassageText}
        />
      )}
    </>
  );
}
