import { readFile, writeFile } from 'node:fs/promises';
import { bcv_parser } from 'bible-passage-reference-parser/esm/bcv_parser.js';
import * as portuguese from 'bible-passage-reference-parser/esm/lang/pt.js';

const [entriesPath, sourcePath, outputPath] = process.argv.slice(2);
if (!entriesPath || !sourcePath || !outputPath) {
  throw new Error(
    'Uso: node scripts/generate-entry-crossreferences.mjs <entries.json> <cross_references.txt> <output.json>'
  );
}

const [entries, books, sourceText] = await Promise.all([
  readFile(entriesPath, 'utf8').then(JSON.parse),
  readFile('src/data/books.json', 'utf8').then(JSON.parse),
  readFile(sourcePath, 'utf8'),
]);

const parser = new bcv_parser(portuguese);
parser.set_options({
  osis_compaction_strategy: 'bcv',
  passage_existence_strategy: 'bcv',
  sequence_combination_strategy: 'separate',
  testaments: 'on',
});
const osisOrder = parser.translation_info().order;
const booksByOrder = new Map(books.map((book) => [book.order, book]));

function expandOsisRange(osis) {
  const match = osis.match(
    /^([A-Za-z0-9]+)\.(\d+)\.(\d+)(?:-([A-Za-z0-9]+)\.(\d+)\.(\d+))?$/
  );
  if (!match) return [];
  const [, startBookOsis, startChapterText, startVerseText, endBookOsis, endChapterText, endVerseText] = match;
  const startOrder = osisOrder[startBookOsis];
  const endOrder = osisOrder[endBookOsis ?? startBookOsis];
  const startChapter = Number(startChapterText);
  const startVerse = Number(startVerseText);
  const endChapter = Number(endChapterText ?? startChapterText);
  const endVerse = Number(endVerseText ?? startVerseText);
  if (!startOrder || !endOrder || endOrder < startOrder) return [];

  const verses = [];
  for (let order = startOrder; order <= endOrder; order += 1) {
    const book = booksByOrder.get(order);
    if (!book) continue;
    const firstChapter = order === startOrder ? startChapter : 1;
    const lastChapter = order === endOrder ? endChapter : book.chapters;
    for (let chapter = firstChapter; chapter <= lastChapter; chapter += 1) {
      const firstVerse = order === startOrder && chapter === startChapter ? startVerse : 1;
      const lastVerse = order === endOrder && chapter === endChapter ? endVerse : 999;
      for (let verse = firstVerse; verse <= lastVerse; verse += 1) {
        verses.push(`${startBookOsis === (endBookOsis ?? startBookOsis) ? startBookOsis : Object.keys(osisOrder).find((key) => osisOrder[key] === order)}.${chapter}.${verse}`);
      }
    }
  }
  return verses;
}

function labelForOsis(osis) {
  const match = osis.match(
    /^([A-Za-z0-9]+)\.(\d+)\.(\d+)(?:-([A-Za-z0-9]+)\.(\d+)\.(\d+))?$/
  );
  if (!match) return osis;
  const [, startBookOsis, startChapter, startVerse, endBookOsis, endChapter, endVerse] = match;
  const startBook = booksByOrder.get(osisOrder[startBookOsis]);
  const endBook = booksByOrder.get(osisOrder[endBookOsis ?? startBookOsis]);
  if (!startBook || !endBook) return osis;
  const first = `${startBook.name} ${startChapter}:${startVerse}`;
  if (!endBookOsis) return first;
  if (startBook.id === endBook.id && startChapter === endChapter) {
    return `${first}-${endVerse}`;
  }
  const last = `${endBook.name} ${endChapter}:${endVerse}`;
  return `${first}-${last}`;
}

const rowsBySourceVerse = new Map();
for (const line of sourceText.split(/\r?\n/).slice(1)) {
  if (!line) continue;
  const [from, to, votes] = line.split('\t');
  const refs = rowsBySourceVerse.get(from) ?? [];
  refs.push({ from, to, votes: Number(votes) || 0 });
  rowsBySourceVerse.set(from, refs);
}

const outputEntries = {};
for (const entry of entries) {
  if (!entry.historicalContext && !entry.apologeticPerspective) continue;
  const sourceVerses = new Set();
  for (const passage of entry.passages ?? []) {
    const parsed = parser.parse(passage.ref).osis().split(',').filter(Boolean);
    for (const osis of parsed) {
      for (const verse of expandOsisRange(osis)) sourceVerses.add(verse);
    }
  }
  if (sourceVerses.size === 0) continue;

  const byTarget = new Map();
  for (const sourceVerse of sourceVerses) {
    for (const row of rowsBySourceVerse.get(sourceVerse) ?? []) {
      if (row.votes < 4 || sourceVerses.has(row.to)) continue;
      const existing = byTarget.get(row.to) ?? { osis: row.to, votes: 0, from: new Set() };
      existing.votes = Math.max(existing.votes, row.votes);
      existing.from.add(row.from);
      byTarget.set(row.to, existing);
    }
  }

  const references = [...byTarget.values()]
    .sort((a, b) => b.votes - a.votes || a.osis.localeCompare(b.osis))
    .slice(0, 8)
    .map(({ osis, votes, from }) => ({
      osis,
      label: labelForOsis(osis),
      votes,
      connectedFrom: [...from].sort(),
    }));

  if (references.length > 0) outputEntries[entry.id] = references;
}

const result = {
  attribution: {
    source: 'OpenBible.info cross-references, largely based on the Treasury of Scripture Knowledge',
    url: 'https://www.openbible.info/labs/cross-references/',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    snapshot: '2026-09-21',
    note: 'The vote count ranks reader helpfulness; it is not evidence that a connection is correct.',
  },
  entries: outputEntries,
};

await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
console.log(`Generated cross-references for ${Object.keys(outputEntries).length} entries: ${outputPath}`);
