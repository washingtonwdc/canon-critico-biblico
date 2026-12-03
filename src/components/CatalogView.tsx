import { useState } from 'react';
import { ArrowLeftRight, BookOpen, ChevronDown, ChevronRight } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry } from '../types/bible';
import { getAnalyticalSummary } from '../utils/contextAnalyzer';
import { CategoryIcon } from './CategoryIcon';

interface CatalogViewProps {
  entries: AnnotationEntry[];
  selectedEntryId: string | null;
  onSelectEntry: (entry: AnnotationEntry) => void;
  onResetFilters: () => void;
}

const PAGE_SIZE = 48;

export function CatalogView({
  entries,
  selectedEntryId,
  onSelectEntry,
  onResetFilters,
}: CatalogViewProps) {
  const [pagination, setPagination] = useState<{
    source: AnnotationEntry[];
    count: number;
  }>({ source: entries, count: PAGE_SIZE });

  const visibleCount = pagination.source === entries ? pagination.count : PAGE_SIZE;

  if (entries.length === 0) {
    return (
      <div className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 py-12 px-6 text-center">
        <BookOpen className="w-8 h-8 mx-auto text-[var(--text-muted)] mb-3" aria-hidden="true" />
        <p className="font-display-serif text-lg font-medium text-[var(--text-primary)]">
          Nenhuma passagem corresponde aos filtros atuais
        </p>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Busque por outro termo (como “Dilúvio”, “Judas” ou “Gênesis”) ou redefina os filtros.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 px-4 py-2 rounded-lg text-sm font-medium bg-amber-500/15 text-[var(--text-accent)] border border-amber-500/35 hover:bg-amber-500/25 transition-colors cursor-pointer"
        >
          Redefinir filtros
        </button>
      </div>
    );
  }

  const visibleEntries = entries.slice(0, visibleCount);
  const remaining = entries.length - visibleEntries.length;
  const nextBatch = Math.min(PAGE_SIZE, remaining);

  return (
    <div className="space-y-6">
      {/* Editorial Critical Concordance Index */}
      <div className="grid grid-cols-1 lg:grid-cols-2 border-t border-[var(--border-subtle)]">
        {visibleEntries.map((entry, idx) => {
          const cat = CATEGORIES[entry.category];
          const summary = getAnalyticalSummary(entry);
          const isSelected = selectedEntryId === entry.id;
          const isRightCol = idx % 2 === 1;

          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectEntry(entry)}
              className={`group text-left flex flex-col justify-between p-5 sm:p-6 border-b border-[var(--border-subtle)] transition-colors cursor-pointer ${
                isRightCol ? 'lg:border-l lg:border-l-[var(--border-subtle)]' : ''
              } ${
                isSelected
                  ? 'bg-[var(--bg-elevated)]'
                  : 'bg-transparent hover:bg-[var(--bg-surface)]'
              }`}
            >
              <div className="border-l-2 pl-4" style={{ borderColor: cat.color }}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-medium"
                    style={{ color: cat.color }}
                  >
                    <CategoryIcon category={entry.category} className="w-3.5 h-3.5" />
                    {cat.label}
                  </span>

                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {entry.passages.length}{' '}
                    {entry.passages.length === 1 ? 'texto' : 'textos'}
                  </span>
                </div>

                <h3 className="font-display-serif text-[17px] sm:text-[18px] font-medium text-[var(--text-primary)] leading-snug group-hover:text-[var(--text-accent)] transition-colors">
                  {entry.title}
                </h3>

                {summary && (
                  <p className="mt-2 text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2 max-w-[68ch]">
                    {summary}
                  </p>
                )}

                {entry.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {entry.tags.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                      >
                        #{tag}
                      </span>
                    ))}
                    {entry.tags.length > 4 && (
                      <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        +{entry.tags.length - 4}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 pl-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {entry.passages.slice(0, 2).map((p, pIdx) => (
                    <span key={`${p.ref}-${pIdx}`} className="inline-flex items-center gap-1.5">
                      {pIdx > 0 && (
                        <ArrowLeftRight
                          className="w-3 h-3 text-[var(--text-muted)] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]">
                        {p.ref}
                      </span>
                    </span>
                  ))}
                  {entry.passages.length > 2 && (
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      +{entry.passages.length - 2}
                    </span>
                  )}
                </div>

                <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-medium text-[var(--text-muted)] group-hover:text-[var(--text-accent)] transition-colors">
                  <span>{entry.passages.length >= 2 ? 'Comparar' : 'Ler'}</span>
                  <ChevronRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {remaining > 0 && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <p className="text-xs text-[var(--text-muted)] tabular-nums">
            Exibindo {visibleEntries.length.toLocaleString('pt-BR')} de{' '}
            {entries.length.toLocaleString('pt-BR')} registros
          </p>
          <button
            type="button"
            onClick={() =>
              setPagination({ source: entries, count: visibleCount + PAGE_SIZE })
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
            Carregar mais {nextBatch} ({remaining.toLocaleString('pt-BR')} restantes)
          </button>
        </div>
      )}
    </div>
  );
}
