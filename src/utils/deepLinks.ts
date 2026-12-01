/**
 * Deep links (B1): o estado do app — aba, busca, filtros, ordenação,
 * entrada selecionada e filtro de favoritos — é refletido na URL
 * (query params) e restaurado ao abrir um link compartilhado.
 *
 * Parâmetros (pt-BR):
 *   aba       arcos | catalogo | biblia | estatisticas
 *   q         texto da busca
 *   cat       all | contradicoes | ciencia | violencia | mulheres | outros
 *   test      all | AT | NT
 *   livro     id do livro (ex.: gen) ou all
 *   ordem     canonical | passages | random
 *   entrada   id da entrada selecionada
 *   fav       1 = mostrar só favoritos
 */

import type { CategoryId, SortMode } from '../types/bible';

export type DeepLinkTab = 'arcos' | 'catalogo' | 'biblia' | 'estatisticas';

export interface DeepLinkState {
  tab: DeepLinkTab;
  query: string;
  category: CategoryId | 'all';
  testament: 'all' | 'AT' | 'NT';
  bookId: string;
  sortMode: SortMode;
  entryId: string | null;
  favoritesOnly: boolean;
}

const TABS: DeepLinkTab[] = ['arcos', 'catalogo', 'biblia', 'estatisticas'];
const CATEGORIES: Array<CategoryId | 'all'> = [
  'all',
  'contradicoes',
  'ciencia',
  'violencia',
  'mulheres',
  'outros',
];
const SORT_MODES: SortMode[] = ['canonical', 'passages', 'random'];

export const DEFAULT_DEEP_LINK_STATE: DeepLinkState = {
  tab: 'arcos',
  query: '',
  category: 'all',
  testament: 'all',
  bookId: 'all',
  sortMode: 'canonical',
  entryId: null,
  favoritesOnly: false,
};

/** Lê o estado a partir de `window.location.search` (valores inválidos caem no padrão). */
export function parseDeepLink(search: string): DeepLinkState {
  const params = new URLSearchParams(search);
  const tabParam = params.get('aba');
  const categoryParam = params.get('cat');
  const testamentParam = params.get('test');
  const sortParam = params.get('ordem');

  return {
    tab: tabParam && (TABS as string[]).includes(tabParam)
      ? (tabParam as DeepLinkTab)
      : 'arcos',
    query: params.get('q') ?? '',
    category: categoryParam && (CATEGORIES as string[]).includes(categoryParam)
      ? (categoryParam as CategoryId | 'all')
      : 'all',
    testament: testamentParam === 'AT' || testamentParam === 'NT' ? testamentParam : 'all',
    bookId: params.get('livro') ?? 'all',
    sortMode: sortParam && (SORT_MODES as string[]).includes(sortParam)
      ? (sortParam as SortMode)
      : 'canonical',
    entryId: params.get('entrada') || null,
    favoritesOnly: params.get('fav') === '1',
  };
}

/** Serializa o estado em query string (vazia quando é o estado padrão). */
export function buildDeepLinkQuery(state: DeepLinkState): string {
  const params = new URLSearchParams();
  if (state.tab !== 'arcos') params.set('aba', state.tab);
  if (state.query.trim()) params.set('q', state.query.trim());
  if (state.category !== 'all') params.set('cat', state.category);
  if (state.testament !== 'all') params.set('test', state.testament);
  if (state.bookId !== 'all') params.set('livro', state.bookId);
  if (state.sortMode !== 'canonical') params.set('ordem', state.sortMode);
  if (state.favoritesOnly) params.set('fav', '1');
  if (state.entryId) params.set('entrada', state.entryId);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/** URL absoluta compartilhável do estado atual (para o botão "copiar link"). */
export function buildShareUrl(state: DeepLinkState): string {
  return `${window.location.origin}${window.location.pathname}${buildDeepLinkQuery(state)}`;
}
