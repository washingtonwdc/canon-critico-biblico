/**
 * Histórico de buscas e filtros recentes (B13), SOMENTE em localStorage.
 * Guarda os últimos 8 termos buscados junto com os filtros ativos
 * naquele momento, para restaurar a busca com um clique.
 */

import type { CategoryId } from '../types/bible';

export interface RecentSearch {
  query: string;
  category: CategoryId | 'all';
  testament: 'all' | 'AT' | 'NT';
  bookId: string;
  /** timestamp (ms) do registro — desempata itens iguais e ordena. */
  at: number;
}

const RECENT_SEARCHES_KEY = 'canon-critico:buscas-recentes:v1';
const MAX_RECENT_SEARCHES = 8;

function isValidRecentSearch(value: unknown): value is RecentSearch {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.query === 'string' &&
    item.query.trim() !== '' &&
    typeof item.category === 'string' &&
    (item.testament === 'all' || item.testament === 'AT' || item.testament === 'NT') &&
    typeof item.bookId === 'string' &&
    typeof item.at === 'number'
  );
}

export function loadRecentSearches(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRecentSearch).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

/**
 * Registra uma busca (termo + filtros ativos), sem duplicar a mesma
 * combinação, e devolve a lista nova já persistida.
 */
export function recordRecentSearch(
  current: RecentSearch[],
  item: Omit<RecentSearch, 'at'>,
): RecentSearch[] {
  const query = item.query.trim();
  if (!query) return current;
  const next = [
    { ...item, query, at: Date.now() },
    ...current.filter(
      (entry) =>
        !(
          entry.query === query &&
          entry.category === item.category &&
          entry.testament === item.testament &&
          entry.bookId === item.bookId
        ),
    ),
  ].slice(0, MAX_RECENT_SEARCHES);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Armazenamento indisponível: ignora.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Armazenamento indisponível: ignora.
  }
}
