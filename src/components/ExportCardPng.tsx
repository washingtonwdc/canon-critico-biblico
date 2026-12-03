import { forwardRef } from 'react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import { BIBLE_VERSIONS, type BibleVersionId } from '../utils/bibleVersions';
import { CategoryIcon } from './CategoryIcon';

interface ExportCardPngProps {
  entry: AnnotationEntry;
  analyticalSummary: string;
  booksById: Record<string, Book>;
  primaryVersion: BibleVersionId;
  parallelVersion: BibleVersionId | 'none';
  resolvePassageText: (
    passage: AnnotationEntry['passages'][number],
    version: BibleVersionId
  ) => string;
}

export const ExportCardPng = forwardRef<HTMLDivElement, ExportCardPngProps>(
  function ExportCardPng(
    {
      entry,
      analyticalSummary,
      booksById,
      primaryVersion,
      parallelVersion,
      resolvePassageText,
    },
    ref
  ) {
    const category = CATEGORIES[entry.category];
    const isParallel = parallelVersion !== 'none';
    const primaryCode = BIBLE_VERSIONS[primaryVersion].code;
    const parallelCode = isParallel ? BIBLE_VERSIONS[parallelVersion].code : null;

    return (
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          width: '800px',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      >
        <div
          ref={ref}
          className="w-[800px] p-10 flex flex-col gap-6 bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)]"
          style={{
            fontFamily: 'var(--font-sans)',
            borderRadius: '20px',
          }}
        >
          {/* Header: Category badge + Title */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border"
                style={{
                  color: category.color,
                  backgroundColor: category.bgSubtle,
                  borderColor: category.borderSubtle,
                }}
              >
                <CategoryIcon category={entry.category} className="w-3.5 h-3.5" />
                {category.label}
              </span>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {entry.passages.length}{' '}
                {entry.passages.length === 1 ? 'passagem anotada' : 'passagens comparadas'}
              </span>
            </div>

            <h1 className="font-display-serif text-[28px] font-medium leading-snug text-[var(--text-primary)]">
              {entry.title}
            </h1>
          </div>

          {/* Analytical Summary */}
          {analyticalSummary && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-1.5">
                Síntese da anotação
              </div>
              <p className="text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {analyticalSummary}
              </p>
            </div>
          )}

          {/* Passage Cards */}
          <div
            className={`grid gap-4 ${
              entry.passages.length >= 2 && !isParallel
                ? 'grid-cols-2'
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
                <div
                  key={`${passage.ref}-${idx}`}
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-5 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between gap-2">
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

                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {passage.ref} — {primaryCode}
                    {parallelCode ? ` / ${parallelCode}` : ''}
                  </div>

                  {isParallel ? (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-[10px] font-semibold text-[var(--text-accent)] mb-1">
                          {primaryCode}
                        </div>
                        <blockquote
                          className="font-serif-verse text-[15.5px] leading-relaxed text-[var(--text-primary)] border-l-2 pl-3"
                          style={{ borderColor: category.color }}
                        >
                          “{primaryText}”
                        </blockquote>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold text-[var(--text-accent-sky)] mb-1">
                          {parallelCode}
                        </div>
                        <blockquote className="font-serif-verse text-[15.5px] leading-relaxed text-[var(--text-secondary)] border-l-2 border-slate-500/50 pl-3">
                          “{secondaryText}”
                        </blockquote>
                      </div>
                    </div>
                  ) : (
                    <blockquote
                      className="font-serif-verse text-[17px] leading-relaxed text-[var(--text-primary)] border-l-2 pl-3.5"
                      style={{ borderColor: category.color }}
                    >
                      “{primaryText}”
                    </blockquote>
                  )}
                </div>
              );
            })}
          </div>

          {/* Subtle Editorial Footer */}
          <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-display-serif text-sm font-medium text-[var(--text-secondary)]">
              Cânon Crítico • canon-critico.washingtonwdc.workers.dev
            </span>
            <span className="tabular-nums">Tradução: {primaryCode}</span>
          </div>
        </div>
      </div>
    );
  }
);
