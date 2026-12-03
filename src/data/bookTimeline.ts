export interface CompositionEra {
  id: string;
  label: string;
  period: string;
  description: string;
  color: string;
  bookIds: string[];
  editorialNote: string;
}

export const COMPOSITION_ERAS: CompositionEra[] = [
  {
    id: 'pre-exilic-monarchy',
    label: 'Monarquia e Tradições Pré-Exílicas',
    period: '~850–587 a.C.',
    description:
      'Oráculos dos profetas clássicos e núcleos sapienciais surgidos nos reinos divididos de Israel (Norte) e Judá (Sul), antes da destruição de Jerusalém pela Babilônia. Refletem uma religiosidade ainda marcada pela monolatria, santuários locais e disputas políticas diante dos impérios assírio e babilônico.',
    color: '#e5a93c',
    bookIds: ['amo', 'hos', 'mic', 'isa', 'nam', 'zep', 'hab', 'pro'],
    editorialNote:
      'Muitos textos pré-exílicos foram preservados e ampliados séculos depois (como Isaías, que reúne camadas do séc. VIII ao VI a.C.), explicando mudanças abruptas de cenário histórico e teológico dentro de um mesmo livro.',
  },
  {
    id: 'babylonian-exile',
    label: 'Exílio Babilônico e Síntese Deuteronomista',
    period: '~587–539 a.C.',
    description:
      'Após a queda de Jerusalém e a destruição do Primeiro Templo (587/586 a.C.), escribas e profetas no exílio compilaram a História Deuteronomista (Deuteronômio a 2 Reis) para explicar o desastre nacional como consequência da infidelidade à aliança, consolidando o culto centralizado e o monoteísmo rigoroso.',
    color: '#e05d6f',
    bookIds: [
      'deu',
      'jos',
      'jdg',
      '1sa',
      '2sa',
      '1ki',
      '2ki',
      'jer',
      'lam',
      'ezk',
      'oba',
    ],
    editorialNote:
      'A edição exílica costurou tradições regionais antigas sob uma moldura teológica de retribuição. Conflitos internos — como a conquista relâmpago em Josué versus a ocupação gradual em Juízes — derivam da justaposição dessas fontes.',
  },
  {
    id: 'persian-post-exilic',
    label: 'Pós-Exílio e Período Persa',
    period: '~539–332 a.C.',
    description:
      'Sob o domínio persa e a reconstrução do Segundo Templo, a comunidade judaica consolidou o Pentateuco (combinando tradições Javista, Eloísta, Deuteronomista e Sacerdotal) e produziu uma nova leitura historiográfica de seu passado, centrada no templo, no sacerdócio levítico e na pureza ritual.',
    color: '#56b4e9',
    bookIds: [
      'gen',
      'exo',
      'lev',
      'num',
      '1ch',
      '2ch',
      'ezr',
      'neh',
      'rut',
      'hag',
      'zec',
      'mal',
      'jol',
      'jon',
      'job',
      'psa',
    ],
    editorialNote:
      'Este período concentra duas grandes fontes de divergências internas: a fusão de relatos paralelos no Pentateuco (duas narrativas da criação em Gênesis 1–2 e do Dilúvio) e a reescrita de Samuel e Reis por 1–2 Crônicas, que ajusta números, omite falhas de Davi e atribui a Satanás (1Cr 21:1) a incitação do censo atribuída a Deus em 2Sm 24:1.',
  },
  {
    id: 'hellenistic-wisdom',
    label: 'Período Helenístico e Literatura Sapiencial/Apocalíptica',
    period: '~332–164 a.C.',
    description:
      'Com as conquistas de Alexandre, o Grande e o domínio ptolomaico e selêucida, o judaísmo dialogou e entrou em atrito com a cultura grega. A crise macabaica sob Antíoco IV Epifânio (167–164 a.C.) impulsionou a literatura apocalíptica, enquanto a sabedoria tardia passou a questionar o otimismo retributivo tradicional.',
    color: '#b388eb',
    bookIds: ['ecc', 'sng', 'est', 'dan'],
    editorialNote:
      'O contraste teológico é nítido: Eclesiastes desafia abertamente a promessa de recompensa terrena de Provérbios, enquanto Daniel introduz anjos nomeados, juízo final e ressurreição dos mortos — ideias ausentes nas camadas mais antigas do Antigo Testamento.',
  },
  {
    id: 'authentic-pauline',
    label: 'Cartas Paulinas Autênticas',
    period: '~50–64 d.C.',
    description:
      'Os documentos cristãos mais antigos preservados no Novo Testamento não são os Evangelhos, mas as sete cartas incontestes de Paulo de Tarso, escritas para comunidades urbanas do Mediterrâneo cerca de 20 a 30 anos após a crucificação de Jesus.',
    color: '#4ecdc4',
    bookIds: ['1th', 'gal', '1co', '2co', 'rom', 'php', 'phm'],
    editorialNote:
      'Paulo escreve ANTES de todos os Evangelhos. Sua teologia foca na cruz, na ressurreição e na parusia iminente, citando raramente ditos terrenos de Jesus e desconhecendo relatos posteriores como o nascimento virginal, os magos ou os detalhes das aparições em Jerusalém.',
  },
  {
    id: 'gospels-late-nt',
    label: 'Evangelhos, Atos, Epístolas Posteriores e Apocalipse',
    period: '~65–110 d.C.',
    description:
      'Redigidos em torno e após a destruição do Templo de Jerusalém (70 d.C.), os Evangelhos narram a vida de Jesus a partir de perspectivas teológicas distintas — Marcos inaugura o gênero, Mateus e Lucas o adaptam e expandem, e João oferece uma síntese altamente teológica. Epístolas posteriores reorganizam comunidades diante do adiamento do fim iminente.',
    color: '#f08c4b',
    bookIds: [
      'mrk',
      'mat',
      'luk',
      'act',
      'jhn',
      '2th',
      'col',
      'eph',
      '1ti',
      '2ti',
      'tit',
      'heb',
      'jas',
      '1pe',
      'jud',
      '1jn',
      '2jn',
      '3jn',
      'rev',
      '2pe',
    ],
    editorialNote:
      'Cada autor escreve para um público diferente décadas após os fatos: daí nascem as divergências entre genealogias, relatos da infância, cronologia da crucificação (sinóticos vs. João), visões sobre fé e obras (Paulo vs. Tiago) e o endurecimento hierárquico sobre mulheres nas epístolas pastorais.',
  },
];
