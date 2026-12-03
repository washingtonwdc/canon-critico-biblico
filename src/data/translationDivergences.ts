import type { AnnotationEntry } from '../types/bible';
import type { BibleVersionId } from '../utils/bibleVersions';

export interface TranslationDivergence {
  id: string;
  bookId: string;
  chapter: number;
  verse: string;
  title: string;
  note: string;
  recommendedVersions: [BibleVersionId, BibleVersionId];
}

interface InternalDivergenceEntry extends TranslationDivergence {
  alternateMatches?: ReadonlyArray<{
    bookId: string;
    chapter: number;
    verse: string;
  }>;
}

const INTERNAL_DIVERGENCES: readonly InternalDivergenceEntry[] = [
  {
    id: '2sa-8-4-cavaleiros',
    bookId: '2sa',
    chapter: 8,
    verse: '4',
    title: '700 vs. 1.700 cavaleiros (e 7.000 em 1Cr 18:4)',
    note: 'O Texto Massorético de 2Sm 8:4 registra "mil e setecentos cavaleiros" (seguido pela ACF e ARA), enquanto a Septuaginta e um manuscrito de Qumran (4QSamᵃ) trazem "mil carros e sete mil cavaleiros" — harmonizando com 1Cr 18:4. Algumas traduções modernas como a NVI adotam "mil carros de guerra e sete mil cavaleiros" com nota de rodapé indicando o MT.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: '2sa-24-13-anos-fome',
    bookId: '2sa',
    chapter: 24,
    verse: '13',
    title: 'Sete anos vs. três anos de fome (MT vs. LXX)',
    note: 'O Texto Massorético traz "sete anos de fome" (ACF, ARA, ARC), em tensão com "três anos" em 1Cr 21:12. Já a Septuaginta lê "três anos" em 2Sm 24:13, leitura adotada diretamente por traduções como a NVI e a NVT para resolver a divergência numérica.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: '1jn-5-7-comma-johanneum',
    bookId: '1jn',
    chapter: 5,
    verse: '7',
    title: 'Comma Johanneum (as três testemunhas celestiais)',
    note: 'A cláusula trinitária explícita ("o Pai, a Palavra e o Espírito Santo; e estes três são um") aparece no Textus Receptus e na Vulgata tardia (mantida na ACF e na ARC), mas está ausente em todos os manuscritos gregos anteriores ao século XIV, sendo omitida pela NVI, ARA, NAA, NVT e NTLH.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'mrk-16-9-20-final-longo',
    bookId: 'mrk',
    chapter: 16,
    verse: '9-20',
    title: 'Final longo de Marcos (Mc 16:9–20)',
    note: 'Os dois códices unciais mais antigos (Sinaítico e Vaticano) encerram o Evangelho em Mc 16:8. O final longo (vv. 9–20) consta em manuscritos posteriores e no Textus Receptus (impresso sem ressalvas na ACF), enquanto NVI, NAA e ARA o separam com colchetes ou nota crítica alertando sobre sua ausência nos manuscritos mais antigos.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'jhn-8-1-11-pericope-adultera',
    bookId: 'jhn',
    chapter: 8,
    verse: '1-11',
    title: 'Perícope da Adúltera (Jo 7:53–8:11)',
    note: 'O episódio da mulher pega em adultério não consta nos papiros P66 e P75 nem nos códices Sinaítico e Vaticano, aparecendo em locais distintos em manuscritos tardios. A ACF o traz integrado normalmente ao texto, ao passo que a NVI, ARA e NAA o delimitam entre colchetes com nota crítica.',
    recommendedVersions: ['acf', 'nvi'],
    alternateMatches: [{ bookId: 'jhn', chapter: 7, verse: '53' }],
  },
  {
    id: 'act-8-37-confissao-eunuco',
    bookId: 'act',
    chapter: 8,
    verse: '37',
    title: 'Confissão batismal do eunuco etíope (At 8:37)',
    note: 'O versículo com a profissão de fé ("Creio que Jesus Cristo é o Filho de Deus") figura no Textus Receptus (ACF, ARC) e em manuscritos da tradição ocidental, mas falta nos manuscritos alexandrinos mais antigos — razão pela qual NVI, NAA e NVT o omitem do corpo principal e o deslocam para nota de rodapé.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'mat-17-21-oracao-jejum',
    bookId: 'mat',
    chapter: 17,
    verse: '21',
    title: 'Acréscimo sobre oração e jejum (Mt 17:21)',
    note: 'Presente na tradição bizantina e no Textus Receptus (ACF, ARC) por provável assimilação de Mc 9:29, este versículo não aparece nos manuscritos gregos mais antigos (Sinaítico, Vaticano). Traduções baseadas no texto crítico (NVI, NAA, NVT) pulam do v. 20 para o v. 22 ou colocam o trecho entre colchetes.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'deu-32-8-filhos-de-deus',
    bookId: 'deu',
    chapter: 32,
    verse: '8',
    title: 'Filhos de Israel (MT) vs. filhos de Deus (Qumran/LXX)',
    note: 'O Texto Massorético lê "conforme o número dos filhos de Israel" (ACF, ARA, ARC), enquanto um fragmento de Qumran (4QDeutʲ) traz "filhos de Deus" (bene elohim) e a Septuaginta lê "anjos de Deus". A NVI, NAA e NVT seguem a leitura mais antiga de Qumran/LXX ou a registram em destaque.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'isa-7-14-almah-virgem',
    bookId: 'isa',
    chapter: 7,
    verse: '14',
    title: 'Jovem (almah, hebraico) vs. virgem (parthenos, LXX)',
    note: 'O hebraico almah designa uma mulher jovem em idade de casar, sem especificar tecnicamente virgindade; já a Septuaginta traduziu o termo por parthenos ("virgem"), citado em Mt 1:23. Em português, ACF, ARA e NVI mantêm "virgem", enquanto versões dinâmicas ou notas exegéticas (como NTLH e rodapés da NVI/NAA) apontam o sentido hebraico "jovem".',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'psa-22-16-traspassaram-leao',
    bookId: 'psa',
    chapter: 22,
    verse: '16',
    title: '"Traspassaram" (LXX/Qumran) vs. "como um leão" (MT)',
    note: 'O Texto Massorético traz kaʾari ("como um leão [estão junto às] minhas mãos e pés"), enquanto a Septuaginta e um manuscrito de Nahal Hever (5/6HevPs) apoiam o verbo "cavaram/perfuraram" (kaʾaru). As traduções cristãs em português (ACF, NVI, ARA) majoritariamente adotam "traspassaram/perfuraram", divergindo da leitura massorética literal.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: '1ti-3-16-deus-aquele',
    bookId: '1ti',
    chapter: 3,
    verse: '16',
    title: '"Deus se manifestou" (TR) vs. "Aquele que foi manifestado" (Crítico)',
    note: 'Em escrita uncial grega, a abreviatura de "Deus" (ΘΣ) difere da forma pronominal "Aquele que" (ΟΣ) por um único traço horizontal. O Textus Receptus lê "Deus" (ACF, ARC), enquanto os códices mais antigos (Sinaítico original, Alexandrino) sustentam "Aquele que", seguido pela NVI, ARA, NAA e NVT.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: 'gen-4-8-caim-abel-campo',
    bookId: 'gen',
    chapter: 4,
    verse: '8',
    title: 'Fala omitida de Caim a Abel ("Vamos ao campo")',
    note: 'O Texto Massorético diz literalmente "E falou Caim com Abel, seu irmão", sem registrar o conteúdo da fala (refletido na ACF). Já o Pentateuco Samaritano, a Septuaginta, a Peshitta e a Vulgata preservam o convite "Vamos ao campo", restaurado no texto da NVI, NAA, NVT e NTLH.',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: '1sa-13-1-idade-reinado-saul',
    bookId: '1sa',
    chapter: 13,
    verse: '1',
    title: 'Lacuna textual sobre a idade e duração do reinado de Saul',
    note: 'O versículo hebraico está corrompido no Texto Massorético ("Saul era filho de [?] anos quando começou a reinar, e reinou dois anos sobre Israel"). Traduções divergem drasticamente: a ACF verte "reinou um ano... e no segundo ano", enquanto a NVI supre "trinta anos" e "quarenta e dois anos" (com base em manuscritos gregos tardios e At 13:21).',
    recommendedVersions: ['acf', 'nvi'],
  },
  {
    id: '2ch-22-2-idade-acazias',
    bookId: '2ch',
    chapter: 22,
    verse: '2',
    title: '42 anos (MT) vs. 22 anos de idade de Acazias (LXX/Siríaca)',
    note: 'O Texto Massorético afirma que Acazias tinha "quarenta e dois anos" ao subir ao trono (ACF, ARA, ARC) — idade maior que a do próprio pai, Jeorão (falecido aos 40 anos, 2Cr 21:20). Alguns manuscritos da Septuaginta e a versão siríaca trazem "vinte e dois anos" (concordando com 2Rs 8:26), leitura adotada diretamente pela NVI e pela NVT.',
    recommendedVersions: ['acf', 'nvi'],
  },
];

export const TRANSLATION_DIVERGENCES: readonly TranslationDivergence[] =
  INTERNAL_DIVERGENCES.map(({ alternateMatches: _ignored, ...item }) => item);

interface VerseRange {
  start: number;
  end: number;
}

function parseVerseRanges(spec: string): VerseRange[] {
  const ranges: VerseRange[] = [];
  const parts = String(spec).split(/[,;]/);
  for (const part of parts) {
    const match = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?/);
    if (!match) continue;
    const start = Number.parseInt(match[1], 10);
    const end = match[2] ? Number.parseInt(match[2], 10) : start;
    if (!Number.isNaN(start) && !Number.isNaN(end)) {
      ranges.push({ start: Math.min(start, end), end: Math.max(start, end) });
    }
  }
  return ranges;
}

function versesOverlap(specA: string, specB: string): boolean {
  const rangesA = parseVerseRanges(specA);
  const rangesB = parseVerseRanges(specB);
  if (rangesA.length === 0 || rangesB.length === 0) {
    return specA.trim() === specB.trim();
  }
  return rangesA.some((a) =>
    rangesB.some((b) => a.start <= b.end && b.start <= a.end)
  );
}

function matchesRef(
  passage: { bookId: string; chapter: number; verse: string },
  target: { bookId: string; chapter: number; verse: string }
): boolean {
  return (
    passage.bookId.toLowerCase() === target.bookId.toLowerCase() &&
    passage.chapter === target.chapter &&
    versesOverlap(passage.verse, target.verse)
  );
}

export function getTranslationDivergenceForEntry(
  entry: AnnotationEntry
): TranslationDivergence | null {
  for (const passage of entry.passages) {
    for (let i = 0; i < INTERNAL_DIVERGENCES.length; i++) {
      const candidate = INTERNAL_DIVERGENCES[i];
      if (matchesRef(passage, candidate)) {
        return TRANSLATION_DIVERGENCES[i];
      }
      if (
        candidate.alternateMatches?.some((alt) => matchesRef(passage, alt))
      ) {
        return TRANSLATION_DIVERGENCES[i];
      }
    }
  }
  return null;
}
