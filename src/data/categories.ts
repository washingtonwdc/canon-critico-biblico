import type { CategoryId, CategoryMeta } from '../types/bible';

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  contradicoes: {
    id: 'contradicoes',
    label: 'Contradições',
    shortLabel: 'Contradições',
    description:
      'Passagens que apresentam relatos divergentes, números incompatíveis ou instruções teológicas opostas entre si.',
    color: '#e5a93c',
    bgSubtle: 'rgba(229, 169, 60, 0.13)',
    borderSubtle: 'rgba(229, 169, 60, 0.34)',
  },
  ciencia: {
    id: 'ciencia',
    label: 'Ciência e História',
    shortLabel: 'Ciência/História',
    description:
      'Afirmações cosmológicas, biológicas, matemáticas ou históricas em conflito com o conhecimento científico e arqueológico.',
    color: '#56b4e9',
    bgSubtle: 'rgba(86, 180, 233, 0.13)',
    borderSubtle: 'rgba(86, 180, 233, 0.34)',
  },
  violencia: {
    id: 'violencia',
    label: 'Violência',
    shortLabel: 'Violência',
    description:
      'Relatos de guerras de extermínio, punições capitais, pragas, sacrifícios humanos e atos de crueldade endossados no texto.',
    color: '#e05d6f',
    bgSubtle: 'rgba(224, 93, 111, 0.13)',
    borderSubtle: 'rgba(224, 93, 111, 0.34)',
  },
  mulheres: {
    id: 'mulheres',
    label: 'Mulheres',
    shortLabel: 'Mulheres',
    description:
      'Leis patriarcais, restrições à fala e liderança feminina, poligamia, submissão e tratamento desigual das mulheres.',
    color: '#b388eb',
    bgSubtle: 'rgba(179, 136, 235, 0.13)',
    borderSubtle: 'rgba(179, 136, 235, 0.34)',
  },
  outros: {
    id: 'outros',
    label: 'Outros Temas',
    shortLabel: 'Outros',
    description:
      'Escravidão, intolerância religiosa, sexualidade e narrativas sobrenaturais literais indexadas pelo SAB.',
    color: '#4ecdc4',
    bgSubtle: 'rgba(78, 205, 196, 0.13)',
    borderSubtle: 'rgba(78, 205, 196, 0.34)',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORIES.contradicoes,
  CATEGORIES.ciencia,
  CATEGORIES.violencia,
  CATEGORIES.mulheres,
  CATEGORIES.outros,
];
