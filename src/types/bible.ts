export type Testament = 'AT' | 'NT';

export type CategoryId =
  | 'contradicoes'
  | 'ciencia'
  | 'violencia'
  | 'mulheres'
  | 'outros';

export type BibleTranslation = 'nvi' | 'acf' | 'parallel';

export type SortMode = 'canonical' | 'passages' | 'random';

export interface BookStats {
  ciencia: number;
  violencia: number;
  mulheres: number;
  outros: number;
}

export interface Book {
  id: string;
  order: number;
  name: string;
  enName: string;
  abbrev: string;
  chapters: number;
  testament: Testament;
  group: string;
  sabStats: BookStats;
}

export interface Passage {
  label: string;
  ref: string;
  bookId: string;
  chapter: number;
  verse: string;
  text: string;
  textAlt?: string;
}

export interface HistoricalSource {
  source: string;
  note: string;
  url?: string;
}

export interface ContextSource {
  organization: string;
  approach: 'historical' | 'apologetic';
  url: string;
  note: string;
}

export interface ScholarlyDebateViewpoint {
  author: string;
  argument: string;
  source: string;
}

export interface HistoricalContext {
  passageRefs: string[];
  background: string;
  historicalSources?: HistoricalSource[];
  archaeologicalEvidence?: string;
}

export interface ApologeticPerspective {
  theologicalImplications: string;
  scholarlyDebate?: ScholarlyDebateViewpoint[];
  practicalApplication?: string;
}

export interface AnnotationEntry {
  id: string;
  title: string;
  category: CategoryId;
  tags: string[];
  summary: string;
  contextNote?: string;
  sabUrl?: string;
  historicalContext?: HistoricalContext;
  apologeticPerspective?: ApologeticPerspective;
  contextSources?: ContextSource[];
  passages: Passage[];
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  bgSubtle: string;
  borderSubtle: string;
}
