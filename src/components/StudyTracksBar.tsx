import { ArrowRight, BookOpen, ChevronDown, Clock, Compass, X } from 'lucide-react';
import { STUDY_TRACKS, type StudyTrack } from '../data/studyTracks';

interface StudyTracksBarProps {
  activeTrackId: string | null;
  onSelectTrack: (trackId: string | null) => void;
  tracks?: StudyTrack[];
  availableEntryIds?: ReadonlySet<string>;
}

function getTrackCount(track: StudyTrack, availableEntryIds?: ReadonlySet<string>): number {
  if (!availableEntryIds) {
    return track.entryIds.length;
  }
  return track.entryIds.filter((id) => availableEntryIds.has(id)).length;
}

export function StudyTracksBar({
  activeTrackId,
  onSelectTrack,
  tracks = STUDY_TRACKS,
  availableEntryIds,
}: StudyTracksBarProps) {
  const activeTrack = activeTrackId
    ? (tracks.find((track) => track.id === activeTrackId) ?? null)
    : null;

  return (
    <section aria-label="Trilhas guiadas de estudo" className="space-y-3">
      {activeTrack && (
        <div
          className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderLeftWidth: '3px',
            borderLeftColor: activeTrack.categoryAccent,
          }}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span
                className="inline-flex items-center gap-1.5 font-medium"
                style={{ color: activeTrack.categoryAccent }}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Trilha ativa
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {getTrackCount(activeTrack, availableEntryIds)} passagens
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" aria-hidden="true" />~{activeTrack.estimatedMinutes} min
              </span>
            </div>

            <h2 className="font-display-serif text-base sm:text-lg font-medium text-[var(--text-primary)] leading-snug">
              {activeTrack.title}
            </h2>

            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed max-w-[74ch]">
              {activeTrack.description}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectTrack(null)}
            className="self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:border-[var(--text-accent)] hover:text-[var(--text-accent)] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            Sair da trilha
          </button>
        </div>
      )}

      <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <summary className="list-none flex items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5 cursor-pointer select-none hover:bg-[var(--bg-elevated)]/60 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
            <span className="font-display-serif text-[15px] sm:text-base font-medium text-[var(--text-primary)] truncate">
              Trilhas Guiadas de Estudo · {tracks.length} dossiês curados
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
            <span className="hidden sm:inline">
              {activeTrack ? 'Trocar trilha' : 'Explorar percursos'}
            </span>
            <ChevronDown
              className="w-4 h-4 transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </span>
        </summary>

        <div className="border-t border-[var(--border-subtle)] p-4 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {tracks.map((track) => {
              const isActive = track.id === activeTrackId;
              const entryCount = getTrackCount(track, availableEntryIds);

              return (
                <button
                  key={track.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSelectTrack(isActive ? null : track.id)}
                  className={`group/card text-left flex flex-col justify-between rounded-lg p-4 border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--bg-elevated)] border-[var(--border-strong)]'
                      : 'bg-[var(--bg-elevated)]/55 border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                  style={{
                    borderTopWidth: '2px',
                    borderTopColor: track.categoryAccent,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] mb-2">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <BookOpen className="w-3 h-3" aria-hidden="true" />
                        {entryCount} {entryCount === 1 ? 'entrada' : 'entradas'}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {track.estimatedMinutes} min
                      </span>
                    </div>

                    <h3 className="font-display-serif text-[15px] font-medium text-[var(--text-primary)] leading-snug group-hover/card:text-[var(--text-accent)] transition-colors">
                      {track.title}
                    </h3>

                    <p className="mt-1 text-xs text-[var(--text-muted)] leading-snug">
                      {track.subtitle}
                    </p>

                    <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                      {track.description}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-medium">
                    <span
                      style={{
                        color: isActive ? track.categoryAccent : 'var(--text-accent)',
                      }}
                    >
                      {isActive ? 'Trilha selecionada' : 'Iniciar trilha'}
                    </span>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover/card:text-[var(--text-accent)] transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </details>
    </section>
  );
}
