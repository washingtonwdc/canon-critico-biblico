export type GlossaryCategory =
  | 'manuscritos'
  | 'historico'
  | 'literario'
  | 'teologico';

export interface GlossaryTerm {
  id: string;
  term: string;
  shortDef: string;
  details: string;
  category: GlossaryCategory;
}

export const EXEGETICAL_GLOSSARY: GlossaryTerm[] = [
  {
    id: 'texto-massoretico',
    term: 'Texto Massorético (MT)',
    shortDef:
      'Tradição textual hebraica padronizada do Antigo Testamento, vocalizada e anotada por escribas judeus (massoretas) entre os séculos VI e X d.C.',
    details:
      'Preserva o texto consonantal hebraico recebido na antiguidade tardia e acrescenta sinais vocálicos (niqqud), acentos de cantilação e notas marginais (massorá) para evitar erros de cópia. Seus principais testemunhos completos são o Códice de Alepo (c. 930 d.C.) e o Códice de Leningrado (1008 d.C.), base da maioria das traduções modernas do Antigo Testamento.',
    category: 'manuscritos',
  },
  {
    id: 'septuaginta',
    term: 'Septuaginta (LXX)',
    shortDef:
      'Tradução grega antiga das Escrituras Hebraicas, iniciada em Alexandria a partir do século III a.C.',
    details:
      'Frequentada por judeus da diáspora e amplamente citada pelos autores do Novo Testamento. Por refletir, em vários livros (como Samuel, Jeremias e Deuteronômio), um texto-base hebraico (Vorlage) anterior à padronização massorética, a Septuaginta é testemunha indispensável para identificar variantes numéricas, omissões e acréscimos no Antigo Testamento.',
    category: 'manuscritos',
  },
  {
    id: 'textus-receptus',
    term: 'Textus Receptus',
    shortDef:
      'Série de edições impressas do Novo Testamento grego dos séculos XVI e XVII, iniciada por Erasmo de Roterdã (1516) e baseada em manuscritos bizantinos tardios.',
    details:
      'Serviu de base histórica para a tradução de João Ferreira de Almeida (refletida na ACF e na ARC) e para a King James Version (1611). Por apoiar-se em um conjunto restrito de manuscritos medievais da família bizantina, inclui leituras ausentes nos códices mais antigos, como o Comma Johanneum (1Jo 5:7) e versículos harmonizadores em Evangelhos e Atos.',
    category: 'manuscritos',
  },
  {
    id: 'critica-textual',
    term: 'Crítica Textual',
    shortDef:
      'Disciplina filológica que compara manuscritos, traduções antigas e citações patrísticas para reconstruir a forma mais antiga acessível de um texto.',
    details:
      'Como não existem autógrafos originais de nenhum livro bíblico, a crítica textual avalia evidências externas (data, distribuição geográfica e qualidade dos manuscritos) e internas (hábitos de escribas, tendência à harmonização e dificuldade de leitura) para explicar divergências entre cópias.',
    category: 'manuscritos',
  },
  {
    id: 'manuscritos-mar-morto',
    term: 'Manuscritos do Mar Morto (Qumran)',
    shortDef:
      'Coleção de cerca de 900 rolos judaicos (século III a.C. ao século I d.C.) descobertos nas cavernas de Qumran a partir de 1947.',
    details:
      'Antecipam em cerca de mil anos os manuscritos medievais do Texto Massorético. Confirmam tanto a notável estabilidade de grande parte do texto hebraico quanto a existência de pluriformidade textual no período do Segundo Templo, com fragmentos que concordam com a Septuaginta em passagens célebres como Dt 32:8 e 1Sm 1–2.',
    category: 'manuscritos',
  },
  {
    id: 'hipotese-documental',
    term: 'Hipótese Documental (J/E/P/D)',
    shortDef:
      'Modelo histórico-crítico clássico segundo o qual o Pentateuco resultou da combinação de quatro fontes ou tradições literárias distintas.',
    details:
      'Tradicionalmente identifica as fontes Javista (J), Eloísta (E), Deuteronomista (D) e Sacerdotal (P), diferenciadas pelo uso dos nomes divinos (YHWH vs. Elohim), vocabulário, teologia e duplicatas narrativas (como os dois relatos da criação em Gn 1–2 e as duas versões do dilúvio). Embora reformulada em modelos fragmentários e suplementares recentes, continua central na exegese acadêmica.',
    category: 'literario',
  },
  {
    id: 'evangelhos-sinoticos',
    term: 'Evangelhos Sinóticos',
    shortDef:
      'Designação conjunta de Mateus, Marcos e Lucas devido ao alto grau de coincidência estrutural, narrativa e verbal entre si.',
    details:
      'O termo deriva do grego synopsis ("visão conjunta"), pois seus relatos podem ser dispostos em colunas paralelas. A análise das semelhanças e diferenças entre eles constitui o chamado "Problema Sinótico", fundamental para compreender por que um mesmo episódio aparece com detalhes, públicos e ênfases teológicas distintos.',
    category: 'literario',
  },
  {
    id: 'fonte-q',
    term: 'Fonte Q',
    shortDef:
      'Coleção hipotética de ditos de Jesus (do alemão Quelle, "fonte") proposta para explicar o material comum a Mateus e Lucas ausente em Marcos.',
    details:
      'Na teoria das Duas Fontes (consenso majoritário, ainda que debatido por hipóteses como Farrer-Goulder), Mateus e Lucas teriam utilizado independentemente o Evangelho de Marcos e a Fonte Q, composta sobretudo por ensinamentos, parábolas e bem-aventuranças, o que ajuda a explicar variações de contexto entre os dois evangelistas.',
    category: 'literario',
  },
  {
    id: 'pericope',
    term: 'Perícope',
    shortDef:
      'Unidade narrativa, discursiva ou poética relativamente autônoma recortada de um texto bíblico maior.',
    details:
      'Na crítica das formas e na crítica textual, o conceito identifica blocos que circularam oralmente ou de modo independente antes de sua inserção no texto atual — caso emblemático da Perícope da Adúltera (Jo 7:53–8:11), que aparece em posições diferentes em alguns manuscritos tardios.',
    category: 'literario',
  },
  {
    id: 'codigo-de-hamurabi',
    term: 'Código de Hamurabi',
    shortDef:
      'Coletânea jurídica babilônica do século XVIII a.C. (c. 1750 a.C.), gravada em estela de diorito pelo rei Hamurabi.',
    details:
      'Apresenta paralelos estruturais e casuísticos marcantes com o Código da Aliança (Êx 21–23), incluindo a lei de talião ("olho por olho"), normas sobre escravidão, indenizações por bois chifradores e responsabilidade civil. Permite situar a legislação mosaica no horizonte jurídico do Antigo Oriente Próximo.',
    category: 'historico',
  },
  {
    id: 'textos-de-ugarit',
    term: 'Textos de Ugarit',
    shortDef:
      'Tabuinhas cuneiformes alfabéticas (séculos XIV–XII a.C.) escavadas em Ras Shamra, na costa da Síria, em língua semítica próxima ao hebraico.',
    details:
      'Revelam mitos, hinos e rituais cananeus ligados a El, Baal, Aserá e Anat. São essenciais para decifrar vocabulário poético raro dos Salmos, Jó e Isaías (como o Leviatã/Lotan e o epíteto "cavaleiro das nuvens") e compreender a polêmica religiosa do antigo Israel contra o panteão cananeu.',
    category: 'historico',
  },
  {
    id: 'textos-de-mari',
    term: 'Textos de Mari',
    shortDef:
      'Arquivo real de mais de 20 mil tabuinhas cuneiformes (século XVIII a.C.) descoberto no palácio de Mari, às margens do Eufrates.',
    details:
      'Documentam costumes tribais amorreus, pactos de aliança com sacrifício de animais, práticas de herança e formas primitivas de profetismo extático. Fornecem paralelos socioculturais relevantes para os relatos patriarcais de Gênesis e para o fenômeno profético no antigo Oriente.',
    category: 'historico',
  },
  {
    id: 'estela-de-mesa',
    term: 'Estela de Mesa',
    shortDef:
      'Inscrição monumental em basalto erguida por Mesa, rei de Moabe (c. 840 a.C.), escrita em alfabeto moabita muito próximo ao paleo-hebraico.',
    details:
      'Relata a revolta de Moabe contra o domínio da dinastia de Onri em Israel, sob a perspectiva do deus Quemós — oferecendo contraponto extrabíblico direto à narrativa de 2 Reis 3. Contém uma das mais antigas menções epigráficas conhecidas ao tetragrama YHWH e ao nome de Israel.',
    category: 'historico',
  },
  {
    id: 'cronicas-babilonicas',
    term: 'Crônicas Babilônicas',
    shortDef:
      'Série de tabuinhas cuneiformes que registram ano a ano campanhas militares e eventos políticos da Babilônia entre os séculos VIII e III a.C.',
    details:
      'Incluem registros precisos da queda de Nínive (612 a.C.), da batalha de Carquemis (605 a.C.), da captura de Jerusalém por Nabucodonosor II (597 a.C.) e da queda da Babilônia diante de Ciro (539 a.C.), servindo de âncora cronológica para livros como 2 Reis, Jeremias, Ezequiel e Daniel.',
    category: 'historico',
  },
  {
    id: 'epopeia-de-gilgamesh',
    term: 'Epopeia de Gilgamesh',
    shortDef:
      'Poema narrativo mesopotâmico (versões sumérias do III milênio e edição padrão acadiana do II milênio a.C.) sobre a busca pela imortalidade.',
    details:
      'Sua Tabuinha XI preserva o relato do dilúvio contado por Utnapishtim, contendo motivos estreitamente paralelos a Gênesis 6–9: ordem divina para construir uma embarcação calafetada com betume, preservação de animais, envio de aves (pomba, andorinha e corvo) para testar a terra seca e sacrifício de aroma agradável após o desembarque.',
    category: 'historico',
  },
  {
    id: 'enuma-elish',
    term: 'Enuma Elish',
    shortDef:
      'Mito cosmogônico babilônico (provavelmente redigido no II milênio a.C.) que celebra a ascensão do deus Marduk ao trono supremo.',
    details:
      'Narra a criação do cosmos a partir do combate entre Marduk e o monstro primordial das águas caóticas, Tiamat, cujo corpo partido forma o firmamento e a terra. Estudiosos comparam suas imagens cosmológicas — como o abismo aquoso (tehom em Gn 1:2) — com a teologia monoteísta e desmitologizada de Gênesis 1.',
    category: 'historico',
  },
  {
    id: 'exilio-babilonico',
    term: 'Exílio Babilônico',
    shortDef:
      'Período de deportação da elite de Judá para a Babilônia após as campanhas de Nabucodonosor II (597 e 586 a.C.) até o edito de Ciro (539/538 a.C.).',
    details:
      'A destruição do Templo de Salomão e o fim da monarquia davídica desencadearam profunda crise teológica e intensa atividade editorial. Grande parte da historiografia deuteronomista, da literatura profética (Ezequiel, Segundo Isaías) e da consolidação do monoteísmo estrito amadureceu nesse contexto.',
    category: 'historico',
  },
  {
    id: 'pos-exilio-periodo-persa',
    term: 'Pós-Exílio (Período Persa)',
    shortDef:
      'Fase histórica de 539 a 332 a.C., sob o Império Aquemênida, marcada pelo retorno a Judá (província de Yehud) e pela reconstrução do Segundo Templo.',
    details:
      'Contextualiza livros como Esdras, Neemias, Ageu, Zacarias, Malaquias e Crônicas. Durante esse período, a comunidade judaica reorganizou sua identidade em torno da Torá escrita, do sacerdócio e da pureza cultual, o que explica releituras teológicas de eventos da monarquia em 1–2 Crônicas face a Samuel e Reis.',
    category: 'historico',
  },
  {
    id: 'hermeneutica',
    term: 'Hermenêutica',
    shortDef:
      'Teoria e metodologia da interpretação de textos, voltada a estabelecer princípios sobre como o sentido é produzido e compreendido.',
    details:
      'Enquanto a exegese aplica ferramentas práticas a uma passagem específica, a hermenêutica reflete sobre pressupostos filosóficos, históricos, literários e teológicos do intérprete — distinguindo, por exemplo, leituras literalistas, histórico-gramaticais, histórico-críticas, alegóricas e canônicas.',
    category: 'teologico',
  },
  {
    id: 'exegese',
    term: 'Exegese',
    shortDef:
      'Análise cuidadosa e sistemática de um texto bíblico para extrair o sentido pretendido em seu contexto linguístico, literário e histórico original.',
    details:
      'Do grego exēgēsis ("conduzir para fora"), contrapõe-se à eisegese (projetar ideias prévias no texto). Envolve crítica textual, análise lexical e sintática em hebraico, aramaico ou grego, identificação de gênero literário e reconstrução do ambiente histórico dos primeiros ouvintes.',
    category: 'teologico',
  },
  {
    id: 'midrash',
    term: 'Midrash',
    shortDef:
      'Método tradicional de interpretação judaica que investiga, atualiza e expande narrativas ou leis bíblicas para responder a questões novas.',
    details:
      'Divide-se em Midrash Halakhá (interpretação jurídica) e Midrash Hagadá (exploração narrativa e homilética). Reconhecer procedimentos midráshicos ajuda a entender como autores do Segundo Templo e do próprio Novo Testamento reinterpretam passagens do Antigo Testamento além do sentido literal imediato.',
    category: 'literario',
  },
  {
    id: 'genero-apocaliptico',
    term: 'Gênero Apocalíptico',
    shortDef:
      'Estilo literário judaico-cristão (c. 200 a.C. a 200 d.C.) caracterizado por visões simbólicas, mediação angélica e promessa de intervenção divina na história.',
    details:
      'Presente em Daniel 7–12, partes de Ezequiel e Zacarias, e no Apocalipse de João. Emprega números simbólicos (7, 12, 666, 1.000), bestas compósitas e linguagem cósmica codificada para consolar comunidades sob perseguição imperial — não como crônica jornalística literal, mas como teologia da resistência.',
    category: 'literario',
  },
  {
    id: 'antropomorfismo',
    term: 'Antropomorfismo',
    shortDef:
      'Atribuição de traços físicos, emoções ou limitações humanas a Deus (como caminhar no jardim, ter mãos, arrepender-se ou sentir ciúme).',
    details:
      'Muito frequente em estratos narrativos e poéticos do Antigo Testamento (ex.: Gn 3:8; Gn 6:6; Êx 32:14). Na exegese histórica e na teologia clássica, o contraste entre passagens antropomórficas e declarações de imutabilidade (Nm 23:19; 1Sm 15:29) é discutido como linguagem acomodada à compreensão humana ou reflexo de diferentes tradições teológicas.',
    category: 'teologico',
  },
  {
    id: 'canon-biblico',
    term: 'Cânon Bíblico',
    shortDef:
      'Conjunto de livros reconhecidos como normativos e autoritativos por uma comunidade religiosa (do grego kanōn, "vara de medir" ou "regra").',
    details:
      'Formou-se ao longo de séculos por uso litúrgico, consenso comunitário e debates teológicos, resultando em extensões distintas: 24 livros no Tanakh judaico (equivalentes aos 39 do AT protestante), 66 livros no cânon protestante, 73 no católico (com deuterocanônicos) e listas ainda mais amplas em tradições ortodoxas e etíope.',
    category: 'teologico',
  },
];
