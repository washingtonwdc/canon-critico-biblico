import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, Clock, ExternalLink, ShieldCheck } from 'lucide-react';
import type { AnnotationEntry, Book } from '../types/bible';
import crossReferenceData from '../data/entryCrossReferences.json';
import { loadEntryContext, type EntryContextPayload } from '../utils/contextLoader';
import { extractBibleReferences, toOsisReference } from '../utils/referenceParser';

interface ContextPanelProps {
  entry: AnnotationEntry;
  books: Book[];
  onOpenPassage?: (bookId: string, chapter: number, verse?: string) => void;
}

interface RelatedCrossReference {
  osis: string;
  label: string;
  votes: number;
  connectedFrom: string[];
}

const curatedCrossReferences = crossReferenceData.entries as Record<
  string,
  RelatedCrossReference[]
>;

const RESEARCH_GROUPS = [
  {
    title: 'Pesquisa histórico-crítica',
    links: [
      { label: 'TheTorah.com', url: 'https://thetorah.com/', note: 'Estudos do Pentateuco e do contexto do antigo Oriente Próximo.' },
      { label: 'Bible Odyssey — Society of Biblical Literature', url: 'https://www.bibleodyssey.org/', note: 'Artigos introdutórios de estudos bíblicos acadêmicos.' },
      { label: 'Is That in the Bible? — Paul D.', url: 'https://isthatinthebible.wordpress.com/', note: 'Ensaios histórico-críticos; leia cada argumento com atenção à bibliografia e ao grau de consenso indicado.' },
    ],
  },
  {
    title: 'Leituras apologéticas e harmonizações',
    links: [
      { label: 'GotQuestions.org', url: 'https://www.gotquestions.org/', note: 'Respostas evangélicas conservadoras a questões bíblicas.' },
      { label: 'Defending Inerrancy', url: 'https://defendinginerrancy.com/', note: 'Argumentos de defesa da inerrância e harmonização.' },
      { label: 'Bereianos', url: 'https://bereianos.com.br/', note: 'Artigos teológicos e apologéticos em português.' },
      { label: 'Logos Apologética', url: 'https://logosapologetica.com/', note: 'Conteúdo apologético em português; avalie as fontes citadas em cada artigo.' },
    ],
  },
  {
    title: 'Bibliotecas e dados abertos',
    links: [
      { label: 'Parser de referências bíblicas (MIT)', url: 'https://github.com/openbibleinfo/Bible-Passage-Reference-Parser', note: 'Biblioteca usada pela busca para interpretar referências em português.' },
      { label: 'Idiomas do parser (MIT)', url: 'https://github.com/openbibleinfo/Bible-Passage-Reference-Parser-Languages', note: 'Dados linguísticos complementares; conferir versão e cobertura antes de usar.' },
      { label: 'Referências cruzadas — repositório', url: 'https://github.com/trekhleb/bible-cross-references', note: 'Código MIT; dados de referências têm atribuição/licença própria (OpenBible.info, CC BY 4.0).' },
      { label: 'Cross-reference JSON', url: 'https://github.com/josephilipraja/bible-cross-reference-json', note: 'Base alternativa indicada para relações entre versículos; verificar proveniência e licença antes de importar.' },
      { label: 'Textos bíblicos em JSON/XML', url: 'https://github.com/thiagobodruk/bible', note: 'O MIT cobre o formato/código do repositório, não os direitos de cada tradução; não importar sem checar licença individual.' },
      { label: 'JSON Bible', url: 'https://github.com/vassbo/json-bible', note: 'Schema e utilitários; verificar origem e direitos dos textos antes de reutilizar.' },
      { label: 'BibleJS', url: 'https://github.com/BibleJS', note: 'Ferramentas JavaScript para referências bíblicas.' },
    ],
  },
];

export function ContextPanel({ entry, books, onOpenPassage }: ContextPanelProps) {
  const [activeTab, setActiveTab] = useState<'historical' | 'apologetic'>('historical');
  const [retryKey, setRetryKey] = useState(0);
  const [remoteState, setRemoteState] = useState<{
    entryId: string;
    status: 'ready' | 'error';
    payload: EntryContextPayload | null;
  } | null>(null);

  const hasInlineContext = Boolean(entry.historicalContext && entry.apologeticPerspective);

  useEffect(() => {
    if (hasInlineContext) return;

    let cancelled = false;
    loadEntryContext(entry)
      .then((payload) => {
        if (cancelled) return;
        setRemoteState({ entryId: entry.id, status: 'ready', payload });
      })
      .catch(() => {
        if (cancelled) return;
        setRemoteState({ entryId: entry.id, status: 'error', payload: null });
      });

    return () => {
      cancelled = true;
    };
  }, [entry, hasInlineContext, retryKey]);

  const currentRemote = remoteState?.entryId === entry.id ? remoteState : null;
  const status: 'loading' | 'ready' | 'error' = hasInlineContext
    ? 'ready'
    : currentRemote
      ? currentRemote.status
      : 'loading';

  const historicalContext = entry.historicalContext ?? currentRemote?.payload?.historicalContext;
  const apologeticPerspective =
    entry.apologeticPerspective ?? currentRemote?.payload?.apologeticPerspective;
  const contextSources = entry.contextSources ?? currentRemote?.payload?.contextSources;

  const crossReferenceOsis = entry.passages
    .map((passage) => toOsisReference(passage.ref))
    .filter((osis): osis is string => Boolean(osis))
    .join(',');
  const crossReferenceUrl = crossReferenceOsis
    ? `https://trekhleb.dev/bible-cross-references/pt/?ref=${encodeURIComponent(crossReferenceOsis)}`
    : null;
  const relatedCrossReferences = curatedCrossReferences[entry.id] ?? [];

  const historicalSourcesList =
    contextSources?.filter((source) => source.approach === 'historical') ?? [];
  const apologeticSourcesList =
    contextSources?.filter((source) => source.approach === 'apologetic') ?? [];

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-sm print:overflow-visible print:shadow-none print:border-0 print:rounded-none">
      <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-2.5 sm:px-4 pt-2.5 sm:pt-3 gap-1.5 sm:gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('historical')}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium rounded-t-lg transition-colors cursor-pointer border-b-2 text-left leading-tight ${
            activeTab === 'historical'
              ? 'bg-[var(--bg-surface)] text-[var(--text-accent)] border-amber-500'
              : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
          }`}
        >
          <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          Contexto Histórico &amp; Cultural
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('apologetic')}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-[11px] sm:text-xs font-medium rounded-t-lg transition-colors cursor-pointer border-b-2 text-left leading-tight ${
            activeTab === 'apologetic'
              ? 'bg-[var(--bg-surface)] text-[var(--text-accent)] border-amber-500'
              : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          Visão Apologética &amp; Teológica
        </button>
      </div>

      <div className="p-3.5 sm:p-5 space-y-4 print:p-0 print:space-y-6">
        <div className="flex flex-wrap items-center gap-1.5 print:hidden" aria-label="Passagens contextualizadas">
          <span className="text-[11px] text-[var(--text-muted)] mr-1">Ligado a:</span>
          {(historicalContext?.passageRefs ?? entry.passages.map((passage) => passage.ref)).map((ref) => (
            <span
              key={ref}
              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
            >
              {ref}
            </span>
          ))}
        </div>

        {/* Historical Context Section (always in DOM for print) */}
        <section
          className={
            activeTab === 'historical'
              ? 'space-y-4 text-xs sm:text-sm'
              : 'hidden print:block space-y-4 text-xs sm:text-sm'
          }
        >
          <h3 className="hidden print:flex items-center gap-2 font-display-serif text-base font-semibold text-[var(--text-primary)] border-b border-[var(--border-strong)] pb-1.5">
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            Contexto Histórico &amp; Cultural
          </h3>

          {historicalContext ? (
            <>
              <div className="space-y-1.5 break-inside-avoid">
                <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                  Fundo Histórico e Literário
                </h4>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {historicalContext.background}
                </p>
              </div>

              {historicalContext.historicalSources && historicalContext.historicalSources.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                    Análise Comparativa de Fontes
                  </h4>
                  <div className="space-y-2">
                    {historicalContext.historicalSources.map((item, idx) => {
                      const sourceTargets = onOpenPassage
                        ? extractBibleReferences(item.source, books)
                        : [];

                      return (
                        <div
                          key={idx}
                          className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1.5 break-inside-avoid"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)] text-xs">
                              {item.source}
                            </span>
                            {sourceTargets.length > 0 && onOpenPassage && (
                              <div className="flex flex-wrap items-center gap-2 print:hidden">
                                {sourceTargets.map((target) => (
                                  <button
                                    key={`${target.bookId}-${target.chapter}-${target.verse ?? ''}`}
                                    type="button"
                                    onClick={() =>
                                      onOpenPassage(
                                        target.bookId,
                                        target.chapter,
                                        target.verse
                                      )
                                    }
                                    title={`Abrir ${target.label} no leitor bíblico com destaque`}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-accent)] hover:underline underline-offset-4 cursor-pointer"
                                  >
                                    <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                                    <span>
                                      {sourceTargets.length > 1
                                        ? `Abrir ${target.label}`
                                        : target.verse
                                          ? `Abrir cap. ${target.chapter} (v. ${target.verse})`
                                          : `Abrir cap. ${target.chapter}`}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                          <p className="text-[var(--text-secondary)] leading-normal">
                            {item.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {historicalContext.archaeologicalEvidence && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 break-inside-avoid">
                  <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                    Evidências e Paralelos Arqueológicos
                  </h4>
                  <p className="text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-elevated)]/40 p-3 rounded-xl border border-[var(--border-subtle)]">
                    {historicalContext.archaeologicalEvidence}
                  </p>
                </div>
              )}
            </>
          ) : status === 'loading' ? (
            <p className="text-[var(--text-muted)] italic">
              Carregando análise histórico-literária e apologética...
            </p>
          ) : status === 'error' ? (
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-muted)] print:hidden">
              <span>Não foi possível carregar o contexto desta entrada.</span>
              <button
                type="button"
                onClick={() => {
                  setRemoteState(null);
                  setRetryKey((k) => k + 1);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <p className="text-[var(--text-muted)] italic">
              Ainda não há análise histórico-literária específica cadastrada para estas referências. Não usamos um texto padrão para preencher essa lacuna.
            </p>
          )}

          {historicalSourcesList.length > 0 && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 break-inside-avoid">
              <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Fontes adicionais — notas em português
              </h4>
              <ul className="space-y-2">
                {historicalSourcesList.map((source) => (
                  <li key={source.organization} className="text-xs text-[var(--text-secondary)]">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80"
                    >
                      {source.organization}
                    </a>
                    <span>: {source.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Apologetic Perspective Section (always in DOM for print) */}
        <section
          className={
            activeTab === 'apologetic'
              ? 'space-y-4 text-xs sm:text-sm print:pt-4 print:border-t print:border-[var(--border-subtle)]'
              : 'hidden print:block space-y-4 text-xs sm:text-sm print:pt-4 print:border-t print:border-[var(--border-subtle)]'
          }
        >
          <h3 className="hidden print:flex items-center gap-2 font-display-serif text-base font-semibold text-[var(--text-primary)] border-b border-[var(--border-strong)] pb-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            Visão Apologética &amp; Teológica
          </h3>

          {apologeticPerspective ? (
            <>
              <div className="space-y-1.5 break-inside-avoid">
                <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                  Implicações Teológicas e Hermenêuticas
                </h4>
                <p className="text-[var(--text-secondary)] leading-relaxed">
                  {apologeticPerspective.theologicalImplications}
                </p>
              </div>

              {apologeticPerspective.scholarlyDebate && apologeticPerspective.scholarlyDebate.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                  <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                    Perspectivas e Debate Acadêmico
                  </h4>
                  <div className="space-y-2">
                    {apologeticPerspective.scholarlyDebate.map((debate, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-1 break-inside-avoid"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--text-primary)] text-xs">
                            {debate.author}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] italic">
                            {debate.source}
                          </span>
                        </div>
                        <p className="text-[var(--text-secondary)] leading-normal">
                          {debate.argument}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {apologeticPerspective.practicalApplication && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1 break-inside-avoid">
                  <h4 className="font-display-serif text-sm font-medium text-[var(--text-primary)]">
                    Aplicação Exegética
                  </h4>
                  <p className="text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-elevated)]/40 p-3 rounded-xl border border-[var(--border-subtle)]">
                    {apologeticPerspective.practicalApplication}
                  </p>
                </div>
              )}
            </>
          ) : status === 'loading' ? (
            <p className="text-[var(--text-muted)] italic">
              Carregando análise histórico-literária e apologética...
            </p>
          ) : status === 'error' ? (
            <div className="flex flex-wrap items-center gap-2 text-[var(--text-muted)] print:hidden">
              <span>Não foi possível carregar o contexto desta entrada.</span>
              <button
                type="button"
                onClick={() => {
                  setRemoteState(null);
                  setRetryKey((k) => k + 1);
                }}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-accent)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          ) : (
            <p className="text-[var(--text-muted)] italic">
              Ainda não há uma leitura apologética específica cadastrada para estas referências. Não usamos um texto padrão para preencher essa lacuna.
            </p>
          )}

          {apologeticSourcesList.length > 0 && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3 break-inside-avoid">
              <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Fontes adicionais — notas em português
              </h4>
              <ul className="space-y-2">
                {apologeticSourcesList.map((source) => (
                  <li key={source.organization} className="text-xs text-[var(--text-secondary)]">
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80"
                    >
                      {source.organization}
                    </a>
                    <span>: {source.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Secondary Accordion 1: Ferramentas de Comparação (collapsed by default) */}
        <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 print:hidden">
          <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
            <span>Ferramentas de Comparação e Referências Cruzadas</span>
            <ChevronDown
              className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
              aria-hidden="true"
            />
          </summary>
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-subtle)]">
            <ul className="space-y-2 text-xs text-[var(--text-secondary)]">
            {crossReferenceUrl && (
              <li>
                <a
                  href={crossReferenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80"
                >
                  Explorar referências cruzadas no projeto Bible Cross-References
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Dados de{' '}
                  <a
                    href={crossReferenceData.attribution.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[var(--text-secondary)]"
                  >
                    OpenBible.info / Treasury of Scripture Knowledge
                  </a>{' '}
                  ({crossReferenceData.attribution.license}, captura {crossReferenceData.attribution.snapshot}). As conexões sugerem relações temáticas; não comprovam, por si, dependência histórica ou uma interpretação.
                </p>
              </li>
            )}
            {relatedCrossReferences.length > 0 && (
              <li>
                <p className="mb-1 text-[11px] font-medium text-[var(--text-secondary)]">
                  Conexões mais votadas nas referências desta entrada:
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {relatedCrossReferences.map((reference) => (
                    <li key={reference.osis}>
                      <a
                        href={`https://trekhleb.dev/bible-cross-references/pt/?ref=${encodeURIComponent(reference.osis)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`${reference.votes} votos de utilidade no conjunto de dados`}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                      >
                        {reference.label}
                        <span className="text-[var(--text-muted)]">· {reference.votes}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  A pontuação representa votos de utilidade dos leitores, não validação acadêmica ou histórica.
                </p>
              </li>
            )}
            <li>
              <a
                href="https://www.stepbible.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80"
              >
                Consultar hebraico, grego e léxicos no STEP Bible
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
              <span> — dados do STEP Bible sob CC BY 4.0; confira a licença e a edição de cada recurso utilizado.</span>
            </li>
            <li>
              <a href="https://www.blueletterbible.org/" target="_blank" rel="noopener noreferrer" className="text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80">Blue Letter Bible</a>
              {' · '}
              <a href="https://biblehub.com/" target="_blank" rel="noopener noreferrer" className="text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80">BibleHub</a>
              <span> — ferramentas externas de interlinear; idiomas e conteúdo podem variar.</span>
            </li>
            </ul>
          </div>
        </details>

        {/* Secondary Accordion 2: Biblioteca de Pesquisa (collapsed by default) */}
        <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/55 print:hidden">
          <summary className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
            <span>Biblioteca de Pesquisa e Dados (fontes categorizadas)</span>
            <ChevronDown
              className="w-4 h-4 text-[var(--text-muted)] transition-transform group-open:rotate-180 shrink-0"
              aria-hidden="true"
            />
          </summary>
          <div className="px-3.5 pb-3.5 pt-2.5 border-t border-[var(--border-subtle)] space-y-4">
            {RESEARCH_GROUPS.map((group) => (
              <section key={group.title} className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {group.title}
                </h4>
                <ul className="space-y-2">
                  {group.links.map((link) => (
                    <li key={link.label} className="text-xs text-[var(--text-secondary)]">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[var(--text-accent)] underline underline-offset-2 hover:opacity-80"
                      >
                        {link.label}
                      </a>
                      <span>: {link.note}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="text-[11px] text-[var(--text-muted)]">
              As descrições e sínteses desta interface são apresentadas em português. Os portais externos podem publicar em outros idiomas; não copiamos nem traduzimos integralmente materiais protegidos.
            </p>
          </div>
        </details>
      </div>
    </div>
  );
}
