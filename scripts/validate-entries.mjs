import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENTRIES_PATH = path.join(ROOT_DIR, 'public', 'data', 'entries.json');
const BACKUP_PATH = path.join(__dirname, '.entries.backup.json');
const CONTEXT_DIR = path.join(ROOT_DIR, 'public', 'data', 'context');

const UNREVIEWED_SUMMARY_PREFIXES = [
  'Passagens paralelas catalogadas no índice',
  'Passagem indexada pelo Skeptic',
  'Passagem destacada pelo Skeptic',
  'Passagem catalogada pelo Skeptic',
];

function isTruncatedOrGenericTitle(title) {
  const t = String(title || '').trim();
  if (/^[^:]{3,35}:\s.+\u2026\s*\([^)]+\)$/.test(t)) return true;
  if (/\bem\s+(?:[123]\s+)?[A-ZÀ-Ú][a-zà-ú]+(?:\s+[a-zà-ú]+)*\s+\d+:\d+/.test(t)) return true;
  return false;
}

async function main() {
  const [entries, backupEntries] = await Promise.all([
    fs.readFile(ENTRIES_PATH, 'utf8').then(JSON.parse),
    fs.readFile(BACKUP_PATH, 'utf8').then(JSON.parse),
  ]);

  const backupById = new Map(backupEntries.map((e) => [e.id, e]));
  const shardFiles = await fs.readdir(CONTEXT_DIR);
  const shardCache = new Map();
  let totalShardBytes = 0;
  let maxShardBytes = 0;
  let maxShardName = '';

  for (const file of shardFiles) {
    if (!file.endsWith('.json')) continue;
    const full = path.join(CONTEXT_DIR, file);
    const stat = await fs.stat(full);
    totalShardBytes += stat.size;
    if (stat.size > maxShardBytes) {
      maxShardBytes = stat.size;
      maxShardName = file;
    }
    const key = file.replace(/\.json$/, '');
    shardCache.set(key, JSON.parse(await fs.readFile(full, 'utf8')));
  }

  let genericSummaries = 0;
  let genericPassageLabels = 0;
  let genericOrTruncatedTitles = 0;
  let missingContexts = 0;
  let invalidContextFields = 0;
  let unverifiedNotes = 0;
  let bibleTextMutations = 0;
  const byCategory = {};
  const sampleIssues = [];

  for (const entry of entries) {
    byCategory[entry.category] = (byCategory[entry.category] || 0) + 1;

    const orig = backupById.get(entry.id);
    if (!orig || orig.passages.length !== entry.passages.length) {
      bibleTextMutations++;
      if (sampleIssues.length < 10) sampleIssues.push(`Structure mismatch: ${entry.id}`);
    } else {
      for (let i = 0; i < entry.passages.length; i++) {
        if (
          entry.passages[i].text !== orig.passages[i].text ||
          entry.passages[i].textAlt !== orig.passages[i].textAlt ||
          entry.passages[i].ref !== orig.passages[i].ref
        ) {
          bibleTextMutations++;
          if (sampleIssues.length < 10) sampleIssues.push(`Verse mutated: ${entry.id}`);
        }
      }
    }

    const s = String(entry.summary || '').trim();
    if (!s || UNREVIEWED_SUMMARY_PREFIXES.some((p) => s.startsWith(p))) {
      genericSummaries++;
      if (sampleIssues.length < 10) sampleIssues.push(`Generic summary: ${entry.id}`);
    }

    if (isTruncatedOrGenericTitle(entry.title)) {
      genericOrTruncatedTitles++;
      if (sampleIssues.length < 10) sampleIssues.push(`Generic/truncated title: ${entry.id} -> ${entry.title}`);
    }

    for (const p of entry.passages) {
      const lbl = String(p.label || '').trim();
      if (!lbl || /^Texto B[íi]blico\b/i.test(lbl) || /^Relato [A-Z]$/.test(lbl)) {
        genericPassageLabels++;
        if (sampleIssues.length < 10) sampleIssues.push(`Generic label: ${entry.id} -> ${lbl}`);
      }
    }

    const shardKey = entry.passages[0]?.bookId || 'misc';
    const ctx = shardCache.get(shardKey)?.[entry.id];
    if (!ctx) {
      missingContexts++;
      if (sampleIssues.length < 10) sampleIssues.push(`Missing context: ${entry.id}`);
      continue;
    }

    const hc = ctx.historicalContext;
    const ap = ctx.apologeticPerspective;
    const cs = ctx.contextSources;
    if (
      !hc?.background?.trim() ||
      !Array.isArray(hc.historicalSources) ||
      hc.historicalSources.length === 0 ||
      !ap?.theologicalImplications?.trim() ||
      !Array.isArray(ap.scholarlyDebate) ||
      ap.scholarlyDebate.length === 0 ||
      !ap?.practicalApplication?.trim() ||
      !Array.isArray(cs) ||
      cs.length === 0
    ) {
      invalidContextFields++;
      if (sampleIssues.length < 10) sampleIssues.push(`Incomplete context fields: ${entry.id}`);
    }

    if (Array.isArray(cs)) {
      for (const src of cs) {
        if (!String(src.url || '').startsWith('https://')) {
          invalidContextFields++;
          if (sampleIssues.length < 10) sampleIssues.push(`Invalid URL in ${entry.id}: ${src.url}`);
        }
        if (String(src.note || '').includes('não foi verificada nesta sessão')) {
          unverifiedNotes++;
          if (sampleIssues.length < 10) sampleIssues.push(`Unverified note: ${entry.id}`);
        }
      }
    }
  }

  const entriesSizeMB = ((await fs.stat(ENTRIES_PATH)).size / 1024 / 1024).toFixed(2);
  const totalShardsMB = (totalShardBytes / 1024 / 1024).toFixed(2);
  const maxShardKB = (maxShardBytes / 1024).toFixed(1);

  console.log('=== VALIDATION SUMMARY ===');
  console.log('Total entries:', entries.length, '(expected:', backupEntries.length + ')');
  console.log('By category:', byCategory);
  console.log('entries.json size:', entriesSizeMB, 'MB');
  console.log('Context shards:', shardCache.size, '| Total:', totalShardsMB, 'MB | Largest:', maxShardName, maxShardKB, 'KB');
  console.log({
    bibleTextMutations,
    genericSummaries,
    genericPassageLabels,
    genericOrTruncatedTitles,
    missingContexts,
    invalidContextFields,
    unverifiedNotes,
  });

  if (sampleIssues.length > 0) {
    console.log('Sample issues:');
    for (const issue of sampleIssues) console.log(' -', issue);
  }

  const hasFailures =
    entries.length !== backupEntries.length ||
    bibleTextMutations > 0 ||
    genericSummaries > 0 ||
    genericPassageLabels > 0 ||
    genericOrTruncatedTitles > 0 ||
    missingContexts > 0 ||
    invalidContextFields > 0 ||
    unverifiedNotes > 0;

  if (hasFailures) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
