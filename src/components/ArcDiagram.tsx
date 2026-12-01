import { useMemo, useRef, useState } from 'react';
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import { buildBookLayout, getPassageNormalizedX } from '../utils/bibleLayout';
import { CategoryIcon } from './CategoryIcon';

interface ArcDiagramProps {
  books: Book[];
  entries: AnnotationEntry[];
  selectedEntryId: string | null;
  selectedBookId: string | 'all';
  onSelectEntry: (entry: AnnotationEntry) => void;
  onSelectBook: (bookId: string | 'all') => void;
}

const SVG_WIDTH = 1200;
const SVG_HEIGHT = 530;
const PADDING_X = 28;
const PLOT_WIDTH = SVG_WIDTH - PADDING_X * 2;
const BASELINE_Y = 415;

interface HoverState {
  entry: AnnotationEntry;
  clientX: number;
  clientY: number;
}

export function ArcDiagram({
  books,
  entries,
  selectedEntryId,
  selectedBookId,
  onSelectEntry,
  onSelectBook,
}: ArcDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0); // in SVG units
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; panX: number; moved: boolean } | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [hoveredBookId, setHoveredBookId] = useState<string | null>(null);

  const { positions, byId } = useMemo(() => buildBookLayout(books), [books]);

  const booksById = useMemo(
    () => Object.fromEntries(books.map((b) => [b.id, b])),
    [books]
  );

  // Split NT boundary for subtle visual marker
  const ntStartNorm = byId['mat']?.xStart ?? 0.78;
  const ntBoundaryX = PADDING_X + ntStartNorm * PLOT_WIDTH;

  const arcItems = useMemo(() => {
    const items: Array<{
      entry: AnnotationEntry;
      xs: number[];
      arcs: Array<{ d: string; x1: number; x2: number }>;
    }> = [];
    const seenPins = new Set<string>();
    const dedupPins = entries.length > 1500;

    for (const entry of entries) {
      const xs = entry.passages.map(
        (p) => PADDING_X + getPassageNormalizedX(p.bookId, p.chapter, byId) * PLOT_WIDTH
      );

      const arcs: Array<{ d: string; x1: number; x2: number }> = [];
      if (xs.length >= 2) {
        const anchorX = xs[0];
        for (let i = 1; i < xs.length; i++) {
          const targetX = xs[i];
          const dx = Math.abs(targetX - anchorX);
          const arcHeight = Math.min(350, Math.max(28, dx * 0.48));
          const midX = (anchorX + targetX) / 2;
          const ctrlY = BASELINE_Y - arcHeight;
          arcs.push({
            x1: anchorX,
            x2: targetX,
            d: `M ${anchorX.toFixed(1)} ${BASELINE_Y} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${targetX.toFixed(1)} ${BASELINE_Y}`,
          });
        }
        items.push({ entry, xs, arcs });
      } else if (entry.passages[0]) {
        if (dedupPins) {
          const p = entry.passages[0];
          const key = `${entry.category}:${p.bookId}:${p.chapter}`;
          if (seenPins.has(key)) continue;
          seenPins.add(key);
        }
        items.push({ entry, xs, arcs });
      }
    }

    return items;
  }, [entries, byId]);

  const clampPan = (nextPanX: number, targetZoom: number) => {
    if (targetZoom <= 1) return 0;
    const maxPan = ((targetZoom - 1) / targetZoom) * SVG_WIDTH * 0.52;
    return Math.max(-maxPan, Math.min(maxPan, nextPanX));
  };

  const handleZoom = (factor: number) => {
    setZoom((prev) => {
      const next = Math.max(1, Math.min(7, Number((prev * factor).toFixed(2))));
      setPanX((p) => clampPan(p, next));
      return next;
    });
  };

  const handleReset = () => {
    setZoom(1);
    setPanX(0);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.2 : 0.84;
    handleZoom(factor);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    // Do not hijack clicks on interactive arc/book buttons
    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, panX, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dxPx = e.clientX - dragStartRef.current.x;
    if (Math.abs(dxPx) > 3) dragStartRef.current.moved = true;
    const dxSvg = (dxPx / rect.width) * (SVG_WIDTH / zoom);
    setPanX(clampPan(dragStartRef.current.panX + dxSvg, zoom));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  // Compute viewBox for crisp vector zoom without blurry raster scaling
  const viewWidth = SVG_WIDTH / zoom;
  const viewX = SVG_WIDTH / 2 - viewWidth / 2 - panX;

  // Tooltip safe clamping relative to containerRef
  const tooltipStyle = useMemo(() => {
    if (!hover || !containerRef.current) return undefined;
    const rect = containerRef.current.getBoundingClientRect();
    const relX = hover.clientX - rect.left;
    const relY = hover.clientY - rect.top;
    const tooltipW = 300;
    const tooltipH = 128;
    const left = Math.max(12, Math.min(rect.width - tooltipW - 12, relX + 14));
    const top = Math.max(12, Math.min(rect.height - tooltipH - 12, relY - tooltipH - 12));
    return { left, top, width: tooltipW };
  }, [hover]);

  const activeId = hover?.entry.id ?? selectedEntryId;

  return (
    <section
      aria-label="Gráfico de Arcos Interativo das Escrituras"
      className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
    >
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            Linha do Cânon: <strong className="text-[var(--text-primary)] tabular-nums">66</strong> livros e{' '}
            <strong className="text-[var(--text-primary)] tabular-nums">1.189</strong> capítulos
          </span>
          <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
            Passe o mouse sobre um arco para isolar e clique para comparar os versículos
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedBookId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectBook('all')}
              className="mr-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/15 text-[var(--text-accent)] border border-amber-500/35 hover:bg-amber-500/25 transition-colors cursor-pointer"
            >
              Livro: {booksById[selectedBookId]?.name} ×
            </button>
          )}
          <span className="text-xs text-[var(--text-muted)] tabular-nums mr-1">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => handleZoom(1.35)}
            aria-label="Aumentar zoom"
            title="Aumentar zoom (ou Ctrl + Roda do mouse)"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.74)}
            disabled={zoom <= 1}
            aria-label="Diminuir zoom"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={zoom === 1 && panX === 0}
            aria-label="Resetar visualização"
            title="Resetar zoom e posição"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* SVG Canvas */}
      <div
        ref={containerRef}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative w-full select-none ${
          zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <svg
          role="img"
          aria-label="Gráfico de arcos conectando passagens bíblicas por livro e capítulo"
          viewBox={`${viewX} 0 ${viewWidth} ${SVG_HEIGHT}`}
          className="w-full h-[340px] sm:h-[430px] lg:h-[490px] block"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Testament labels */}
          <text
            x={PADDING_X + (ntBoundaryX - PADDING_X) / 2}
            y={26}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize={11.5 / Math.sqrt(zoom)}
            fontWeight="500"
          >
            Antigo Testamento (39 livros)
          </text>
          <text
            x={ntBoundaryX + (SVG_WIDTH - PADDING_X - ntBoundaryX) / 2}
            y={26}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize={11.5 / Math.sqrt(zoom)}
            fontWeight="500"
          >
            Novo Testamento (27 livros)
          </text>

          {/* Testament divider */}
          <line
            x1={ntBoundaryX}
            y1={36}
            x2={ntBoundaryX}
            y2={BASELINE_Y + 26}
            stroke="var(--border-strong)"
            strokeWidth={1 / Math.sqrt(zoom)}
            strokeDasharray="3 4"
          />

          {/* Arcs layer */}
          <g>
            {arcItems.map(({ entry, xs, arcs }) => {
              const cat = CATEGORIES[entry.category];
              const isHighlighted = activeId === entry.id;
              const isDimmed = activeId !== null && !isHighlighted;
              const baseOpacity = isHighlighted ? 1 : isDimmed ? 0.08 : 0.45;
              const strokeW = (isHighlighted ? 2.6 : 1.25) / Math.sqrt(zoom);

              return (
                <g
                  key={entry.id}
                  data-interactive="true"
                  className="cursor-pointer"
                  style={{
                    opacity: baseOpacity,
                    transition: 'opacity 140ms ease',
                  }}
                  onMouseEnter={(e) =>
                    setHover({ entry, clientX: e.clientX, clientY: e.clientY })
                  }
                  onMouseMove={(e) =>
                    setHover({ entry, clientX: e.clientX, clientY: e.clientY })
                  }
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onSelectEntry(entry)}
                >
                  {arcs.map((arc, idx) => (
                    <g key={idx}>
                      {/* Invisible wider hit target for effortless hovering */}
                      <path
                        d={arc.d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={10 / Math.sqrt(zoom)}
                      />
                      <path
                        d={arc.d}
                        fill="none"
                        stroke={cat.color}
                        strokeWidth={strokeW}
                        strokeLinecap="round"
                      />
                    </g>
                  ))}

                  {/* Single-passage stem markers for non-contradiction SAB items */}
                  {arcs.length === 0 && xs[0] !== undefined && (
                    <g>
                      <line
                        x1={xs[0]}
                        y1={BASELINE_Y}
                        x2={xs[0]}
                        y2={BASELINE_Y - 24}
                        stroke={cat.color}
                        strokeWidth={(isHighlighted ? 2.4 : 1.4) / Math.sqrt(zoom)}
                      />
                      <circle
                        cx={xs[0]}
                        cy={BASELINE_Y - 24}
                        r={(isHighlighted ? 5 : 3.2) / Math.sqrt(zoom)}
                        fill={cat.color}
                      />
                    </g>
                  )}

                  {/* Endpoint dots when highlighted */}
                  {isHighlighted &&
                    xs.map((x, idx) => (
                      <circle
                        key={idx}
                        cx={x}
                        cy={BASELINE_Y}
                        r={4.2 / Math.sqrt(zoom)}
                        fill={cat.color}
                        stroke="var(--bg-canvas)"
                        strokeWidth={1.2 / Math.sqrt(zoom)}
                      />
                    ))}
                </g>
              );
            })}
          </g>

          {/* 66 Books baseline */}
          <g>
            {positions.map((pos, idx) => {
              const x = PADDING_X + pos.xStart * PLOT_WIDTH;
              const w = pos.width * PLOT_WIDTH;
              const isSelectedBook = selectedBookId === pos.book.id;
              const isHoveredBook = hoveredBookId === pos.book.id;
              const isAT = pos.book.testament === 'AT';

              // Only show label when book has enough screen space to avoid overlap
              const screenWidthPx = w * zoom;
              const showLabel =
                screenWidthPx >= 15 || isSelectedBook || isHoveredBook;
              const labelText =
                screenWidthPx >= 42 ? pos.book.name : pos.book.abbrev;

              return (
                <g
                  key={pos.book.id}
                  data-interactive="true"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredBookId(pos.book.id)}
                  onMouseLeave={() => setHoveredBookId(null)}
                  onClick={() =>
                    onSelectBook(
                      selectedBookId === pos.book.id ? 'all' : pos.book.id
                    )
                  }
                >
                  <rect
                    x={x + 0.4}
                    y={BASELINE_Y + 2}
                    width={Math.max(1, w - 0.8)}
                    height={isSelectedBook || isHoveredBook ? 16 : 12}
                    rx={1.5}
                    fill={
                      isSelectedBook
                        ? 'var(--accent-contradicoes)'
                        : isHoveredBook
                          ? 'var(--book-hover)'
                          : isAT
                            ? idx % 2 === 0
                              ? 'var(--book-at-even)'
                              : 'var(--book-at-odd)'
                            : idx % 2 === 0
                              ? 'var(--book-nt-even)'
                              : 'var(--book-nt-odd)'
                    }
                  />

                  {showLabel && (
                    <text
                      x={x + w / 2}
                      y={BASELINE_Y + 26}
                      textAnchor="end"
                      transform={`rotate(-52 ${x + w / 2} ${BASELINE_Y + 26})`}
                      fill={
                        isSelectedBook || isHoveredBook
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)'
                      }
                      fontSize={9.5 / Math.sqrt(zoom)}
                      fontWeight={isSelectedBook ? '700' : '500'}
                    >
                      {labelText}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Viewport-safe Floating Tooltip */}
        {hover && tooltipStyle && (
          <div
            role="status"
            aria-live="off"
            style={{
              left: `${tooltipStyle.left}px`,
              top: `${tooltipStyle.top}px`,
              width: `${tooltipStyle.width}px`,
            }}
            className="pointer-events-none absolute z-20 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)]/95 backdrop-blur-md p-3 shadow-2xl"
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold"
                style={{
                  color: CATEGORIES[hover.entry.category].color,
                  backgroundColor: CATEGORIES[hover.entry.category].bgSubtle,
                }}
              >
                <CategoryIcon category={hover.entry.category} className="w-3 h-3" />
                {CATEGORIES[hover.entry.category].label}
              </span>
            </div>
            <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
              {hover.entry.title}
            </p>
            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)] truncate">
              {hover.entry.passages.map((p) => p.ref).join('  ↔  ')}
            </p>
          </div>
        )}

        {/* Mobile hint for zoom */}
        {zoom === 1 && (
          <div className="sm:hidden flex items-center justify-center gap-1.5 py-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-subtle)]">
            <Maximize2 className="w-3 h-3" aria-hidden="true" />
            <span>Use os botões + / - acima para ampliar livros específicos</span>
          </div>
        )}
      </div>
    </section>
  );
}
