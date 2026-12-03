import { useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, Search, X } from 'lucide-react';
import {
  EXEGETICAL_GLOSSARY,
  type GlossaryCategory,
} from '../data/exegeticalGlossary';

interface GlossaryModalProps {
  open: boolean;
  onClose: () => void;
}

type CategoryFilter = 'todos' | GlossaryCategory;

const CATEGORY_OPTIONS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: 'todos', label: 'Todos' },
  { id: 'manuscritos', label: 'Manuscritos' },
  { id: 'historico', label: 'Histórico' },
  { id: 'literario', label: 'Literário' },
  { id: 'teologico', label: 'Teológico' },
];

const CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  manuscritos: 'Manuscritos',
  historico: 'Histórico',
  literario: 'Literário',
  teologico: 'Teológico',
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function GlossaryModal({ open, onClose }: GlossaryModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('todos');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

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

  const filteredTerms = useMemo(() => {
    const normalizedQuery = normalizeText(query);
    return EXEGETICAL_GLOSSARY.filter((item) => {
      if (activeCategory !== 'todos' && item.category !== activeCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = normalizeText(
        `${item.term} ${item.shortDef} ${item.details} ${CATEGORY_LABELS[item.category]}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [query, activeCategory]);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      todos: EXEGETICAL_GLOSSARY.length,
      manuscritos: 0,
      historico: 0,
      literario: 0,
      teologico: 0,
    };
    for (const item of EXEGETICAL_GLOSSARY) {
      counts[item.category] += 1;
    }
    return counts;
  }, []);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="glossary-title"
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-3xl max-h-[calc(100dvh-2.5rem)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-0 shadow-2xl overflow-hidden open:flex open:flex-col print:hidden"
    >
      {open && (
        <>
          <header className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-accent)]">
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                Referência Técnica
              </span>
              <h2
                id="glossary-title"
                className="font-display-serif text-xl sm:text-2xl font-medium text-[var(--text-primary)] mt-0.5"
              >
                Glossário Exegético &amp; Histórico
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fechar glossário exegético"
              className="shrink-0 p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          <div className="px-5 sm:px-6 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar termo, manuscrito, fonte histórica ou conceito..."
                aria-label="Buscar no glossário exegético"
                className="w-full pl-9 pr-9 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:border-[var(--border-strong)] transition-colors"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Filtrar por categoria"
              >
                {CATEGORY_OPTIONS.map((option) => {
                  const isActive = activeCategory === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setActiveCategory(option.id)}
                      aria-pressed={isActive}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--text-accent)] text-[var(--bg-surface)] border-[var(--text-accent)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      {option.label}{' '}
                      <span className="opacity-75 tabular-nums">
                        ({categoryCounts[option.id]})
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                {filteredTerms.length} de {EXEGETICAL_GLOSSARY.length} termos
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
            {filteredTerms.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 px-4 py-8 text-center space-y-2">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Nenhum termo encontrado para &ldquo;{query}&rdquo;.
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  Tente outro termo ou redefina o filtro de categoria.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveCategory('todos');
                  }}
                  className="mt-1 inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                >
                  Limpar filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {filteredTerms.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display-serif text-base sm:text-lg font-medium text-[var(--text-primary)]">
                        {item.term}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wide bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-subtle)]">
                        {CATEGORY_LABELS[item.category]}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-medium text-[var(--text-primary)]/90 leading-relaxed">
                      {item.shortDef}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {item.details}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
