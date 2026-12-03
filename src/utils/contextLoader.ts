import type {
  AnnotationEntry,
  ApologeticPerspective,
  ContextSource,
  HistoricalContext,
} from '../types/bible';

export interface EntryContextPayload {
  historicalContext: HistoricalContext;
  apologeticPerspective: ApologeticPerspective;
  contextSources: ContextSource[];
}

const shardCache = new Map<string, Promise<Record<string, EntryContextPayload>>>();

export function getContextShardKey(entry: AnnotationEntry): string {
  return entry.passages[0]?.bookId || 'misc';
}

function fetchShard(shardKey: string): Promise<Record<string, EntryContextPayload>> {
  const existing = shardCache.get(shardKey);
  if (existing) return existing;

  const base = import.meta.env.BASE_URL ?? '/';
  const url = `${base.endsWith('/') ? base : `${base}/`}data/context/${encodeURIComponent(shardKey)}.json`;

  const promise = fetch(url)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.json() as Promise<Record<string, EntryContextPayload>>;
    })
    .catch((err) => {
      shardCache.delete(shardKey);
      throw err;
    });

  shardCache.set(shardKey, promise);
  return promise;
}

export async function loadEntryContext(
  entry: AnnotationEntry
): Promise<EntryContextPayload | null> {
  if (entry.historicalContext && entry.apologeticPerspective) {
    return {
      historicalContext: entry.historicalContext,
      apologeticPerspective: entry.apologeticPerspective,
      contextSources: entry.contextSources ?? [],
    };
  }

  const shardKey = getContextShardKey(entry);
  const shard = await fetchShard(shardKey);
  return shard[entry.id] ?? null;
}
