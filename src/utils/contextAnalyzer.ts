import type { AnnotationEntry } from '../types/bible';

const UNREVIEWED_SUMMARY_PREFIXES = [
  'Passagens paralelas catalogadas no índice',
  'Passagem indexada pelo Skeptic',
  'Passagem destacada pelo Skeptic',
  'Passagem catalogada pelo Skeptic',
];

/**
 * Returns only a real entry-specific summary. Imported placeholder summaries
 * are hidden instead of being expanded into generic historical/apologetic claims.
 */
export function getAnalyticalSummary(entry: AnnotationEntry): string {
  const summary = entry.summary.trim();
  if (!summary) return '';

  const isUnreviewedPlaceholder = UNREVIEWED_SUMMARY_PREFIXES.some((prefix) =>
    summary.startsWith(prefix)
  );
  return isUnreviewedPlaceholder ? '' : summary;
}
