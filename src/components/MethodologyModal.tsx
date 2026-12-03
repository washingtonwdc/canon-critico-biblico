import { useEffect, useRef } from 'react';
import { BookOpen, Clock, Scale, ShieldCheck, X } from 'lucide-react';
import { BIBLE_VERSION_LIST } from '../utils/bibleVersions';

interface MethodologyModalProps {
  open: boolean;
  totalEntries: number;
  onClose: () => void;
}

export function MethodologyModal({
  open,
  totalEntries,
  onClose,
}: MethodologyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return false;
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="methodology-title"
      onClose={onClose}
      onPointerDown={(e) => {
        pressedOutsideRef.current = isOutside(e);
      }}
      onPointerUp={(e) => {
        if (pressedOutsideRef.current && isOutside(e)) {
          dialogRef.current?.close();
        }
        pressedOutsideRef.current = false;
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-2xl max-h-[calc(100dvh-2.5rem)] rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] p-0 shadow-2xl overflow-hidden open:flex open:flex-col print:hidden"
    >
      {open && (
        <>
          <header className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-accent)]">
                <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                Critérios Editoriais
              </span>
              <h2
                id="methodology-title"
                className="font-display-serif text-xl sm:text-2xl font-medium text-[var(--text-primary)] mt-0.5"
              >
                Metodologia &amp; Fontes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fechar metodologia e fontes"
              className="shrink-0 p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            <section className="space-y-1.5">
              <h3 className="font-display-serif text-base font-medium text-[var(--text-primary)]">
                Propósito e Neutralidade Comparativa
              </h3>
              <p>
                O <strong className="text-[var(--text-primary)]">Cânon Crítico</strong>{' '}
                é um atlas interativo de estudo bíblico comparativo que reúne{' '}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {totalEntries.toLocaleString('pt-BR')}
                </strong>{' '}
                análises distribuídas pelos 66 livros da Bíblia. O objetivo é
                permitir a leitura direta das passagens em contexto, contrastando
                tensões textuais sem impor uma conclusão única ao leitor.
              </p>
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                  Contexto Histórico &amp; Cultural
                </div>
                <p className="text-xs leading-relaxed">
                  Apresenta gênero literário, camadas redacionais, paralelos do
                  Antigo Oriente Próximo e evidências arqueológicas discutidas na
                  exegese histórico-crítica.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                  Visão Apologética &amp; Teológica
                </div>
                <p className="text-xs leading-relaxed">
                  Apresenta as principais propostas de harmonização, respostas
                  teológicas clássicas, debates acadêmicos e leituras exegéticas
                  tradicionais para a mesma passagem.
                </p>
              </div>
            </section>

            <section className="space-y-2">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
                <h3 className="font-display-serif text-base font-medium text-[var(--text-primary)]">
                  10 Traduções em Português do Brasil
                </h3>
              </div>
              <p>
                A leitura paralela permite comparar o mesmo capítulo ou versículo
                entre traduções de equivalência formal, dinâmica e literária:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {BIBLE_VERSION_LIST.map((v) => (
                  <span
                    key={v.id}
                    className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                  >
                    <strong>{v.code}</strong> · {v.name}
                  </span>
                ))}
              </div>
            </section>

            <section className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <h3 className="font-display-serif text-base font-medium text-[var(--text-primary)]">
                Fontes de Indexação e Dados Abertos
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs">
                <li>
                  <strong>Mapeamento temático inicial:</strong> inspirado nos
                  índices públicos do <em>BibViz Project</em> e do{' '}
                  <em>Skeptic’s Annotated Bible (SAB)</em>, revisado e estruturado
                  em português com contrapontos histórico-críticos e apologéticos.
                </li>
                <li>
                  <strong>Referências cruzadas:</strong> OpenBible.info / Treasury
                  of Scripture Knowledge (CC BY 4.0).
                </li>
                <li>
                  <strong>Parser de referências bíblicas:</strong>{' '}
                  <code>bible-passage-reference-parser</code> (licença MIT).
                </li>
              </ul>
            </section>
          </div>
        </>
      )}
    </dialog>
  );
}
