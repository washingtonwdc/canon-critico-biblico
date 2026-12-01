import type { AnnotationEntry, Book, CategoryId } from '../types/bible';
import { normalizeText } from './bibleLayout';

export interface OriginalTermNote {
  term: string;
  transliteration: string;
  language: 'Hebraico' | 'Grego';
  meaning: string;
}

export interface ParallelSuggestion {
  label: string;
  bookId: string;
  chapter: number;
  verse?: string;
}

export interface ContextualAnalysis {
  topicLabel: string;
  historical: string;
  apologetic: string;
  manuscriptNote?: string;
  originalTerms: OriginalTermNote[];
  parallels: ParallelSuggestion[];
}

interface TopicRule {
  topicLabel: string;
  match: RegExp;
  historical: string;
  apologetic: string;
}

const TOPIC_RULES: TopicRule[] = [
  {
    topicLabel: 'Censo de Davi (2 Samuel 24 vs 1 Crônicas 21)',
    match: /\bcenso\b|\brecensear\b|\bnumerar\b/i,
    historical:
      'O livro de 2 Samuel (mais antigo) atribui a incitação diretamente à ira de YHWH. Séculos depois, no período pós-exílico, o autor de 1 Crônicas reescreve o episódio substituindo Deus por "Satanás" (um adversário), refletindo a evolução do pensamento judaico que passou a afastar Deus da autoria direta do mal.',
    apologetic:
      'A harmonização clássica distingue causalidade primária (permissão soberana de Deus) de causalidade instrumental (Satanás como agente provocador), argumentando que ambos os relatos descrevem o mesmo evento sob ângulos teológicos complementares.',
  },
  {
    topicLabel: 'Relatos da Criação (Gênesis 1 e 2)',
    match: /\bgenesis 1\b|\bgenesis 2\b|\bgn 1\b|\bgn 2\b|\badao\b|\beva\b|\bfirmamento\b|\bjardim do eden\b|\beden\b/i,
    historical:
      'A crítica literária identifica duas tradições independentes fundidas no início de Gênesis: a fonte Sacerdotal (P, Gn 1:1–2:3), cósmica e estruturada em sete dias com o termo Elohim; e a fonte Javista (J, Gn 2:4–25), mais antiga e antropomórfica, que usa YHWH Elohim e inverte a ordem de criação entre humanos e animais.',
    apologetic:
      'Intérpretes harmonizadores propõem que Gênesis 1 oferece a visão panorâmica cronológica da criação, enquanto Gênesis 2 funciona como um recorte temático focado na relação do ser humano com o Éden, utilizando verbos em sentido mais-que-perfeito ("havia formado").',
  },
  {
    topicLabel: 'Dilúvio e Arca de Noé',
    match: /\bdiluvio\b|\bnoe\b|\barca\b/i,
    historical:
      'Estudiosos observam que a narrativa do Dilúvio combina duas fontes paralelas (J e P), explicando a dupla contagem de animais (1 par vs 7 pares dos limpos) e de duração (40 dias vs 150 dias), além de guardar fortes paralelos estruturais com mitos mesopotâmicos mais antigos, como Atrahasis e a Epopeia de Gilgamesh.',
    apologetic:
      'A leitura apologética explica que a ordem de sete pares aplicava-se especificamente aos animais limpos destinados a futuros sacrifícios e alimentação, enquanto "dois de cada espécie" era a regra mínima geral; quanto às datas, distingue os 40 dias de chuva intensa dos 150 dias em que as águas cobriram a terra.',
  },
  {
    topicLabel: 'Morte de Judas Iscariotes e Campo de Sangue',
    match: /\bjudas\b|\boleiro\b|\baceldama\b/i,
    historical:
      'Mateus (27:5-8) e Atos (1:18-19) preservam duas tradições orais divergentes da igreja primitiva sobre o fim de Judas e a origem do nome "Campo de Sangue": em Mateus, os sacerdotes compram o terreno após Judas se enforcar; em Atos, o próprio Judas adquire o campo e morre por queda/ruptura abdominal.',
    apologetic:
      'A explicação tradicional sugere que Judas se enforcou sobre um precipício e, após a decomposição ou ruptura da corda, seu corpo caiu e se rompeu; quanto à compra, argumenta-se que os sacerdotes adquiriram o terreno legalmente em nome de Judas, com o dinheiro que lhe pertencia.',
  },
  {
    topicLabel: 'Genealogias e Infância de Jesus',
    match: /\bgenealog|\bpai de jose\b|\begito\b|\bnazare\b|\bgeracoes\b|\bestrela de belem\b/i,
    historical:
      'Mateus e Lucas constroem linhagens teológicas distintas para legitimar Jesus: Mateus liga-o a Abraão via Salomão (organizado em 3 séries simbólicas de 14 gerações) e narra uma fuga ao Egito que evoca Moisés; Lucas traça a linhagem até Adão via Natã e retorna direto a Nazaré sem fuga ao Egito.',
    apologetic:
      'Comentaristas tradicionalmente atribuem a lista de Mateus à linhagem real/legal por José e a de Lucas à linhagem biológica via Maria (ou por casamento levirato). A fuga ao Egito é situada cronologicamente após a apresentação no templo em Lucas 2:39.',
  },
  {
    topicLabel: 'Crucificação, Cruz e Ressurreição nos Evangelhos',
    match: /\bcrucific|\bressurre|\bsepulcro\b|\btumulo\b|\bveu do templo\b|\bcenturiao\b|\bgalo\b|\bascensao\b|\bsimao cireneu\b/i,
    historical:
      'As diferenças de horário (hora terceira vs sexta), número de anjos no túmulo, quem carregou a cruz e o intervalo até a ascensão (mesmo dia em Lucas 24 vs 40 dias em Atos 1) refletem tradições comunitárias independentes e ênfases teológicas próprias de cada evangelista.',
    apologetic:
      'A apologética explica a diferença horária pelo uso do calendário romano (meia-noite) em João versus o judaico (6h) nos sinóticos; vê o relato da cruz como sequencial (Jesus inicia levando-a e Simão o auxilia) e interpreta o número de anjos como foco narrativo no porta-voz principal.',
  },
  {
    topicLabel: 'Relatos da Conversão de Paulo em Atos',
    match: /\bconversao de paulo\b|\bdamasco\b|\bcompanheiros de paulo\b/i,
    historical:
      'Os três relatos da visão de Paulo em Atos (caps. 9, 22 e 26) apresentam variações literárias propositais de Lucas, ajustando detalhes (se os companheiros ouviram a voz ou caíram por terra) conforme o contexto retórico de cada discurso.',
    apologetic:
      'Gramáticos apontam para uma distinção no grego entre ouvir o som físico da voz (genitivo em Atos 9:7) e compreender a mensagem articulada (acusativo em Atos 22:9), além de momentos sucessivos da queda e do erguer-se.',
  },
  {
    topicLabel: 'Divergências Numéricas em Reis e Crônicas',
    match: /\b800\b|\b300\b|\bacazias\b|\bjoaquim\b|\bmar de fundicao\b|\bbatos\b|\bcavaleiros\b|\bcarros\b|\bgolias\b|\belana\b|\bfome\b|\bcativeiro\b|\bmil\b/i,
    historical:
      'Diferenças como 800 vs 300 mortos, 22 vs 42 anos de Acazias, 2.000 vs 3.000 batos ou 700 vs 7.000 cavaleiros revelam erros de leitura de copistas (já que letras hebraicas representavam números) e a tendência do Cronista pós-exílico de magnificar cifras reais de Israel.',
    apologetic:
      'A maioria dos estudiosos conservadores reconhece aqui erros de transcrição de copistas nos manuscritos preservados (distinguindo a inerrância dos autógrafos originais das cópias posteriores) ou diferenças de unidades de medida e contagem de tropas.',
  },
  {
    topicLabel: 'Fé, Obras e Salvação (Paulo vs Tiago)',
    match: /\bfaith\b|\bfe\b|\bobras\b|\bsalvacao\b|\bcircuncisao\b|\blei\b|\bbatismo\b/i,
    historical:
      'Romanos e Gálatas refletem a polêmica de Paulo contra judaizantes que exigiam a observância da Torá (como a circuncisão) para gentios; Tiago responde a um contexto posterior em que a "fé" era reduzida a mero assentimento intelectual sem prática ética.',
    apologetic:
      'A teologia reformada e católica concilia ambos os textos afirmando que a fé genuína é o único instrumento da justificação diante de Deus (Paulo), mas essa fé viva necessariamente produz obras visíveis que a validam diante das pessoas (Tiago).',
  },
  {
    topicLabel: 'Natureza de Deus (Visão, Ira, Arrependimento e Mal)',
    match: /\bonipot|\barrepend|\bira de deus\b|\bvisao de deus\b|\bver a deus\b|\bface a face\b|\bsarca\b|\bmente\b|\bninguem jamais viu\b/i,
    historical:
      'Textos hebraicos mais antigos empregam antropomorfismos vívidos (Deus caminhando no jardim, arrependendo-se, falando face a face e criando tanto o bem quanto a calamidade), enquanto escritos posteriores e neotestamentários adotam uma teologia mais transcendente e dualista.',
    apologetic:
      'A teologia sistemática classifica expressões como "arrependimento" e "face a face" como antropopatismos e teofanias (acomodações da linguagem humana para expressar a dor divina diante do pecado ou manifestações visíveis do Filho antes da encarnação).',
  },
  {
    topicLabel: 'Cosmologia, Astronomia e Biologia Antiga',
    match: /\bterra\b|\bsol\b|\blua\b|\bestrela\b|\bpi\b|\blebre\b|\bmorcego\b|\binseto\b|\bciencia\b|\bhistoria\b|\bcolunas\b/i,
    historical:
      'Os autores bíblicos compartilhavam a cosmologia de três andares do Antigo Oriente Próximo (Terra plana sustentada por colunas, abóbada sólida, geocentrismo) e classificações animais populares anteriores à zoologia científica moderna.',
    apologetic:
      'Comentaristas argumentam que a Escritura utiliza linguagem fenomenológica (como os fenômenos se apresentam aos sentidos humanos, ex.: "o sol se deteve") e categorias práticas de observação cotidiana, sem intenção de formular tratados científicos.',
  },
  {
    topicLabel: 'Guerras, Violência e Punições Capitais',
    match: /\bviolenc|\bcrueldade\b|\bamalequ|\bmidian|\bursas\b|\beliseu\b|\bjefte\b|\bbabilonia\b|\bapedreja|\binjustic|\bananias\b|\bguerra\b|\bmorte\b/i,
    historical:
      'Leis de pena capital, guerras de extermínio total (herem) e maldições contra inimigos refletem códigos jurídicos e práticas militares comuns da Idade do Bronze e do Ferro no Levante, comparáveis às inscrições assírias e moabitas.',
    apologetic:
      'Na leitura teológica tradicional, tais episódios são entendidos como juízos históricos singulares dentro da teocracia israelita antiga, uso de retórica hiperbólica de guerra do Oriente Próximo ou etapas provisórias superadas pela ética cristã.',
  },
  {
    topicLabel: 'Papel das Mulheres, Família e Casamento',
    match: /\bmulher|\bconcubina\b|\bgibea\b|\blo\b|\bescrava\b|\bdivorcio\b|\bfamilia|\bmical\b|\baguas amargas\b|\bsilencio\b/i,
    historical:
      'As leis matrimoniais do Pentateuco e as restrições eclesiásticas em cartas atribuídas a Paulo refletem estruturas patriarcais antigas da sociedade israelita e do mundo greco-romano, em que a mulher ficava sob tutela jurídica masculina.',
    apologetic:
      'Estudiosos igualitários ressaltam que várias normas mosaicas buscavam restringir abusos comuns na antiguidade e que as restrições em 1 Coríntios e 1 Timóteo respondiam a crises locais específicas, mantendo Gálatas 3:28 como princípio normativo.',
  },
  {
    topicLabel: 'Escravidão, Intolerância, Política e Sexualidade',
    match: /\bescravid|\bintoler|\bheresia\b|\bidolat|\bhomossex|\bsexual|\bpolitica\b|\breis\b|\bestado\b/i,
    historical:
      'A legislação bíblica regulamentou instituições sociais já existentes (como a servidão por dívidas e a escravidão de estrangeiros) e promoveu forte exclusivismo monolátrico frente aos cultos vizinhos, moldando códigos morais comunitários rigorosos.',
    apologetic:
      'A interpretação apologética destaca que as leis bíblicas introduziram proteções inéditas aos servos em comparação com códigos vizinhos e que o Novo Testamento estabelece sementes de igualdade espiritual que historicamente fundamentaram a abolição.',
  },
  {
    topicLabel: 'Profecias, Escatologia e Narrativas Sobrenaturais',
    match: /\bprofecia|\bcitacoes\b|\binferno\b|\bfim do mundo\b|\bjumenta\b|\bbalaao\b|\babsurd|\bmilagre|\bressuscit/i,
    historical:
      'O uso de profecias do Antigo Testamento no Novo segue métodos exegéticos judaicos do século I (como o método pesher), aplicando oráculos antigos a eventos recentes; já as concepções de além-túmulo evoluíram do Sheol silencioso para o juízo apocalíptico.',
    apologetic:
      'A teologia cristã defende o conceito de cumprimento tipológico e "duplo horizonte" profético, além de sustentar que, dentro de uma cosmovisão teísta, milagres e intervenções sobrenaturais são coerentes com a ação de um Criador.',
  },
];

function getManuscriptNote(entry: AnnotationEntry): string | undefined {
  for (const p of entry.passages) {
    const ch = p.chapter;
    const v = p.verse;
    if (p.bookId === 'mrk' && ch === 16 && /^(9|1[0-9]|20)\b/.test(v)) {
      return 'Variante textual relevante (NT.VMR / SBLGNT): Marcos 16:9–20 está ausente nos códices mais antigos (Sinaítico א e Vaticano B). Traduções baseadas no Texto Crítico (NVI, NAA, NVT) colocam nota ou colchetes; versões baseadas no Textus Receptus (ACF, ARC) mantêm o final longo como texto corrido.';
    }
    if (p.bookId === 'jhn' && ((ch === 7 && /^53\b/.test(v)) || (ch === 8 && /^([1-9]|10|11)\b/.test(v)))) {
      return 'Variante textual relevante (Perícope da Adúltera): João 7:53–8:11 não consta nos papiros P66/P75 nem nos códices Sinaítico e Vaticano, migrando de posição em manuscritos posteriores. Por isso NVI/NAA a isolam entre colchetes, enquanto ACF/ARC a exibem normalmente.';
    }
    if (p.bookId === '1jn' && ch === 5 && /^(7|8)\b/.test(v)) {
      return 'Variante textual relevante (Comma Johanneum): a cláusula trinitária ("no céu: o Pai, a Palavra e o Espírito Santo") está ausente em todos os manuscritos gregos anteriores ao século XIV. Aparece na ACF/ARC (via Textus Receptus), mas é omitida na NVI, NAA e NVT.';
    }
    if (
      (p.bookId === 'mat' && ch === 17 && v === '21') ||
      (p.bookId === 'mat' && ch === 18 && v === '11') ||
      (p.bookId === 'mrk' && ch === 9 && (v === '44' || v === '46')) ||
      (p.bookId === 'act' && ch === 8 && v === '37') ||
      (p.bookId === 'jhn' && ch === 5 && v === '4')
    ) {
      return 'Diferença entre Texto Crítico (Nestle-Aland / SBLGNT) e Textus Receptus: este versículo está ausente nos manuscritos gregos mais antigos, explicando por que traduções modernas (NVI, NAA, NVT) o omitem ou transferem para nota de rodapé, enquanto a ACF/ARC o mantêm.';
    }
    if (p.bookId === '2sa' || p.bookId === '1ki' || p.bookId === '2ki' || p.bookId === '1ch' || p.bookId === '2ch') {
      return 'Transmissão de manuscritos hebraicos: em livros históricos paralelos (Samuel/Reis vs. Crônicas), o Texto Massorético, a Septuaginta (LXX) e os Manuscritos do Mar Morto (Qumran) frequentemente preservam cifras e nomes próprios distintos por erro de leitura de consoantes numéricas.';
    }
  }
  return undefined;
}

function getOriginalTerms(entry: AnnotationEntry, haystack: string): OriginalTermNote[] {
  const terms: OriginalTermNote[] = [];
  const hasGenesisEarly = entry.passages.some((p) => p.bookId === 'gen' && p.chapter <= 3);

  if (hasGenesisEarly || /\bfirmamento\b|\bceus\b/.test(haystack)) {
    terms.push({
      term: 'רָקִיעַ',
      transliteration: 'Raqia',
      language: 'Hebraico',
      meaning: 'Superfície batida ou abóbada sólida ("firmamento"), refletindo a cosmologia antiga em que uma cúpula separava as águas superiores das inferiores.',
    });
  }
  if (hasGenesisEarly || /\bdeus\b|\bcriacao\b/.test(haystack)) {
    terms.push({
      term: 'אֱלֹהִים / יְהוָה',
      transliteration: 'Elohim / YHWH',
      language: 'Hebraico',
      meaning: 'Dois nomes divinos distintos: Gn 1 usa Elohim (tradição sacerdotal P), enquanto Gn 2 passa a usar YHWH Elohim (tradição javista J).',
    });
  }
  if (/\binferno\b|\bsepultura\b|\bmorte\b|\balem\b|\bsheol\b|\bhades\b/.test(haystack)) {
    terms.push({
      term: 'שְׁאוֹל / ᾅδης',
      transliteration: 'Sheol / Hades',
      language: 'Hebraico',
      meaning: 'Morada sombria dos mortos no AT (Sheol) e seu equivalente grego na LXX/NT (Hades). Versões como ACF traduzem por "inferno", enquanto NVI/NAA preferem "sepultura" ou "Hades".',
    });
  }
  if (/\bcenso\b|\bsatanas\b/.test(haystack)) {
    terms.push({
      term: 'שָׂטָן',
      transliteration: 'Satan',
      language: 'Hebraico',
      meaning: 'Substantivo comum que significa "adversário" ou "acusador" (sem artigo definido em 1 Cr 21:1), antes de se consolidar como nome próprio do mal absoluto.',
    });
  }
  if (/\bvirgem\b|\bisaias 7\b/.test(haystack)) {
    terms.push({
      term: 'עַלְמָה / παρθένος',
      transliteration: 'Almah / Parthenos',
      language: 'Hebraico',
      meaning: 'Em Is 7:14 (hebraico), almah designa "mulher jovem em idade fértil"; a Septuaginta traduziu por parthenos ("virgem"), termo citado em Mt 1:23.',
    });
  }
  if (/\bdia\b|\byom\b/.test(haystack) && hasGenesisEarly) {
    terms.push({
      term: 'יוֹם',
      transliteration: 'Yom',
      language: 'Hebraico',
      meaning: 'Significa "dia" de 24h (especialmente acompanhado de "tarde e manhã"), mas em poesia e profecia também pode indicar um período indeterminado.',
    });
  }
  return terms.slice(0, 3);
}

function getParallelSuggestions(entry: AnnotationEntry): ParallelSuggestion[] {
  const refs = new Set(entry.passages.map((p) => `${p.bookId}:${p.chapter}`));
  const suggestions: ParallelSuggestion[] = [];

  if (refs.has('gen:1')) {
    suggestions.push({ label: 'Comparar com Gênesis 2 (2º relato da Criação)', bookId: 'gen', chapter: 2 });
  } else if (refs.has('gen:2')) {
    suggestions.push({ label: 'Comparar com Gênesis 1 (1º relato da Criação)', bookId: 'gen', chapter: 1 });
  }

  if (refs.has('exo:20')) {
    suggestions.push({ label: 'Sinopse: Decálogo em Deuteronômio 5', bookId: 'deu', chapter: 5 });
  } else if (refs.has('deu:5')) {
    suggestions.push({ label: 'Sinopse: Decálogo em Êxodo 20', bookId: 'exo', chapter: 20 });
  }

  if (refs.has('2sa:24')) {
    suggestions.push({ label: 'Paralelo em 1 Crônicas 21 (Censo de Davi)', bookId: '1ch', chapter: 21, verse: '1' });
  } else if (refs.has('1ch:21')) {
    suggestions.push({ label: 'Paralelo em 2 Samuel 24 (Censo de Davi)', bookId: '2sa', chapter: 24, verse: '1' });
  }

  if (refs.has('mat:1')) {
    suggestions.push({ label: 'Sinopse: Genealogia em Lucas 3', bookId: 'luk', chapter: 3, verse: '23' });
  } else if (refs.has('luk:3')) {
    suggestions.push({ label: 'Sinopse: Genealogia em Mateus 1', bookId: 'mat', chapter: 1, verse: '1' });
  }

  if (refs.has('mat:5') || refs.has('mat:6') || refs.has('mat:7')) {
    suggestions.push({ label: 'Sinopse: Sermão da Planície (Lucas 6)', bookId: 'luk', chapter: 6, verse: '20' });
  }

  if (refs.has('mat:28') || refs.has('mrk:16') || refs.has('luk:24') || refs.has('jhn:20')) {
    if (!refs.has('mat:28')) suggestions.push({ label: 'Sinopse: Ressurreição em Mateus 28', bookId: 'mat', chapter: 28 });
    if (!refs.has('mrk:16')) suggestions.push({ label: 'Sinopse: Ressurreição em Marcos 16', bookId: 'mrk', chapter: 16 });
    if (!refs.has('luk:24')) suggestions.push({ label: 'Sinopse: Ressurreição em Lucas 24', bookId: 'luk', chapter: 24 });
    if (!refs.has('jhn:20')) suggestions.push({ label: 'Sinopse: Ressurreição em João 20', bookId: 'jhn', chapter: 20 });
  }

  return suggestions.slice(0, 3);
}

function getCorpusFallback(
  category: CategoryId,
  book: Book | undefined
): Omit<ContextualAnalysis, 'manuscriptNote' | 'originalTerms' | 'parallels'> {
  const group = book?.group ?? 'tradição bíblica';
  const name = book?.name ?? 'texto bíblico';

  const corpusHistorical: Record<string, string> = {
    Pentateuco: `Como parte do Pentateuco (${name}), este trecho integra tradições compiladas entre os séculos X e V a.C. (fontes J, E, D e P), refletindo leis cultuais, etiologias e a cosmovisão do Antigo Oriente Próximo.`,
    Históricos: `Nos Livros Históricos (${name}), a narrativa reflete a historiografia teológica deuteronomista ou pós-exílica, na qual vitórias, derrotas e cifras numéricas são organizadas para interpretar a fidelidade de Israel à aliança.`,
    Poéticos: `Na literatura poética e sapiencial (${name}), o texto emprega paralelismos hebraicos, hipérboles e reflexões filosóficas de épocas diversas — frequentemente dialogando ou tensionando a teologia da retribuição tradicional.`,
    'Profetas Maiores': `Nos Profetas Maiores (${name}), os oráculos combinam denúncias sociais e políticas contra impérios vizinhos com redações posteriores que reinterpretaram as promessas após o exílio babilônico.`,
    'Profetas Menores': `Nos Profetas Menores (${name}), os textos condensam discursos curtos de diferentes períodos históricos (assírio, babilônico e persa), usando linguagem simbólica e juízos severos típicos do gênero profético.`,
    Evangelhos: `Nos Evangelhos (${name}), cada autor organiza memórias e tradições sobre Jesus segundo as necessidades pastorais de sua comunidade específica (entre 65 e 100 d.C.), produzindo variações cronológicas e redacionais.`,
    Atos: `Em Atos dos Apóstolos, Lucas constrói uma narrativa teológica da expansão cristã de Jerusalém a Roma, utilizando discursos modelados segundo a historiografia helenística.`,
    'Epístolas Paulinas': `Nas Epístolas Paulinas (${name}), os argumentos são respostas situacionais a conflitos específicos de igrejas locais do século I, o que explica tensões aparentes quando comparados a outros contextos.`,
    'Epístolas Gerais': `Nas Epístolas Gerais (${name}), o texto reflete debates tardios da igreja primitiva sobre ortodoxia, ética comunitária e o atraso da parusia (segunda vinda).`,
    Apocalipse: `No Apocalipse, a linguagem apocalíptica utiliza simbolismo numérico, imagens visionárias de Daniel/Ezequiel e códigos políticos contra o Império Romano.`,
  };

  const categoryApologetic: Record<CategoryId, string> = {
    contradicoes: `Na perspectiva apologética sobre ${name}, divergências aparentes são analisadas considerando o gênero literário, possíveis erros pontuais de copistas em números/nomes e a complementaridade de testemunhos distintos sobre o mesmo fato.`,
    ciencia: `A exegese tradicional lê passagens como esta em ${name} como linguagem fenomenológica e poética — descrevendo a natureza conforme a percepção humana cotidiana, sem pretensão de compêndio científico moderno.`,
    violencia: `Comentaristas confessionais contextualizam episódios severos em ${name} como juízos históricos específicos dentro da antiga teocracia, uso de retórica militar da época ou etapas pedagógicas anteriores ao ensino de Jesus.`,
    mulheres: `Intérpretes teológicos distinguem entre descrições culturais patriarcais presentes em ${name} e princípios prescritivos universais da Escritura, destacando leis que buscavam limitar abusos antigos.`,
    outros: `A leitura apologética interpreta normas sociais e relatos extraordinários de ${name} à luz do contexto cultural da antiguidade, da pedagogia progressiva da revelação e do simbolismo teológico do texto.`,
  };

  return {
    topicLabel: `${name} (${group})`,
    historical:
      corpusHistorical[group] ??
      `Este registro em ${name} reflete o contexto histórico, literário e redacional do período em que o livro foi composto e transmitido.`,
    apologetic: categoryApologetic[category],
  };
}

export function getContextualAnalysis(
  entry: AnnotationEntry,
  booksById: Record<string, Book>
): ContextualAnalysis {
  const haystack = normalizeText(
    [
      entry.title,
      entry.summary,
      ...entry.tags,
      ...entry.passages.map((p) => p.ref),
    ].join(' ')
  );

  const manuscriptNote = getManuscriptNote(entry);
  const originalTerms = getOriginalTerms(entry, haystack);
  const parallels = getParallelSuggestions(entry);

  for (const rule of TOPIC_RULES) {
    if (rule.match.test(haystack)) {
      return {
        topicLabel: rule.topicLabel,
        historical: rule.historical,
        apologetic: rule.apologetic,
        manuscriptNote,
        originalTerms,
        parallels,
      };
    }
  }

  const firstBook = entry.passages[0]
    ? booksById[entry.passages[0].bookId]
    : undefined;
  const fallback = getCorpusFallback(entry.category, firstBook);
  return {
    ...fallback,
    manuscriptNote,
    originalTerms,
    parallels,
  };
}

const GENERIC_SUMMARY_PREFIXES = [
  'Passagens paralelas catalogadas no índice',
  'Passagem indexada pelo Skeptic',
  'Passagem destacada pelo Skeptic',
  'Passagem catalogada pelo Skeptic',
];

export function getAnalyticalSummary(
  entry: AnnotationEntry,
  booksById: Record<string, Book>
): string {
  const isGeneric = GENERIC_SUMMARY_PREFIXES.some((prefix) =>
    entry.summary.startsWith(prefix)
  );
  if (!isGeneric) {
    return entry.summary;
  }

  const context = getContextualAnalysis(entry, booksById);
  const firstPassage = entry.passages[0];
  const firstBook = firstPassage ? booksById[firstPassage.bookId] : undefined;
  const refs = entry.passages.map((p) => p.ref);

  if (entry.category === 'contradicoes' && refs.length >= 2) {
    const refSpan =
      refs.length === 2
        ? `${refs[0]} e ${refs[1]}`
        : `${refs.slice(0, -1).join(', ')} e ${refs[refs.length - 1]}`;
    return `Confronta ${refSpan} no eixo temático "${context.topicLabel}", apontando divergências de números, personagens, cronologia ou ênfase teológica entre os relatos paralelos.`;
  }

  const refLabel = firstPassage?.ref ?? 'esta passagem';
  const corpusLabel = firstBook
    ? `${firstBook.group} (${firstBook.testament})`
    : 'cânon bíblico';

  switch (entry.category) {
    case 'ciencia':
      return `Examina ${refLabel} no contexto de ${corpusLabel}, contrastando a descrição antiga de fenômenos naturais, cronologia ou história com o conhecimento científico e arqueológico moderno.`;
    case 'violencia':
      return `Analisa o relato de ${refLabel} em ${corpusLabel} sob a perspectiva dos códigos de guerra, punições capitais e teocracia do Antigo Oriente Próximo e do cristianismo primitivo.`;
    case 'mulheres':
      return `Avalia ${refLabel} em ${corpusLabel} quanto às normas patriarcais, direitos de propriedade, casamento e papel da mulher nas comunidades bíblicas antigas.`;
    default:
      return `Investiga ${refLabel} em ${corpusLabel} dentro do tema "${context.topicLabel}", abordando questões éticas, normas sociais, linguagem simbólica ou narrativas prodigiosas.`;
  }
}
