import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  ExternalLink,
  Link2,
  NotebookPen,
  Star,
  Tag,
  Trash2,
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
  /** [plano B2] Favorito da entrada aberta (só localStorage). */
  isFavorite: boolean;
  onToggleFavorite: () => void;
  /** [plano B2] Anotação do usuário sobre a entrada aberta. */
  note: string;
  onSaveNote: (text: string) => void;
  /** [plano B1] URL absoluta do estado atual, para o botão "copiar link". */
  shareUrl: string;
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
  isFavorite,
  onToggleFavorite,
  note,
  onSaveNote,
  shareUrl,
}: ComparisonDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  const [primaryVersion, setPrimaryVersion] = useState<BibleVersionId>('nvi');
  const [parallelVersion, setParallelVersion] = useState<BibleVersionId | 'none'>('none');
  const [loadedBibles, setLoadedBibles] = useState<
    Partial<Record<BibleVersionId, RawBibleBook[]>>
  >({});

  // [plano B2] Rascunho da anotação; sincronizado ao trocar de entrada.
  const [noteDraft, setNoteDraft] = useState(note);
  const [noteEntryId, setNoteEntryId] = useState<string | null>(entry?.id ?? null);
  // [plano B1/B12] Feedback visual de "copiado" (link ou exportação).
  const [copied, setCopied] = useState<'link' | 'export' | null>(null);

  // Ao trocar de entrada, o rascunho volta a ser a anotação salva dela.
  if (entry?.id !== noteEntryId) {
    setNoteEntryId(entry?.id ?? null);
    setNoteDraft(note);
    setCopied(null);
  }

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

  // [plano B1/B12] Copia para a área de transferência com fallback para
  // navegadores sem Clipboard API (ex.: contexto não seguro).
  const copyText = async (text: string, kind: 'link' | 'export') => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (!ok) return;
    setCopied(kind);
    window.setTimeout(() => setCopied((c) => (c === kind ? null : c)), 2500);
  };

  // [plano B12] Texto formatado da entrada para copiar/compartilhar.
  const buildExportText = (): string => {
    if (!entry || !category) return '';
    const lines = [
      entry.title,
      `Categoria: ${category.label}`,
      `Referências: ${entry.passages.map((p) => p.ref).join(' · ')}`,
      '',
      analyticalSummary,
      '',
      ...entry.passages.map(
        (p) =>
          `${p.ref} (${BIBLE_VERSIONS[primaryVersion].code}): “${resolvePassageText(p, primaryVersion)}”`,
      ),
    ];
    if (entry.sabUrl) lines.push('', `Fonte: ${entry.sabUrl}`);
    lines.push(
      '',
      `Link: ${shareUrl}`,
      'Cânon Crítico — Atlas Interativo de Contradições e Anotações Bíblicas',
    );
    return lines.join('\n');
  };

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
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-4xl bg-[var(--bg-surface)] text-[var(--text-primary)] border-l border-[var(--border-strong)] p-0 shadow-2xl open:flex open:flex-col"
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

            <div className="flex items-center gap-1.5 shrink-0">
              {/* [plano B2] Favoritar esta entrada (só localStorage). */}
              <button
                type="button"
                onClick={onToggleFavorite}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar esta entrada'}
                title={isFavorite ? 'Remover dos favoritos' : 'Favoritar esta entrada'}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  isFavorite
                    ? 'border-amber-500/40 bg-amber-500/20 text-amber-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <Star
                  className="w-5 h-5"
                  aria-hidden="true"
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
              </button>

              {/* [plano B1] Copiar link profundo desta entrada. */}
              <button
                type="button"
                onClick={() => void copyText(shareUrl, 'link')}
                aria-label="Copiar link desta entrada"
                title="Copiar link desta entrada"
                className="inline-flex items-center gap-1.5 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                {copied === 'link' ? (
                  <>
                    <Check className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                    <span className="hidden sm:inline text-xs font-medium text-emerald-400">
                      Copiado!
                    </span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-5 h-5" aria-hidden="true" />
                    <span className="hidden sm:inline text-xs font-medium">Copiar link</span>
                  </>
                )}
              </button>

              {/* [plano B12] Exportar: copiar o texto formatado da entrada. */}
              <button
                type="button"
                onClick={() => void copyText(buildExportText(), 'export')}
                aria-label="Copiar texto formatado desta entrada"
                title="Copiar texto formatado desta entrada"
                className="inline-flex items-center gap-1.5 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                {copied === 'export' ? (
                  <>
                    <Check className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                    <span className="hidden sm:inline text-xs font-medium text-emerald-400">
                      Copiado!
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="w-5 h-5" aria-hidden="true" />
                    <span className="hidden sm:inline text-xs font-medium">Exportar</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Fechar painel de comparação"
                className="shrink-0 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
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

            {/* [plano B2] Minha anotação — só neste navegador (localStorage). */}
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] mb-1">
                <NotebookPen className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                Minha anotação
                <span className="font-normal text-[var(--text-muted)]">
                  — salva só neste navegador
                </span>
              </h2>
              <label htmlFor="user-note" className="sr-only">
                Sua anotação sobre esta entrada
              </label>
              <textarea
                id="user-note"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                rows={3}
                placeholder="Escreva sua anotação sobre esta entrada..."
                className="mt-2 w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] border border-[var(--border-subtle)] focus:border-[var(--accent-focus)] transition-colors resize-y"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSaveNote(noteDraft)}
                  disabled={noteDraft === note}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/15 text-amber-200 border border-amber-500/35 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  Salvar anotação
                </button>
                {note && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft('');
                      onSaveNote('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Excluir
                  </button>
                )}
                {noteDraft !== note && (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Alterações não salvas
                  </span>
                )}
              </div>
            </section>
          </div>

          {/* Footer Navigation */}
          <footer className="flex items-center justify-between px-5 sm:px-7 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80">
            <button
              type="button"
              onClick={onPrev}
              disabled={!hasPrev}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Anterior
            </button>

            <button
              type="button"
              onClick={onNext}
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
  );
}
