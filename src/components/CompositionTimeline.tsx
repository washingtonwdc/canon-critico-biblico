import { useMemo } from 'react';
import { BookOpen, Clock, Info } from 'lucide-react';
import { COMPOSITION_ERAS } from '../data/bookTimeline';
import type { AnnotationEntry, Book } from '../types/bible';

interface CompositionTimelineProps {
  books: Book[];
  entries: AnnotationEntry[];
  onFilterByBook: (bookId: string) => void;
}

export function CompositionTimeline({
  books,
  entries,
  onFilterByBook,
}: CompositionTimelineProps) {
  const bookById = useMemo(() => {
    const map = new Map<string, Book>();
    for (const book of books) {
      map.set(book.id, book);
    }
    return map;
  }, [books]);

  const entryCountByBook = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of entries) {
      const seenBooks = new Set<string>();
      for (const passage of entry.passages) {
        if (!seenBooks.has(passage.bookId)) {
          seenBooks.add(passage.bookId);
          counts[passage.bookId] = (counts[passage.bookId] ?? 0) + 1;
        }
      }
    }
    return counts;
  }, [entries]);

  const eraSummaries = useMemo(() => {
    return COMPOSITION_ERAS.map((era) => {
      const eraBooks = era.bookIds
        .map((id) => bookById.get(id))
        .filter((book): book is Book => book !== undefined);

      const eraBookSet = new Set(era.bookIds);
      let eraEntryCount = 0;
      for (const entry of entries) {
        if (entry.passages.some((p) => eraBookSet.has(p.bookId))) {
          eraEntryCount += 1;
        }
      }

      return {
        era,
        books: eraBooks,
        entryCount: eraEntryCount,
      };
    });
  }, [bookById, entries]);

  const totalBooksCovered = useMemo(
    () => eraSummaries.reduce((acc, item) => acc + item.books.length, 0),
    [eraSummaries]
  );

  const handleJumpToEra = (eraId: string) => {
    const target = document.getElementById(`composition-era-${eraId}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section
      aria-label="Linha do tempo histórica de composição dos livros bíblicos"
      className="space-y-6"
    >
      {/* Editorial Header */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--text-accent)]">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Cronologia Histórico-Crítica de Redação
            </div>
            <h2 className="font-display-serif text-xl sm:text-2xl font-medium text-[var(--text-primary)]">
              A Bíblia não está em ordem cronológica de escrita
            </h2>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Os {totalBooksCovered} livros do cânon protestante foram redigidos,
              editados e recompilados ao longo de aproximadamente um milênio por
              comunidades com contextos políticos e teológicos distintos. Observar
              a ordem estimada de composição ajuda a compreender por que relatos
              paralelos divergem entre si.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[var(--text-secondary)] tabular-nums">
              <strong className="text-[var(--text-primary)]">
                {COMPOSITION_ERAS.length}
              </strong>{' '}
              eras históricas
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-[var(--text-secondary)] tabular-nums">
              <strong className="text-[var(--text-primary)]">
                {totalBooksCovered}
              </strong>{' '}
              livros mapeados
            </span>
          </div>
        </div>

        {/* Horizontal Era Overview / Quick-Jump Rail */}
        <nav
          aria-label="Navegação rápida pelas eras de composição"
          className="mt-5 pt-4 border-t border-[var(--border-subtle)]"
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {eraSummaries.map(({ era, books: eraBooks }, index) => (
              <button
                key={era.id}
                type="button"
                onClick={() => handleJumpToEra(era.id)}
                className="group text-left rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] p-2.5 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold tabular-nums"
                    style={{ color: era.color }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: era.color }}
                      aria-hidden="true"
                    />
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    {eraBooks.length} {eraBooks.length === 1 ? 'livro' : 'livros'}
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-colors line-clamp-1">
                  {era.period}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 mt-0.5">
                  {era.label}
                </p>
              </button>
            ))}
          </div>
        </nav>
      </div>

      {/* Vertical Timeline */}
      <ol className="relative space-y-5 before:hidden sm:before:block sm:before:content-[''] sm:before:absolute sm:before:top-4 sm:before:bottom-4 sm:before:left-[19px] sm:before:w-px sm:before:bg-[var(--border-strong)]">
        {eraSummaries.map(({ era, books: eraBooks, entryCount }, index) => (
          <li
            key={era.id}
            id={`composition-era-${era.id}`}
            className="relative sm:pl-12 scroll-mt-24"
          >
            {/* Timeline Node Marker (Desktop/Tablet) */}
            <div
              className="hidden sm:flex absolute left-0 top-5 w-10 h-10 rounded-full border-2 items-center justify-center text-xs font-bold tabular-nums bg-[var(--bg-canvas)]"
              style={{
                borderColor: era.color,
                color: era.color,
              }}
              aria-hidden="true"
            >
              {String(index + 1).padStart(2, '0')}
            </div>

            <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
              {/* Top color accent rule */}
              <div
                className="h-1 w-full"
                style={{ backgroundColor: era.color }}
                aria-hidden="true"
              />

              <div className="p-5 sm:p-6 space-y-4">
                {/* Era heading row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums border"
                        style={{
                          color: era.color,
                          borderColor: `${era.color}55`,
                          backgroundColor: `${era.color}18`,
                        }}
                      >
                        {era.period}
                      </span>
                      <span className="text-xs text-[var(--text-muted)] tabular-nums">
                        Era {index + 1} de {COMPOSITION_ERAS.length}
                      </span>
                    </div>

                    <h3 className="font-display-serif text-lg sm:text-xl font-medium text-[var(--text-primary)]">
                      {era.label}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] tabular-nums">
                    <span className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
                      <strong className="text-[var(--text-primary)]">
                        {eraBooks.length}
                      </strong>{' '}
                      {eraBooks.length === 1 ? 'livro' : 'livros'}
                    </span>
                    <span className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
                      <strong className="text-[var(--text-primary)]">
                        {entryCount}
                      </strong>{' '}
                      {entryCount === 1 ? 'anotação' : 'anotações'}
                    </span>
                  </div>
                </div>

                {/* Historical description */}
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {era.description}
                </p>

                {/* Editorial note explaining theological/narrative tensions */}
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 p-3.5 sm:p-4 flex items-start gap-3">
                  <Info
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: era.color }}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Por que surgem diferenças nesta época
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {era.editorialNote}
                    </p>
                  </div>
                </div>

                {/* Clickable book chips */}
                <div className="pt-1 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      Livros atribuídos a esta era
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Clique para filtrar no acervo
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {eraBooks.map((book) => {
                      const count = entryCountByBook[book.id] ?? 0;
                      const hasEntries = count > 0;
                      return (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() => onFilterByBook(book.id)}
                          title={`Filtrar acervo por ${book.name} (${count} ${count === 1 ? 'anotação' : 'anotações'})`}
                          className={`group inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                            hasEntries
                              ? 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)]'
                          }`}
                        >
                          <span className="font-medium group-hover:text-[var(--text-accent)] transition-colors">
                            {book.name}
                          </span>
                          <span
                            className={`inline-flex items-center justify-center min-w-[1.35rem] rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                              hasEntries
                                ? 'text-[var(--text-primary)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}
                            style={
                              hasEntries
                                ? {
                                    backgroundColor: `${era.color}24`,
                                    color: era.color,
                                  }
                                : undefined
                            }
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
