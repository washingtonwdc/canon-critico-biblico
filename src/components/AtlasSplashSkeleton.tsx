interface AtlasSplashSkeletonProps {
  progress: number | null;
}

const SILHOUETTE_ARCS = [
  { d: 'M 95 270 Q 320 95 545 270', color: 'var(--accent-contradicoes)', opacity: 0.24 },
  { d: 'M 140 270 Q 485 48 830 270', color: 'var(--accent-ciencia)', opacity: 0.2 },
  { d: 'M 215 270 Q 590 78 965 270', color: 'var(--accent-contradicoes)', opacity: 0.2 },
  { d: 'M 310 270 Q 560 135 810 270', color: 'var(--accent-violencia)', opacity: 0.18 },
  { d: 'M 420 270 Q 745 92 1070 270', color: 'var(--accent-mulheres)', opacity: 0.18 },
  { d: 'M 640 270 Q 860 140 1080 270', color: 'var(--accent-outros)', opacity: 0.2 },
];

export function AtlasSplashSkeleton({ progress }: AtlasSplashSkeletonProps) {
  const pct = progress !== null ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  return (
    <div className="space-y-6">
      {/* Main Atlas Frame Placeholder (matches ArcDiagram proportions to prevent CLS) */}
      <section
        aria-label="Carregando atlas interativo"
        className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden min-h-[340px] sm:min-h-[410px] flex items-center justify-center"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 320"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 w-full h-full pointer-events-none select-none"
        >
          {SILHOUETTE_ARCS.map((arc, idx) => (
            <path
              key={idx}
              d={arc.d}
              fill="none"
              stroke={arc.color}
              strokeWidth="1.75"
              strokeLinecap="round"
              opacity={arc.opacity}
            />
          ))}

          {/* 66-book baseline silhouette */}
          <g opacity="0.35">
            {Array.from({ length: 66 }, (_, idx) => {
              const x = 60 + (idx * 1080) / 66;
              const width = 1080 / 66 - 2;
              const fill = idx < 39 ? 'var(--book-at-even)' : 'var(--book-nt-even)';
              return (
                <rect
                  key={idx}
                  x={x}
                  y={272}
                  width={Math.max(4, width)}
                  height={8}
                  rx={2}
                  fill={fill}
                />
              );
            })}
          </g>
        </svg>

        {/* Subtle radial scrim for legible editorial typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_center,var(--bg-surface)_22%,transparent_82%)] opacity-90 pointer-events-none"
        />

        <div className="relative z-10 max-w-lg mx-auto px-6 py-10 text-center space-y-4">
          <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[var(--text-accent)]">
            Atlas Crítico das Escrituras
          </p>

          <h2 className="font-display-serif text-3xl sm:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
            Cânon Crítico
          </h2>

          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            66 livros · 8.415 análises histórico-críticas e apologéticas · 10 traduções em português
          </p>

          <div className="pt-2 flex flex-col items-center gap-2.5">
            <progress
              className="canon-progress w-64 max-w-full"
              aria-label="Carregando acervo do Cânon Crítico"
              {...(pct !== null ? { value: pct, max: 100 } : {})}
            />
            <p
              role="status"
              aria-live="polite"
              className="text-xs text-[var(--text-muted)] tabular-nums"
            >
              {pct !== null
                ? `Carregando acervo… ${pct}%`
                : 'Preparando 8.415 passagens e referências cruzadas…'}
            </p>
          </div>
        </div>
      </section>

      {/* Catalog Grid Skeleton (prevents empty-state flash & layout shift) */}
      <div
        aria-hidden="true"
        className="grid grid-cols-1 lg:grid-cols-2 border-t border-[var(--border-subtle)]"
      >
        {Array.from({ length: 4 }, (_, idx) => (
          <div
            key={idx}
            className={`canon-skeleton p-5 sm:p-6 border-b border-[var(--border-subtle)] ${
              idx % 2 === 1 ? 'lg:border-l lg:border-l-[var(--border-subtle)]' : ''
            }`}
          >
            <div className="border-l-2 border-[var(--border-strong)] pl-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="h-3.5 w-28 rounded bg-[var(--bg-elevated)]" />
                <span className="h-3 w-14 rounded bg-[var(--bg-elevated)]" />
              </div>
              <span className="block h-5 w-4/5 rounded bg-[var(--bg-elevated)]" />
              <span className="block h-3.5 w-full rounded bg-[var(--bg-surface)]" />
              <div className="flex items-center gap-2 pt-1">
                <span className="h-5 w-24 rounded bg-[var(--bg-elevated)]" />
                <span className="h-5 w-24 rounded bg-[var(--bg-elevated)]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
