export interface StudyTrack {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  estimatedMinutes: number;
  categoryAccent: string;
  entryIds: string[];
}

export const STUDY_TRACKS: StudyTrack[] = [
  {
    id: 'criacao-cosmologia-genesis',
    title: 'Criação e Cosmologia em Gênesis',
    subtitle: 'Gênesis 1–11 · Dois relatos, cosmologia antiga e Dilúvio',
    description:
      'Compare a ordem cosmológica de Gênesis 1 com a narrativa edênica de Gênesis 2, a estrutura do firmamento no Antigo Oriente Próximo e as tradições paralelas do Dilúvio e de Babel.',
    estimatedMinutes: 18,
    categoryAccent: '#56b4e9',
    entryIds: [
      'ciencia-firmamento-aguas',
      'contra-criacao-ordem',
      'bibviz-sab-259',
      'bibviz-sab-108',
      'contra-sabado-deus-descansa-ou-trabalha',
      'contra-arca-animais',
      'contra-diluvio-duracao',
      'contra-babel-linguas',
    ],
  },
  {
    id: 'reis-vs-cronicas',
    title: 'Reis vs. Crônicas: Números e Teologia',
    subtitle: 'Historiografia deuteronomista vs. perspectiva pós-exílica',
    description:
      'Examine como o Cronista reescreve episódios de Samuel e Reis após o exílio babilônico, revelando divergências numéricas, transmissões escribas e revisões teológicas como o censo de Davi.',
    estimatedMinutes: 20,
    categoryAccent: '#e5a93c',
    entryIds: [
      'contra-censo-davi',
      'contra-anos-de-fome',
      'contra-capitao-davi',
      'contra-cavaleiros-davi',
      'contra-carros-sirios',
      'contra-mar-fundicao',
      'contra-acazias-idade',
      'contra-joaquim-idade',
    ],
  },
  {
    id: 'sinoticos-vs-joao-paixao',
    title: 'Evangelhos Sinóticos vs. João na Paixão',
    subtitle: 'Cronologia da Páscoa, crucificação e relatos do sepulcro',
    description:
      'Acompanhe passo a passo as diferenças entre Mateus, Marcos, Lucas e o Quarto Evangelho sobre o dia da Páscoa, o julgamento, o horário da cruz, as últimas palavras e a manhã da ressurreição.',
    estimatedMinutes: 22,
    categoryAccent: '#e05d6f',
    entryIds: [
      'bibviz-sab-248',
      'bibviz-sab-191',
      'bibviz-sab-60',
      'contra-hora-crucificacao',
      'contra-quem-carregou-cruz',
      'bibviz-sab-204',
      'contra-horario-sepulcro',
      'contra-anjos-tumulo',
    ],
  },
  {
    id: 'leis-mosaicas-aop',
    title: 'Leis Mosaicas e o Antigo Oriente Próximo',
    subtitle: 'Torá, códigos legais antigos, sábado e sistema sacrificial',
    description:
      'Analise prescrições jurídicas e rituais do Pentateuco — escravidão, responsabilidade geracional, guarda do sábado e sacrifícios — em diálogo com profetas posteriores e o ambiente jurídico antigo.',
    estimatedMinutes: 20,
    categoryAccent: '#4ecdc4',
    entryIds: [
      'outros-escravidao-espancamento',
      'contra-culpa-geracoes',
      'violencia-apedrejamento-sabado',
      'outros-pena-morte-heresia',
      'contra-sacrificios-animais',
      'contra-quem-entregou-lei',
      'ciencia-lebre-rumina',
      'outros-intolerancia-altares',
    ],
  },
  {
    id: 'mulheres-at-paulo',
    title: 'Mulheres no Antigo Testamento e nas Cartas Paulinas',
    subtitle: 'Patriarcado antigo, códigos domésticos e voz na assembleia',
    description:
      'Percorra textos emblemáticos sobre o estatuto jurídico e social das mulheres — de Gênesis, Êxodo e Juízes às instruções pastorais de Corinto, Éfeso e 1 Timóteo.',
    estimatedMinutes: 18,
    categoryAccent: '#b388eb',
    entryIds: [
      'sab-wom-gen-3',
      'mulheres-venda-filha-escrava',
      'mulheres-aguas-amargas',
      'mulheres-concubina-gibea',
      'sab-wom-1co-365',
      'mulheres-silencio-igreja',
      'sab-wom-eph-371',
      'mulheres-proibidas-ensinar',
    ],
  },
  {
    id: 'natureza-deus-tensoes',
    title: 'Natureza de Deus e Tensões Teológicas',
    subtitle: 'Imutabilidade, teodiceia, fé vs. obras e atributos divinos',
    description:
      'Explore tensões doutrinárias centrais entre livros bíblicos: se Deus pode ser visto ou se arrepende, a origem do mal, os limites do poder divino e o debate clássico entre fé e obras.',
    estimatedMinutes: 22,
    categoryAccent: '#e5a93c',
    entryIds: [
      'contra-ver-deus',
      'contra-deus-se-arrepende',
      'contra-deus-cria-mal',
      'contra-onipotencia-deus',
      'contra-deus-habita-luz-trevas',
      'contra-fe-obras',
      'contra-temer-deus',
      'contra-deus-ama-todos-ou-odeia',
    ],
  },
];
