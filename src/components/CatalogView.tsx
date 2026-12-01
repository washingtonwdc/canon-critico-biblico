import { useEffect, useState } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { ArrowLeftRight, BookOpen, ChevronRight } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import { getAnalyticalSummary } from '../utils/contextAnalyzer';
import { CategoryIcon } from './CategoryIcon';

interface CatalogViewProps {
  entries: AnnotationEntry[];
  booksById: Record<string, Book>;
  selectedEntryId: string | null;
  onSelectEntry: (entry: AnnotationEntry) => void;
  onResetFilters: () => void;
}

/** Altura estimada de uma linha do catálogo (1 cartão no mobile, 2 no desktop). */
const ESTIMATED_ROW_HEIGHT = 260;

function useTwoColumnLayout(): boolean {
  const [twoColumns, setTwoColumns] = useState<boolean>(() =>
    typeof window === 'undefined'
      ? false
      : window.matchMedia('(min-width: 1024px)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setTwoColumns(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return twoColumns;
}

function CatalogCard({
  entry,
  booksById,
  isSelected,
  isRightCol,
  onSelectEntry,
}: {
  entry: AnnotationEntry;
  booksById: Record<string, Book>;
  isSelected: boolean;
  isRightCol: boolean;
  onSelectEntry: (entry: AnnotationEntry) => void;
}) {
  const cat = CATEGORIES[entry.category];
  const firstPassage = entry.passages[0];

  return (
    <button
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

        <p className="mt-2 text-[13px] text-[var(--text-secondary)] leading-relaxed line-clamp-2 max-w-[68ch]">
          {getAnalyticalSummary(entry, booksById)}
        </p>

        {firstPassage && (
          <p className="mt-2 text-[13px] font-serif-verse italic text-[var(--text-primary)]/75 leading-relaxed line-clamp-2 max-w-[68ch]">
            “{firstPassage.text}”
            <span className="not-italic font-sans text-[11px] text-[var(--text-muted)]">
              {' '}
              — {firstPassage.ref}
            </span>
          </p>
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
}

export function CatalogView({
  entries,
  booksById,
  selectedEntryId,
  onSelectEntry,
  onResetFilters,
}: CatalogViewProps) {
  const twoColumns = useTwoColumnLayout();
  const columns = twoColumns ? 2 : 1;
  const rowCount = Math.ceil(entries.length / columns);

  // Rolagem virtualizada na janela: com 8.415 entradas, só as linhas
  // visíveis (mais uma margem) vivem no DOM — sem "carregar mais" e sem
  // lista infinita. As alturas são medidas de verdade (ResizeObserver
  // interno), porque os cartões têm altura variável.
  const virtualizer = useWindowVirtualizer({
    count: rowCount,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    overscan: 6,
  });

  // A grade muda de 1 para 2 colunas no breakpoint lg: as medidas antigas
  // (por linha) deixam de valer e precisam ser refeitas.
  useEffect(() => {
    virtualizer.measure();
  }, [columns, virtualizer]);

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
          className="mt-4 px-4 py-2 rounded-lg text-sm font-medium bg-amber-500/15 text-amber-200 border border-amber-500/35 hover:bg-amber-500/25 transition-colors cursor-pointer"
        >
          Redefinir filtros
        </button>
      </div>
    );
  }

  const virtualRows = virtualizer.getVirtualItems();

  return (
    <div className="space-y-6">
      <p className="text-xs text-[var(--text-muted)] tabular-nums">
        {entries.length.toLocaleString('pt-BR')}{' '}
        {entries.length === 1 ? 'registro' : 'registros'} · rolagem virtualizada
      </p>

      {/* Editorial Critical Concordance Index */}
      <div
        className="relative w-full border-t border-[var(--border-subtle)]"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualRows.map((virtualRow) => {
          const rowEntries = entries.slice(
            virtualRow.index * columns,
            virtualRow.index * columns + columns
          );
          return (
            <div
              key={virtualRow.key}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full"
              style={{ transform: `translateY(${virtualRow.start}px)` }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-2">
                {rowEntries.map((entry, idx) => (
                  <CatalogCard
                    key={entry.id}
                    entry={entry}
                    booksById={booksById}
                    isSelected={selectedEntryId === entry.id}
                    isRightCol={idx % 2 === 1}
                    onSelectEntry={onSelectEntry}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
