import { useMemo, useState } from 'react';
import { BarChart3, Filter } from 'lucide-react';
import { CATEGORIES, CATEGORY_LIST } from '../data/categories';
import type { AnnotationEntry, Book, CategoryId } from '../types/bible';
import { CategoryIcon } from './CategoryIcon';

interface StatsSectionProps {
  books: Book[];
  entries: AnnotationEntry[];
  onFilterByBook: (bookId: string) => void;
}

type StatMetric = 'sab_total' | CategoryId;

export function StatsSection({
  books,
  entries,
  onFilterByBook,
}: StatsSectionProps) {
  const [metric, setMetric] = useState<StatMetric>('violencia');

  // Count how many curated entries touch each book
  const curatedCountsByBook = useMemo(() => {
    const map: Record<string, number> = {};
    for (const entry of entries) {
      if (entry.category !== 'contradicoes') continue;
      const seenBooks = new Set<string>();
      for (const p of entry.passages) {
        if (!seenBooks.has(p.bookId)) {
          seenBooks.add(p.bookId);
          map[p.bookId] = (map[p.bookId] ?? 0) + 1;
        }
      }
    }
    return map;
  }, [entries]);

  const rankedBooks = useMemo(() => {
    const getVal = (b: Book) => {
      if (metric === 'contradicoes') return curatedCountsByBook[b.id] ?? 0;
      if (metric === 'sab_total') {
        return (
          b.sabStats.ciencia +
          b.sabStats.violencia +
          b.sabStats.mulheres +
          b.sabStats.outros
        );
      }
      return b.sabStats[metric];
    };

    return books
      .map((book) => ({ book, value: getVal(book) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [books, metric, curatedCountsByBook]);

  const maxValue = useMemo(
    () => Math.max(1, ...rankedBooks.map((r) => r.value)),
    [rankedBooks]
  );

  const testamentTotals = useMemo(() => {
    let at = 0;
    let nt = 0;
    for (const b of books) {
      const val =
        metric === 'contradicoes'
          ? curatedCountsByBook[b.id] ?? 0
          : metric === 'sab_total'
            ? b.sabStats.ciencia +
              b.sabStats.violencia +
              b.sabStats.mulheres +
              b.sabStats.outros
            : b.sabStats[metric];
      if (b.testament === 'AT') at += val;
      else nt += val;
    }
    const sum = Math.max(1, at + nt);
    return {
      at,
      nt,
      total: at + nt,
      atPct: Math.round((at / sum) * 100),
      ntPct: Math.round((nt / sum) * 100),
    };
  }, [books, metric, curatedCountsByBook]);

  const activeColor =
    metric === 'sab_total' ? '#e5a93c' : CATEGORIES[metric].color;

  const metricLabel =
    metric === 'sab_total'
      ? 'Total de marcações temáticas (SAB)'
      : metric === 'contradicoes'
        ? 'Contradições na base em PT-BR'
        : `${CATEGORIES[metric].label} (Base SAB)`;

  return (
    <section
      aria-label="Estatísticas por livro e categoria"
      className="space-y-6"
    >
      {/* Metric selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display-serif text-xl font-medium text-[var(--text-primary)] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--text-accent)]" aria-hidden="true" />
            Concentração por Livro Bíblico
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {metric === 'contradicoes'
              ? 'Contagem baseada nas contradições mapeadas nesta base em PT-BR.'
              : 'Dados completos dos 66 livros indexados pelo Skeptic’s Annotated Bible / BibViz.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setMetric('sab_total')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              metric === 'sab_total'
                ? 'bg-amber-500/15 text-[var(--text-accent)] border-amber-500/40'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            Total SAB
          </button>
          {CATEGORY_LIST.map((cat) => {
            const active = metric === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setMetric(cat.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'text-[var(--text-primary)] border-[var(--border-strong)] bg-[var(--bg-elevated)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main grid: Horizontal Bar Chart + AT/NT breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top 12 Books Horizontal Bar Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Top 12 livros — {metricLabel}
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              Clique em um livro para filtrar
            </span>
          </div>

          <div className="space-y-3">
            {rankedBooks.map(({ book, value }) => {
              const widthPct = Math.max(3, (value / maxValue) * 100);
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onFilterByBook(book.id)}
                  className="w-full group grid grid-cols-[96px_1fr_40px] sm:grid-cols-[135px_1fr_56px] items-center gap-2.5 sm:gap-3 text-left rounded-lg py-1 px-1.5 -mx-1.5 hover:bg-[var(--bg-elevated)]/80 transition-colors cursor-pointer"
                >
                  <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate flex items-center gap-1.5">
                    <span className="text-[10px] text-[var(--text-muted)] w-5 shrink-0">
                      {book.testament}
                    </span>
                    <span className="truncate group-hover:text-[var(--text-accent)] transition-colors">
                      {book.name}
                    </span>
                  </span>

                  <div className="h-5 w-full rounded bg-[var(--bg-canvas)] overflow-hidden flex items-center">
                    <div
                      className="h-full rounded-r transition-[width] duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: activeColor,
                        opacity: 0.88,
                      }}
                    />
                  </div>

                  <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] text-right tabular-nums">
                    {value}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Summary & Testament Split */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              {metric !== 'sab_total' && (
                <span style={{ color: activeColor }}>
                  <CategoryIcon category={metric} className="w-4 h-4" />
                </span>
              )}
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Distribuição por Testamento
              </h3>
            </div>

            <p className="text-3xl font-bold text-[var(--text-primary)] tabular-nums">
              {testamentTotals.total.toLocaleString('pt-BR')}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-0.5 mb-5">
              ocorrências indexadas nesta métrica
            </p>

            {/* Stacked horizontal bar (per data-viz.md: parts of a whole) */}
            <div
              className="h-4 w-full rounded-full overflow-hidden flex bg-[var(--bg-canvas)] mb-4"
              role="img"
              aria-label={`Antigo Testamento ${testamentTotals.atPct}%, Novo Testamento ${testamentTotals.ntPct}%`}
            >
              <div
                style={{
                  width: `${testamentTotals.atPct}%`,
                  backgroundColor: activeColor,
                }}
                className="h-full"
              />
              <div
                style={{
                  width: `${testamentTotals.ntPct}%`,
                  backgroundColor: '#64748b',
                }}
                className="h-full"
              />
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: activeColor }}
                    aria-hidden="true"
                  />
                  Antigo Testamento (39 livros)
                </span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {testamentTotals.at.toLocaleString('pt-BR')} ({testamentTotals.atPct}%)
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text-secondary)]">
                  <span
                    className="w-2.5 h-2.5 rounded-sm bg-slate-500"
                    aria-hidden="true"
                  />
                  Novo Testamento (27 livros)
                </span>
                <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                  {testamentTotals.nt.toLocaleString('pt-BR')} ({testamentTotals.ntPct}%)
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5" aria-hidden="true" />
              Sobre os dados
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Os totais de <strong>Ciência e História</strong>, <strong>Violência</strong>,{' '}
              <strong>Mulheres</strong> e <strong>Outros Temas</strong> refletem os
              levantamentos completos dos 66 livros no{' '}
              <em>Skeptic’s Annotated Bible</em> (via repositório BibViz), enquanto a
              base curada em PT-BR reúne as principais passagens com texto bíblico em
              português e comparação lado a lado.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
