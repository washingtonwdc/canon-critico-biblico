import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  Tag,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import { getDivergentTokenSet, normalizeText } from '../utils/bibleLayout';
import { getAnalyticalSummary, getContextualAnalysis } from '../utils/contextAnalyzer';
import {
  BIBLE_VERSION_LIST,
  BIBLE_VERSIONS,
  getVerseRangeText,
  loadBibleVersion,
  type BibleVersionId,
  type RawBibleBook,
} from '../utils/bibleVersions';
import { CategoryIcon } from './CategoryIcon';

interface ComparisonDrawerProps {
  entry: AnnotationEntry | null;
  booksById: Record<string, Book>;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectTag: (tag: string) => void;
  onOpenChapter: (
    bookId: string,
    chapter: number,
    v1: BibleVersionId,
    v2: BibleVersionId | 'none',
    verse?: string
  ) => void;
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
  booksById,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onSelectTag,
  onOpenChapter,
}: ComparisonDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  const [primaryVersion, setPrimaryVersion] = useState<BibleVersionId>('nvi');
  const [parallelVersion, setParallelVersion] = useState<BibleVersionId | 'none'>('none');
  const [loadedBibles, setLoadedBibles] = useState<
    Partial<Record<BibleVersionId, RawBibleBook[]>>
  >({});
  // Versões cuja carga falhou (o texto embutido NVI/ACF assume o lugar).
  const [failedVersions, setFailedVersions] = useState<BibleVersionId[]>([]);

  // U7: ←/→ navega entre as entradas com a gaveta aberta (fora de campos).
  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, hasPrev, hasNext, onPrev, onNext]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (entry && !dialog.open) {
      dialog.showModal();
    } else if (!entry && dialog.open) {
      dialog.close();
    }
  }, [entry]);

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
        if (cancelled) return;
        setFailedVersions((prev) =>
          Array.from(new Set([...prev, ...needed]))
        );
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

  const resolvePassageText = (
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
  };

  const divergentTokens = useMemo(() => {
    if (!entry || entry.passages.length < 2) return new Set<string>();
    const texts = entry.passages.map((p) =>
      resolvePassageText(p, primaryVersion)
    );
    return getDivergentTokenSet(texts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, primaryVersion, loadedBibles]);

  const category = entry ? CATEGORIES[entry.category] : null;
  const contextInfo = useMemo(
    () => (entry ? getContextualAnalysis(entry, booksById) : null),
    [entry, booksById]
  );
  const analyticalSummary = useMemo(
    () => (entry ? getAnalyticalSummary(entry, booksById) : ''),
    [entry, booksById]
  );
  const isParallel = parallelVersion !== 'none';

  // U9: alguma tradução pedida ainda baixando (e sem falha registrada).
  const loadingVersions =
    entry !== null &&
    [primaryVersion, ...(isParallel ? [parallelVersion] : [])]
      .filter((v, i, arr) => arr.indexOf(v) === i)
      .some((v) => !loadedBibles[v] && !failedVersions.includes(v));

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="drawer-title"
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-4xl max-sm:max-w-none bg-[var(--bg-surface)] text-[var(--text-primary)] border-l max-sm:border-l-0 border-[var(--border-strong)] p-0 shadow-2xl open:flex open:flex-col"
    >
      {entry && category && contextInfo && (
        <>
          {/* Sticky Header */}
          <header className="flex items-start justify-between gap-4 px-5 sm:px-7 py-5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border"
                  style={{
                    color: category.color,
                    backgroundColor: category.bgSubtle,
                    borderColor: category.borderSubtle,
                  }}
                >
                  <CategoryIcon category={entry.category} className="w-3.5 h-3.5" />
                  {category.label}
                </span>
                <span className="text-xs text-[var(--text-muted)] tabular-nums">
                  {entry.passages.length}{' '}
                  {entry.passages.length === 1 ? 'passagem' : 'passagens comparadas'}
                </span>
              </div>

              <h1
                id="drawer-title"
                className="font-display-serif text-xl sm:text-2xl font-medium text-[var(--text-primary)] leading-snug"
              >
                {entry.title}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fechar painel de comparação"
              className="shrink-0 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-6 space-y-6">
            {/* Analytical Summary */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-4 sm:p-5">
              <h2 className="text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                Resumo analítico
              </h2>
              <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                {analyticalSummary}
              </p>
            </div>

            {/* Bible.com-inspired Version + Parallel Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                <h2 className="text-xs font-semibold text-[var(--text-secondary)]">
                  Leitura bíblica {entry.passages.length >= 2 ? 'lado a lado' : 'anotada'}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <label htmlFor="drawer-v1" className="sr-only">
                  Versão principal
                </label>
                <select
                  id="drawer-v1"
                  value={primaryVersion}
                  onChange={(e) =>
                    setPrimaryVersion(e.target.value as BibleVersionId)
                  }
                  className="w-full sm:w-auto max-w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-strong)] cursor-pointer"
                >
                  {BIBLE_VERSION_LIST.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code} — {v.name}
                    </option>
                  ))}
                </select>

                <div className="inline-flex items-center gap-1.5">
                  <Columns2 className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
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

            {loadingVersions && (
              <p
                role="status"
                className="text-[11px] text-[var(--text-muted)] -mt-1"
              >
                Carregando tradução… exibindo o texto embutido (NVI/ACF)
                enquanto isso.
              </p>
            )}

            {entry.passages.length >= 2 && divergentTokens.size > 0 && (
              <p className="text-[11px] text-[var(--text-muted)] -mt-3">
                Termos e números divergentes entre as passagens estão destacados.
              </p>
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

                return (
                  <article
                    key={`${passage.ref}-${idx}`}
                    className="flex flex-col justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/65 p-4 sm:p-5"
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

                      <div className="flex items-center justify-between gap-2 mb-3">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {passage.ref}
                        </p>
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
            <details open className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60">
              <summary className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-sm font-semibold text-[var(--text-primary)] cursor-pointer select-none list-none">
                <span className="flex flex-wrap items-center gap-2">
                  <span>Contexto histórico e visão apologética</span>
                  <span className="text-[11px] font-normal px-2 py-0.5 rounded-md bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    {contextInfo.topicLabel}
                  </span>
                </span>
                <ChevronDown
                  className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 sm:px-5 pb-4 pt-3 space-y-4 border-t border-[var(--border-subtle)]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--text-accent-sky)] mb-1">
                      Análise histórico-crítica
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                      {contextInfo.historical}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--text-accent)] mb-1">
                      Contraponto apologético / teológico
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[var(--text-secondary)] leading-relaxed">
                      {contextInfo.apologetic}
                    </p>
                  </div>
                </div>

                {contextInfo.manuscriptNote && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-3.5 py-2.5">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-accent)] mb-1">
                      Crítica Textual & Manuscritos
                    </h4>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {contextInfo.manuscriptNote}
                    </p>
                  </div>
                )}

                {contextInfo.originalTerms.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Termos no Original (Hebraico / Grego)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {contextInfo.originalTerms.map((ot) => (
                        <div
                          key={ot.transliteration}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/60 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                            <span>{ot.transliteration}</span>
                            <span className="text-[var(--text-muted)] font-normal">({ot.term})</span>
                            <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                              {ot.language}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[var(--text-secondary)] leading-snug">
                            {ot.meaning}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {contextInfo.parallels.length > 0 && (
                  <div className="space-y-1.5">
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Sinopses e Paralelos Cruzados
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {contextInfo.parallels.map((pl) => (
                        <button
                          key={`${pl.bookId}-${pl.chapter}`}
                          type="button"
                          onClick={() => {
                            onOpenChapter(
                              pl.bookId,
                              pl.chapter,
                              primaryVersion,
                              parallelVersion,
                              pl.verse
                            );
                            dialogRef.current?.close();
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                          {pl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </details>

            {/* Tags & SAB Link */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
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

          {/* Footer Navigation */}
          <footer className="flex items-center justify-between gap-2 px-5 sm:px-7 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-11 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Anterior
            </button>

            <span className="hidden md:inline text-[11px] text-[var(--text-muted)]">
              ← → para navegar entre as entradas
            </span>

            <button
              type="button"
              onClick={onNext}
              disabled={!hasNext}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 min-h-11 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Próxima
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </footer>
        </>
      )}
    </dialog>
  );
}
