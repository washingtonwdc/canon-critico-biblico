import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ENTRIES_PATH = path.join(ROOT_DIR, 'public', 'data', 'entries.json');
const BACKUP_PATH = path.join(__dirname, '.entries.backup.json');
const CHECKPOINT_PATH = path.join(__dirname, '.enrichment-checkpoint.jsonl');
const BOOKS_PATH = path.join(ROOT_DIR, 'src', 'data', 'books.json');
const CONTEXT_DIR = path.join(ROOT_DIR, 'public', 'data', 'context');

const UNREVIEWED_SUMMARY_PREFIXES = [
  'Passagens paralelas catalogadas no índice',
  'Passagem indexada pelo Skeptic',
  'Passagem destacada pelo Skeptic',
  'Passagem catalogada pelo Skeptic',
];

const MODEL_POOL = [
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
];

const PENTATEUCH_IDS = new Set(['gen', 'exo', 'lev', 'num', 'deu']);

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          summary: { type: 'STRING' },
          passageLabels: {
            type: 'ARRAY',
            items: { type: 'STRING' },
          },
          background: { type: 'STRING' },
          historicalSources: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                source: { type: 'STRING' },
                note: { type: 'STRING' },
              },
              required: ['source', 'note'],
            },
          },
          archaeologicalEvidence: { type: 'STRING' },
          theologicalImplications: { type: 'STRING' },
          scholarlyDebate: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                author: { type: 'STRING' },
                argument: { type: 'STRING' },
                source: { type: 'STRING' },
              },
              required: ['author', 'argument', 'source'],
            },
          },
          practicalApplication: { type: 'STRING' },
          historicalSourceNote: { type: 'STRING' },
          apologeticSourceNote: { type: 'STRING' },
        },
        required: [
          'id',
          'title',
          'summary',
          'passageLabels',
          'background',
          'historicalSources',
          'archaeologicalEvidence',
          'theologicalImplications',
          'scholarlyDebate',
          'practicalApplication',
          'historicalSourceNote',
          'apologeticSourceNote',
        ],
      },
    },
  },
  required: ['items'],
};

function parseCliArgs(argv) {
  const args = {
    tier: 'all',
    limit: 0,
    concurrency: 8,
    batchSize: 25,
    assembleOnly: false,
    pilot: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--assemble-only') args.assembleOnly = true;
    else if (token === '--pilot') args.pilot = true;
    else if (token === '--tier' && argv[i + 1]) args.tier = argv[++i];
    else if (token === '--limit' && argv[i + 1]) args.limit = Number(argv[++i]) || 0;
    else if (token === '--concurrency' && argv[i + 1]) args.concurrency = Math.max(1, Number(argv[++i]) || 8);
    else if (token === '--batch-size' && argv[i + 1]) args.batchSize = Math.max(1, Math.min(40, Number(argv[++i]) || 25));
  }
  return args;
}

function getBibleHubSlug(enName) {
  if (enName === 'Song of Solomon') return 'songs';
  return enName.toLowerCase().replace(/\s+/g, '_');
}

function getFirstVerse(verseStr) {
  const match = String(verseStr || '1').match(/\d+/);
  return match ? match[0] : '1';
}

function isTruncatedOrGenericTitle(title) {
  const t = String(title || '').trim();
  if (/^[^:]{3,35}:\s.+\u2026\s*\([^)]+\)$/.test(t)) return true;
  if (/\bem\s+(?:[123]\s+)?[A-ZÀ-Ú][a-zà-ú]+(?:\s+[a-zà-ú]+)*\s+\d+:\d+/.test(t)) return true;
  return false;
}

function isGenericSummary(summary) {
  const s = String(summary || '').trim();
  if (!s) return true;
  return UNREVIEWED_SUMMARY_PREFIXES.some((p) => s.startsWith(p));
}

function isGenericPassageLabel(label) {
  const l = String(label || '').trim();
  return !l || /^Texto B[íi]blico\b/i.test(l) || /^Relato [A-Z]$/.test(l);
}

function classifyEntry(entry) {
  if (entry.historicalContext && entry.apologeticPerspective) {
    return 'A';
  }
  if (!entry.id.startsWith('bibviz-') && !entry.id.startsWith('sab-')) {
    return 'B';
  }
  if (entry.id.startsWith('bibviz-')) {
    return 'C';
  }
  return 'D';
}

function buildDeterministicUrls(entry, booksById) {
  const first = entry.passages[0];
  const book = first ? booksById[first.bookId] : undefined;
  const enBook = book?.enName || 'Genesis';
  const chapter = first?.chapter || 1;
  const firstVerse = getFirstVerse(first?.verse);
  const slug = getBibleHubSlug(enBook);
  const enRef = `${enBook} ${chapter}:${firstVerse}`;
  const topicKeyword = (entry.tags[1] || entry.tags[0] || entry.category || 'biblical studies')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim();

  const bibleHubUrl = `https://biblehub.com/commentaries/${slug}/${chapter}-${firstVerse}.htm`;
  const stepBibleUrl = `https://www.stepbible.org/?q=${encodeURIComponent(`version=ESV|reference=${enRef}`)}`;
  const bibleOdysseyUrl = `https://www.bibleodyssey.org/?s=${encodeURIComponent(`${enBook} ${topicKeyword}`)}`;
  const gotQuestionsUrl = `https://www.gotquestions.org/search.php?q=${encodeURIComponent(enRef)}`;
  const theTorahUrl = `https://www.thetorah.com/search?q=${encodeURIComponent(`${enBook} ${chapter}`)}`;

  const isPentateuch = first ? PENTATEUCH_IDS.has(first.bookId) : false;
  return {
    historicalOrg: isPentateuch ? 'TheTorah.com' : 'Bible Odyssey — Society of Biblical Literature',
    historicalUrl: isPentateuch ? theTorahUrl : bibleOdysseyUrl,
    secondaryHistoricalOrg: 'STEP Bible — Léxico Hebraico/Grego',
    secondaryHistoricalUrl: stepBibleUrl,
    apologeticOrg: 'BibleHub — Comentários Bíblicos',
    apologeticUrl: bibleHubUrl,
    secondaryApologeticOrg: 'GotQuestions.org',
    secondaryApologeticUrl: gotQuestionsUrl,
  };
}

function buildPromptForBatch(entriesBatch, booksById) {
  const payload = entriesBatch.map((entry) => {
    const group = classifyEntry(entry);
    const needsTitle = group === 'D' && isTruncatedOrGenericTitle(entry.title);
    const needsSummary = group === 'C' || group === 'D' || isGenericSummary(entry.summary);
    const needsLabels = entry.passages.some((p) => isGenericPassageLabel(p.label));
    const missingHist = !entry.historicalContext;
    const missingApol = !entry.apologeticPerspective;
    const missingDebate = !entry.apologeticPerspective?.scholarlyDebate?.length;
    const missingPractical = !entry.apologeticPerspective?.practicalApplication;
    const missingArch = !entry.historicalContext?.archaeologicalEvidence;
    const hasUnverifiedSources = Boolean(
      entry.contextSources?.some((s) => s.note.includes('não foi verificada nesta sessão'))
    );

    const urls = buildDeterministicUrls(entry, booksById);
    return {
      id: entry.id,
      group,
      category: entry.category,
      currentTitle: entry.title,
      needsTitleRewrite: needsTitle,
      needsSummary,
      needsPassageLabels: needsLabels,
      requiredPassageLabelsCount: entry.passages.length,
      needsFullContext: missingHist || missingApol,
      needsSubfieldsOnly: !missingHist && !missingApol,
      needsDebate: missingDebate,
      needsPractical: missingPractical,
      needsArchaeology: missingArch,
      hasUnverifiedSources,
      historicalPortal: urls.historicalOrg,
      apologeticPortal: urls.apologeticOrg,
      tags: entry.tags,
      existingSummary: needsSummary ? undefined : entry.summary,
      passages: entry.passages.map((p) => {
        const b = booksById[p.bookId];
        return {
          ref: p.ref,
          currentLabel: p.label,
          book: b?.name || p.bookId,
          testament: b?.testament || '',
          corpus: b?.group || '',
          text: String(p.text || '').slice(0, 520),
        };
      }),
    };
  });

  const systemInstruction = `Você é um editor acadêmico de estudos bíblicos escrevendo em português brasileiro (PT-BR) rigoroso, claro e equilibrado para o catálogo "Cânon Crítico".
Seu trabalho é enriquecer entradas analíticas sobre passagens bíblicas sem usar frases genéricas, chavões repetitivos ou invenção de bibliografia.

REGRAS EDITORIAIS ESTRITAS:
1. Retorne EXATAMENTE um objeto JSON {"items": [...]} com um item para cada entrada recebida, mantendo o mesmo "id" na mesma ordem.
2. NUNCA use expressões de catálogo importado como "Skeptic's Annotated Bible", "Skeptic’s Annotated Bible", "Passagem indexada pelo", "Passagem catalogada pelo", "Passagens paralelas catalogadas no índice" ou "não foi verificada nesta sessão".
3. TÍTULO ("title"):
   - Se "needsTitleRewrite" for true: reescreva em um título descritivo conciso (35 a 110 caracteres) especificando o fato/questão do texto e terminando com a referência abreviada entre parênteses, ex.: "O assassinato de Abel por Caim no campo (Gn 4:8)". NUNCA use reticências "…" nem o formato genérico "Tema em Livro Cap:Ver".
   - Se "needsTitleRewrite" for false: repita exatamente "currentTitle".
4. RESUMO ("summary"):
   - Se "needsSummary" for true: escreva 1 a 2 frases objetivas (80 a 260 caracteres) explicando a tensão textual, questão histórica, científica, ética ou literária específica dos versículos citados.
   - Se "needsSummary" for false: repita "existingSummary".
5. RÓTULOS DE PASSAGEM ("passageLabels"):
   - Deve ter EXATAMENTE "requiredPassageLabelsCount" elementos (o mesmo número de itens de "passages"). Se "requiredPassageLabelsCount" for 1, retorne array com exatamente 1 string.
   - Cada rótulo deve ter entre 5 e 55 caracteres e identificar especificamente o ponto ou agente da passagem (ex.: "Caim mata Abel no campo", "Versão de 2 Samuel — 700 carros", "Norma sobre trabalho no sábado"). NUNCA comece com "Texto Bíblico" nem use apenas "Relato A" / "Relato B".
   - Se "needsPassageLabels" for false, preserve os "currentLabel" originais.
6. CONTEXTO HISTÓRICO E LITERÁRIO ("background", "historicalSources", "archaeologicalEvidence"):
   - "background" (160 a 480 caracteres): analise o gênero literário, a datação ou contexto do Antigo Oriente Próximo / mundo greco-romano / judaísmo antigo, e o papel do trecho na narrativa ou código legal específico. Se "needsSubfieldsOnly" for true, pode retornar resumo curto de apoio (será preservado o original).
   - "historicalSources": lista com exatamente 2 objetos { "source", "note" } citando passagens paralelas, códigos antigos comparáveis (ex.: Hamurabi, Ugarit, LXX/Texto Massorético, Sinóticos) ou seções bíblicas reais, com nota específica de 40 a 180 caracteres.
   - "archaeologicalEvidence": quando houver paralelo arqueológico, epigráfico, de crítica textual ou histórico-material pertinente ao livro/episódio, descreva-o com sobriedade (80 a 260 caracteres); se o versículo for puramente teológico/poético sem evidência material direta, retorne "".
7. VISÃO APOLÓGÉTICA & DEBATE ("theologicalImplications", "scholarlyDebate", "practicalApplication"):
   - "theologicalImplications" (150 a 440 caracteres): apresente de forma justa as leituras confessionais, exegéticas ou de harmonização clássica (ex.: leitura fenomenológica, revelação progressiva, gênero poético/hiperbólico, contexto da aliança) deixando claro o que é interpretação teológica e o que é dado textual.
   - "scholarlyDebate": lista com exatamente 2 objetos { "author", "argument", "source" } representando 2 correntes interpretativas reais e bem identificadas (ex.: "Consenso histórico-crítico", "Exegese evangélica conservadora", "Tradição patrística / Agostinho", "Hermenêutica judaico-rabínica clássica"). O campo "source" DEVE corresponder ao corpus real da passagem (ex.: "Comentários histórico-críticos de [corpus da entrada]", "Teologia Sistemática e Apologética Clássica") — NUNCA use "Pentateuco" para livros fora do Pentateuco, e NUNCA invente títulos de artigos, datas ou nomes fictícios.
   - "practicalApplication" (80 a 260 caracteres): orientação hermenêutica prática sobre como ler o trecho comparando traduções, gênero literário e contexto imediato do capítulo.
8. NOTAS DE FONTES ("historicalSourceNote", "apologeticSourceNote"):
   - Cada uma com 45 a 160 caracteres em PT-BR específico ao tema da passagem, citando exatamente o portal informado em "historicalPortal" para a nota histórica e "apologeticPortal" para a nota apologética (não cite TheTorah para livros fora do Pentateuco).`;

  const userPrompt = `Processe o lote abaixo (${payload.length} entradas) e devolva JSON estritamente conforme o schema:\n${JSON.stringify(payload)}`;
  return { systemInstruction, userPrompt };
}

function validateGeneratedItem(item, entry) {
  const group = classifyEntry(entry);
  const needsTitle = group === 'D' && isTruncatedOrGenericTitle(entry.title);
  const needsSummary = group === 'C' || group === 'D' || isGenericSummary(entry.summary);
  const needsLabels = entry.passages.some((p) => isGenericPassageLabel(p.label));
  const missingFull = !entry.historicalContext || !entry.apologeticPerspective;

  const errors = [];
  if (!item || item.id !== entry.id) {
    return ['id mismatch'];
  }

  if (needsTitle) {
    const t = String(item.title || '').trim();
    if (t.length < 12 || t.length > 150) errors.push('title length');
    if (isTruncatedOrGenericTitle(t)) errors.push('title still generic/truncated');
  }

  if (needsSummary) {
    const s = String(item.summary || '').trim();
    if (s.length < 50) errors.push('summary too short');
    if (isGenericSummary(s)) errors.push('summary has boilerplate prefix');
    if (/Skeptic['’]s Annotated Bible|catalogada no índice/i.test(s)) {
      errors.push('summary mentions SAB boilerplate');
    }
  }

  if (needsLabels) {
    if (!Array.isArray(item.passageLabels) || item.passageLabels.length < entry.passages.length) {
      errors.push('passageLabels length mismatch');
    } else {
      if (item.passageLabels.length > entry.passages.length) {
        item.passageLabels = item.passageLabels.slice(0, entry.passages.length);
      }
      for (const lbl of item.passageLabels) {
        const clean = String(lbl || '').trim();
        if (clean.length < 3 || clean.length > 80 || isGenericPassageLabel(clean)) {
          errors.push(`invalid passageLabel: "${clean}"`);
        }
      }
    }
  }

  if (missingFull) {
    if (String(item.background || '').trim().length < 100) errors.push('background too short');
    if (!Array.isArray(item.historicalSources) || item.historicalSources.length < 1) {
      errors.push('historicalSources missing');
    } else {
      for (const hs of item.historicalSources) {
        if (String(hs.source || '').trim().length < 2 || String(hs.note || '').trim().length < 20) {
          errors.push('historicalSource item invalid');
        }
      }
    }
    if (String(item.theologicalImplications || '').trim().length < 90) {
      errors.push('theologicalImplications too short');
    }
  }

  if (!entry.apologeticPerspective?.scholarlyDebate?.length) {
    if (!Array.isArray(item.scholarlyDebate) || item.scholarlyDebate.length < 1) {
      errors.push('scholarlyDebate missing');
    } else {
      for (const d of item.scholarlyDebate) {
        if (
          String(d.author || '').trim().length < 3 ||
          String(d.argument || '').trim().length < 25 ||
          String(d.source || '').trim().length < 3
        ) {
          errors.push('scholarlyDebate item invalid');
        }
      }
    }
  }

  if (!entry.apologeticPerspective?.practicalApplication) {
    if (String(item.practicalApplication || '').trim().length < 40) {
      errors.push('practicalApplication too short');
    }
  }

  if (String(item.historicalSourceNote || '').trim().length < 20) {
    errors.push('historicalSourceNote too short');
  }
  if (String(item.apologeticSourceNote || '').trim().length < 20) {
    errors.push('apologeticSourceNote too short');
  }

  return errors;
}

async function callGeminiBatch(entriesBatch, booksById, apiKey, modelOffset = 0) {
  const { systemInstruction, userPrompt } = buildPromptForBatch(entriesBatch, booksById);
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      temperature: 0.35,
      maxOutputTokens: 16384,
    },
  });

  let lastErr = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const model = MODEL_POOL[(modelOffset + attempt) % MODEL_POOL.length];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 90000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.status === 429 || res.status === 503 || res.status === 500) {
        const errText = await res.text().catch(() => '');
        lastErr = new Error(`HTTP ${res.status} (${model}): ${errText.slice(0, 180)}`);
        const baseWait = res.status === 429 ? 2500 : 1200;
        const waitMs = Math.min(25000, baseWait * Math.pow(1.6, attempt)) + Math.random() * 800;
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} (${model}): ${errText.slice(0, 300)}`);
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error(`Empty response from ${model}`);
      }

      const parsed = JSON.parse(rawText);
      if (!Array.isArray(parsed?.items)) {
        throw new Error(`Missing items array from ${model}`);
      }
      return parsed.items;
    } catch (err) {
      lastErr = err;
      const waitMs = 1200 * (attempt + 1) + Math.random() * 600;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastErr || new Error('Gemini call failed after retries');
}

function loadCheckpointMap() {
  const map = new Map();
  if (!fsSync.existsSync(CHECKPOINT_PATH)) return map;
  const content = fsSync.readFileSync(CHECKPOINT_PATH, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const rec = JSON.parse(line);
      if (rec && rec.id) {
        map.set(rec.id, rec);
      }
    } catch {
      // Ignore partial line if crashed mid-write
    }
  }
  return map;
}

async function appendCheckpointRecords(records) {
  if (!records.length) return;
  const lines = records.map((r) => JSON.stringify(r)).join('\n') + '\n';
  await fs.appendFile(CHECKPOINT_PATH, lines, 'utf8');
}

function buildFinalContextSources(entry, generated, booksById) {
  const urls = buildDeterministicUrls(entry, booksById);
  const existing = entry.contextSources ?? [];
  const hasUnverified = existing.some((s) => s.note.includes('não foi verificada nesta sessão'));

  if (existing.length > 0 && !hasUnverified) {
    return existing;
  }

  if (existing.length > 0 && hasUnverified) {
    const cleaned = existing.map((s) => {
      if (!s.note.includes('não foi verificada nesta sessão')) return s;
      if (s.approach === 'historical') {
        return {
          organization: s.organization,
          approach: 'historical',
          url: urls.historicalUrl,
          note: generated.historicalSourceNote.trim(),
        };
      }
      return {
        organization: s.organization,
        approach: 'apologetic',
        url: s.organization.toLowerCase().includes('got')
          ? urls.secondaryApologeticUrl
          : urls.apologeticUrl,
        note: generated.apologeticSourceNote.trim(),
      };
    });
    return cleaned;
  }

  return [
    {
      organization: urls.historicalOrg,
      approach: 'historical',
      url: urls.historicalUrl,
      note: generated.historicalSourceNote.trim(),
    },
    {
      organization: urls.secondaryHistoricalOrg,
      approach: 'historical',
      url: urls.secondaryHistoricalUrl,
      note: `Consulta interlinear hebraico/grego para ${entry.passages.map((p) => p.ref).join(', ')} no STEP Bible.`,
    },
    {
      organization: urls.apologeticOrg,
      approach: 'apologetic',
      url: urls.apologeticUrl,
      note: generated.apologeticSourceNote.trim(),
    },
    {
      organization: urls.secondaryApologeticOrg,
      approach: 'apologetic',
      url: urls.secondaryApologeticUrl,
      note: `Pesquisa de respostas apologéticas conservadoras relacionadas a ${entry.passages[0]?.ref ?? entry.title}.`,
    },
  ];
}

function mergeEntryAndContext(entry, generated, booksById) {
  const group = classifyEntry(entry);
  const nextTitle =
    group === 'D' && isTruncatedOrGenericTitle(entry.title) && generated?.title
      ? generated.title.trim()
      : entry.title;

  const nextSummary =
    (group === 'C' || group === 'D' || isGenericSummary(entry.summary)) && generated?.summary
      ? generated.summary.trim()
      : entry.summary;

  const nextPassages = entry.passages.map((p, idx) => {
    const keepOriginal = !isGenericPassageLabel(p.label);
    const candidate = generated?.passageLabels?.[idx]?.trim();
    return {
      ...p,
      label: keepOriginal ? p.label : candidate || p.label,
    };
  });

  const existingHist = entry.historicalContext;
  const historicalContext = existingHist
    ? {
        passageRefs: existingHist.passageRefs ?? nextPassages.map((p) => p.ref),
        background: existingHist.background,
        historicalSources: existingHist.historicalSources,
        ...(existingHist.archaeologicalEvidence
          ? { archaeologicalEvidence: existingHist.archaeologicalEvidence }
          : generated?.archaeologicalEvidence?.trim()
            ? { archaeologicalEvidence: generated.archaeologicalEvidence.trim() }
            : {}),
      }
    : {
        passageRefs: nextPassages.map((p) => p.ref),
        background: generated.background.trim(),
        historicalSources: generated.historicalSources.map((hs) => ({
          source: hs.source.trim(),
          note: hs.note.trim(),
        })),
        ...(generated.archaeologicalEvidence?.trim()
          ? { archaeologicalEvidence: generated.archaeologicalEvidence.trim() }
          : {}),
      };

  const existingApol = entry.apologeticPerspective;
  const apologeticPerspective = existingApol
    ? {
        theologicalImplications: existingApol.theologicalImplications,
        scholarlyDebate:
          existingApol.scholarlyDebate?.length > 0
            ? existingApol.scholarlyDebate
            : generated.scholarlyDebate.map((d) => ({
                author: d.author.trim(),
                argument: d.argument.trim(),
                source: d.source.trim(),
              })),
        practicalApplication:
          existingApol.practicalApplication?.trim() || generated.practicalApplication.trim(),
      }
    : {
        theologicalImplications: generated.theologicalImplications.trim(),
        scholarlyDebate: generated.scholarlyDebate.map((d) => ({
          author: d.author.trim(),
          argument: d.argument.trim(),
          source: d.source.trim(),
        })),
        practicalApplication: generated.practicalApplication.trim(),
      };

  const contextSources = buildFinalContextSources(entry, generated, booksById);

  // Light entry for public/data/entries.json (context fields live in public/data/context/<bookId>.json)
  const lightEntry = {
    id: entry.id,
    title: nextTitle,
    category: entry.category,
    tags: entry.tags,
    summary: nextSummary,
    ...(entry.contextNote ? { contextNote: entry.contextNote } : {}),
    ...(entry.sabUrl ? { sabUrl: entry.sabUrl } : {}),
    passages: nextPassages,
  };

  const shardKey = nextPassages[0]?.bookId || 'misc';
  const contextPayload = {
    historicalContext,
    apologeticPerspective,
    contextSources,
  };

  return { lightEntry, shardKey, contextPayload };
}

async function processWithFallback(batch, booksById, apiKey, workerIndex) {
  let items;
  try {
    items = await callGeminiBatch(batch, booksById, apiKey, workerIndex);
  } catch (err) {
    if (batch.length > 1) {
      const mid = Math.ceil(batch.length / 2);
      const left = await processWithFallback(batch.slice(0, mid), booksById, apiKey, workerIndex);
      const right = await processWithFallback(batch.slice(mid), booksById, apiKey, workerIndex + 1);
      return [...left, ...right];
    }
    console.error(`[FAIL-SINGLE] ${batch[0].id}: ${err.message}`);
    return [];
  }

  const byId = new Map();
  for (const it of items) {
    if (it && it.id) byId.set(it.id, it);
  }

  const validRecords = [];
  const invalidEntries = [];
  for (const entry of batch) {
    const item = byId.get(entry.id);
    const errs = validateGeneratedItem(item, entry);
    if (errs.length === 0) {
      validRecords.push(item);
    } else {
      invalidEntries.push({ entry, errs });
    }
  }

  if (invalidEntries.length > 0 && batch.length > 1) {
    const retryEntries = invalidEntries.map((x) => x.entry);
    // Split failed items into smaller chunks for high success rate
    const chunkSize = retryEntries.length > 6 ? 5 : 1;
    for (let i = 0; i < retryEntries.length; i += chunkSize) {
      const sub = retryEntries.slice(i, i + chunkSize);
      const recovered = await processWithFallback(sub, booksById, apiKey, workerIndex + 2);
      validRecords.push(...recovered);
    }
  } else if (invalidEntries.length > 0 && batch.length === 1) {
    // One single-item retry with different model
    try {
      const retryItems = await callGeminiBatch(batch, booksById, apiKey, workerIndex + 1);
      const item = retryItems.find((x) => x?.id === batch[0].id);
      const errs = validateGeneratedItem(item, batch[0]);
      if (errs.length === 0) {
        validRecords.push(item);
      } else {
        console.error(`[INVALID-SINGLE] ${batch[0].id}: ${errs.join('; ')}`);
      }
    } catch (err) {
      console.error(`[RETRY-FAIL] ${batch[0].id}: ${err.message}`);
    }
  }

  return validRecords;
}

async function assembleOutputs(baseEntries, booksById, checkpointMap) {
  const lightEntries = [];
  const shards = new Map();
  let missingCount = 0;

  for (const entry of baseEntries) {
    const gen = checkpointMap.get(entry.id);
    if (!gen) {
      missingCount++;
      lightEntries.push(entry);
      continue;
    }
    const { lightEntry, shardKey, contextPayload } = mergeEntryAndContext(entry, gen, booksById);
    lightEntries.push(lightEntry);
    if (!shards.has(shardKey)) shards.set(shardKey, {});
    shards.get(shardKey)[entry.id] = contextPayload;
  }

  await fs.mkdir(CONTEXT_DIR, { recursive: true });
  await fs.writeFile(ENTRIES_PATH, JSON.stringify(lightEntries), 'utf8');

  for (const [shardKey, mapObj] of shards.entries()) {
    const shardPath = path.join(CONTEXT_DIR, `${shardKey}.json`);
    await fs.writeFile(shardPath, JSON.stringify(mapObj), 'utf8');
  }

  const entriesStat = await fs.stat(ENTRIES_PATH);
  console.log(
    `Assembled ${lightEntries.length} entries (${missingCount} missing from checkpoint) into public/data/entries.json (${(
      entriesStat.size /
      1024 /
      1024
    ).toFixed(2)} MB) and ${shards.size} context shards in public/data/context/.`
  );
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const apiKey = process.env.GEMINI_API_KEY;
  if (!args.assembleOnly && !apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is required.');
  }

  if (!fsSync.existsSync(BACKUP_PATH)) {
    console.log('Creating safe backup at scripts/.entries.backup.json...');
    await fs.copyFile(ENTRIES_PATH, BACKUP_PATH);
  }

  const [baseEntries, books] = await Promise.all([
    fs.readFile(BACKUP_PATH, 'utf8').then(JSON.parse),
    fs.readFile(BOOKS_PATH, 'utf8').then(JSON.parse),
  ]);
  const booksById = Object.fromEntries(books.map((b) => [b.id, b]));
  const checkpointMap = loadCheckpointMap();

  console.log(`Loaded ${baseEntries.length} base entries. Checkpoint already has ${checkpointMap.size} completed.`);

  if (args.assembleOnly) {
    await assembleOutputs(baseEntries, booksById, checkpointMap);
    return;
  }

  let pending = baseEntries.filter((e) => !checkpointMap.has(e.id));

  if (args.tier !== 'all') {
    const tierUpper = args.tier.toUpperCase();
    pending = pending.filter((e) => classifyEntry(e) === tierUpper);
  }

  if (args.pilot) {
    // Representative sample covering Groups A, B, C, D and all 5 categories
    const sample = [];
    const pick = (pred, count) => {
      for (const e of pending) {
        if (sample.length >= 40) break;
        if (pred(e) && !sample.some((x) => x.id === e.id)) {
          sample.push(e);
          if (--count <= 0) break;
        }
      }
    };
    pick((e) => classifyEntry(e) === 'A', 5);
    pick((e) => classifyEntry(e) === 'B' && e.category === 'ciencia', 3);
    pick((e) => classifyEntry(e) === 'B' && e.category === 'violencia', 3);
    pick((e) => classifyEntry(e) === 'B' && e.category === 'mulheres', 2);
    pick((e) => classifyEntry(e) === 'B' && e.category === 'outros', 2);
    pick((e) => classifyEntry(e) === 'C', 8);
    pick((e) => classifyEntry(e) === 'D' && e.category === 'ciencia', 4);
    pick((e) => classifyEntry(e) === 'D' && e.category === 'violencia', 5);
    pick((e) => classifyEntry(e) === 'D' && e.category === 'mulheres', 4);
    pick((e) => classifyEntry(e) === 'D' && e.category === 'outros', 4);
    pending = sample;
  } else if (args.limit > 0) {
    pending = pending.slice(0, args.limit);
  }

  if (pending.length === 0) {
    console.log('No pending entries to process.');
    return;
  }

  // Sort pending by group (A, B, C, D) and then by bookId for coherent batching
  const groupOrder = { A: 0, B: 1, C: 2, D: 3 };
  pending.sort((a, b) => {
    const ga = groupOrder[classifyEntry(a)];
    const gb = groupOrder[classifyEntry(b)];
    if (ga !== gb) return ga - gb;
    const ba = a.passages[0]?.bookId || '';
    const bb = b.passages[0]?.bookId || '';
    return ba.localeCompare(bb);
  });

  // Build batches respecting group boundaries when possible
  const batches = [];
  let currentBatch = [];
  let currentKey = '';
  for (const e of pending) {
    const g = classifyEntry(e);
    const bKey = g === 'D' ? `${g}:${e.passages[0]?.bookId || ''}` : g;
    if (currentBatch.length >= args.batchSize || (bKey !== currentKey && currentBatch.length >= 10)) {
      batches.push(currentBatch);
      currentBatch = [];
    }
    currentKey = bKey;
    currentBatch.push(e);
  }
  if (currentBatch.length > 0) batches.push(currentBatch);

  console.log(
    `Processing ${pending.length} pending entries in ${batches.length} batches (batchSize<=${args.batchSize}, concurrency=${args.concurrency})...`
  );

  const startedAt = Date.now();
  let nextBatchIdx = 0;
  let completedBatches = 0;
  let newlySaved = 0;
  let writeLock = Promise.resolve();

  const queueAppend = (records) => {
    writeLock = writeLock.then(() => appendCheckpointRecords(records));
    return writeLock;
  };

  const worker = async (workerId) => {
    while (true) {
      const idx = nextBatchIdx++;
      if (idx >= batches.length) break;
      const batch = batches[idx];
      const valid = await processWithFallback(batch, booksById, apiKey, workerId);
      if (valid.length > 0) {
        for (const rec of valid) checkpointMap.set(rec.id, rec);
        await queueAppend(valid);
        newlySaved += valid.length;
      }
      completedBatches++;
      if (completedBatches % 10 === 0 || completedBatches === batches.length) {
        const elapsedSec = Math.max(1, (Date.now() - startedAt) / 1000);
        const ratePerMin = ((newlySaved / elapsedSec) * 60).toFixed(0);
        const remaining = pending.length - newlySaved;
        const etaMin = newlySaved > 0 ? (remaining / ((newlySaved / elapsedSec) * 60)).toFixed(1) : '?';
        console.log(
          `[Progress] Batches ${completedBatches}/${batches.length} | Saved +${newlySaved}/${pending.length} (Total checkpoint: ${checkpointMap.size}/${baseEntries.length}) | ${ratePerMin} entries/min | ETA ~${etaMin} min`
        );
      }
    }
  };

  const workers = Array.from({ length: Math.min(args.concurrency, batches.length) }, (_, i) => worker(i));
  await Promise.all(workers);
  await writeLock;

  console.log(`Done! Newly saved: ${newlySaved}. Total in checkpoint: ${checkpointMap.size}/${baseEntries.length}.`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
