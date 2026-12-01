/**
 * Favoritos e anotações do usuário — SOMENTE em localStorage.
 *
 * Não há conta, sincronização nem servidor: tudo fica neste navegador.
 * A decisão sobre conta/sync fica pendente (plano, item E6).
 */

const FAVORITES_KEY = 'canon-critico:favoritos:v1';
const NOTES_KEY = 'canon-critico:anotacoes:v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento indisponível (modo privado, quota etc.): ignora.
  }
}

/** IDs das entradas favoritadas, na ordem em que foram marcadas. */
export function loadFavoriteIds(): string[] {
  const ids = readJson<unknown>(FAVORITES_KEY, []);
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === 'string');
}

/**
 * Alterna o favorito de uma entrada, persiste e devolve a lista nova.
 * Recebe a lista atual para o App manter uma única fonte de verdade.
 */
export function toggleFavoriteId(ids: string[], entryId: string): string[] {
  const next = ids.includes(entryId)
    ? ids.filter((id) => id !== entryId)
    : [...ids, entryId];
  writeJson(FAVORITES_KEY, next);
  return next;
}

/** Anotações do usuário por ID de entrada (`{ [entryId]: texto }`). */
export function loadUserNotes(): Record<string, string> {
  const notes = readJson<unknown>(NOTES_KEY, {});
  if (!notes || typeof notes !== 'object' || Array.isArray(notes)) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(notes)) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

/**
 * Salva a anotação de uma entrada (texto vazio remove) e devolve o mapa novo.
 */
export function saveUserNote(
  notes: Record<string, string>,
  entryId: string,
  text: string,
): Record<string, string> {
  const next = { ...notes };
  if (text.trim()) {
    next[entryId] = text;
  } else {
    delete next[entryId];
  }
  writeJson(NOTES_KEY, next);
  return next;
}
