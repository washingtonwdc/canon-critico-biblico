import type { AnnotationEntry } from '../types/bible';

export type TensionType = 'numerica' | 'narrativa' | 'teologica' | 'textual';

export interface TensionMeta {
  id: TensionType;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  bgSubtle: string;
  borderSubtle: string;
}

export const TENSION_TYPES: Record<TensionType, TensionMeta> = {
  numerica: {
    id: 'numerica',
    label: 'Numérica / Cronológica',
    shortLabel: 'Numérica',
    description:
      'Divergências em quantidades, idades, durações, horários, genealogias ou sequência temporal de eventos.',
    color: '#56b4e9',
    bgSubtle: 'rgba(86, 180, 233, 0.13)',
    borderSubtle: 'rgba(86, 180, 233, 0.34)',
  },
  narrativa: {
    id: 'narrativa',
    label: 'Narrativa / Factual',
    shortLabel: 'Narrativa',
    description:
      'Diferenças em personagens, locais, ações, falas ou circunstâncias factuais entre relatos paralelos.',
    color: '#e5a93c',
    bgSubtle: 'rgba(229, 169, 60, 0.13)',
    borderSubtle: 'rgba(229, 169, 60, 0.34)',
  },
  teologica: {
    id: 'teologica',
    label: 'Teológica / Ética',
    shortLabel: 'Teológica',
    description:
      'Tensões sobre atributos divinos, salvação, lei, moralidade, adoração ou preceitos éticos entre livros.',
    color: '#b388eb',
    bgSubtle: 'rgba(179, 136, 235, 0.13)',
    borderSubtle: 'rgba(179, 136, 235, 0.34)',
  },
  textual: {
    id: 'textual',
    label: 'Variante Textual / Manuscrito',
    shortLabel: 'Textual',
    description:
      'Discrepâncias ligadas à transmissão manuscrita, diferenças entre Texto Massorético, Septuaginta ou traduções.',
    color: '#4ecdc4',
    bgSubtle: 'rgba(78, 205, 196, 0.13)',
    borderSubtle: 'rgba(78, 205, 196, 0.34)',
  },
};

export const TENSION_LIST: TensionMeta[] = [
  TENSION_TYPES.numerica,
  TENSION_TYPES.narrativa,
  TENSION_TYPES.teologica,
  TENSION_TYPES.textual,
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const TEXTUAL_PATTERN =
  /\b(manuscrito|manuscritos|septuaginta|lxx|massoretico|massoretica|traducao|traducoes|acf|nvi|copista|copistas|escriba|escribas|variante|variantes|codice|interpolacao|pericope|texto hebraico|texto grego|vulgata)\b/;

const NUMERICA_PATTERN =
  /\b(quantos|quantas|quanto tempo|anos|ano|dias|dia|horas|hora|horario|numero|numeros|idade|geracoes|geracao|quando|duracao|capacidade|altura|talentos|cronologia|cronologico|sexto|setimo|primogenito|pares|cem|mil|quarenta|setenta|doze|tres|sete)\b/;

const TEOLOGICA_PATTERN =
  /\b(deus|pecado|pecados|pecam|fe|obras|salvacao|salvo|salvos|lei|mandamento|mandamentos|arrepende|arrependimento|justo|justos|justificado|tentado|tenta|sabado|amar|ama|odiar|odeia|mal|ira|misericordia|perdoa|perdao|temer|medo|inferno|ceu|oracao|orar|sacrificio|sacrificios|holocausto|paz|espada|honrar|culpa|onipotencia|onisciencia|mente|mentir|mentiroso|matar|adulterio|adulteros|casamento|incesto|imagens|idolo|idolos|incredulos|juramento|vinganca|divino|eterno|eterna|alma|espirito)\b/;

export function classifyTension(entry: AnnotationEntry): TensionMeta | null {
  if (entry.category !== 'contradicoes') {
    return null;
  }

  const passageLabels = entry.passages.map((p) => p.label).join(' ');
  const passageRefs = entry.passages.map((p) => p.ref).join(' ');
  const primaryCorpus = normalizeText(
    [entry.title, entry.summary, entry.tags.join(' '), passageLabels].join(' '),
  );
  const extendedCorpus = normalizeText(
    [primaryCorpus, entry.contextNote ?? '', passageRefs].join(' '),
  );

  if (TEXTUAL_PATTERN.test(extendedCorpus)) {
    return TENSION_TYPES.textual;
  }

  if (NUMERICA_PATTERN.test(primaryCorpus)) {
    return TENSION_TYPES.numerica;
  }

  if (TEOLOGICA_PATTERN.test(primaryCorpus)) {
    return TENSION_TYPES.teologica;
  }

  return TENSION_TYPES.narrativa;
}
