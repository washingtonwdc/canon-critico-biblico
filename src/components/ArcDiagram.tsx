import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GitCompareArrows,
  Layers,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import type { AnnotationEntry, Book } from '../types/bible';
import {
  buildBookLayout,
  FOCUSED_BOOK_WIDTH,
  getPassageNormalizedX,
} from '../utils/bibleLayout';
import { CategoryIcon } from './CategoryIcon';

interface ArcDiagramProps {
  books: Book[];
  entries: AnnotationEntry[];
  selectedEntryId: string | null;
  selectedBookId: string | 'all';
  onSelectEntry: (entry: AnnotationEntry) => void;
  onSelectBook: (bookId: string | 'all') => void;
}

const DEFAULT_SVG_WIDTH = 1200;
const SVG_HEIGHT = 345;
// Enquadramento padrão equivalente ao zoom 140% (régua ampla ~86% do frame, sem espaço ocioso no topo)
const RULER_WIDTH_RATIO = 0.86;
const RULER_MARGIN_RATIO = (1 - RULER_WIDTH_RATIO) / 2;
const BASELINE_Y = 224;

interface HoverState {
  entry: AnnotationEntry;
  relX: number;
  relY: number;
  containerW: number;
  containerH: number;
}

interface BookHoverState {
  book: Book;
  count: number;
  relX: number;
  relY: number;
  containerW: number;
  containerH: number;
}

function getDefaultViewY(zoom: number): number {
  if (zoom <= 1) return 0;
  const viewH = SVG_HEIGHT / zoom;
  // Keep the baseline (224) and book names (~325) visible when zooming in
  return Math.max(0, Math.min(SVG_HEIGHT - viewH, 335 - viewH));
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
  const [svgWidth, setSvgWidth] = useState(DEFAULT_SVG_WIDTH);
  // Panorama canônico completo (100%) de Gênesis a Apocalipse na abertura
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextWidth = Math.max(
          820,
          Math.round(SVG_HEIGHT * (rect.width / rect.height))
        );
        setSvgWidth((prev) => (Math.abs(prev - nextWidth) > 2 ? nextWidth : prev));
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const paddingX = svgWidth * RULER_MARGIN_RATIO;
  const plotWidth = svgWidth * RULER_WIDTH_RATIO;
  const [viewOrigin, setViewOrigin] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const [hover, setHover] = useState<HoverState | null>(null);
  const [bookHover, setBookHover] = useState<BookHoverState | null>(null);
  const [onlyCrossTestament, setOnlyCrossTestament] = useState(false);
  const [hidePins, setHidePins] = useState(false);

  const { positions, byId } = useMemo(
    () => buildBookLayout(books, selectedBookId),
    [books, selectedBookId]
  );

  const booksById = useMemo(
    () => Object.fromEntries(books.map((b) => [b.id, b])),
    [books]
  );

  const countsByBook = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of entries) {
      const seen = new Set<string>();
      for (const p of e.passages) {
        if (!seen.has(p.bookId)) {
          seen.add(p.bookId);
          map[p.bookId] = (map[p.bookId] ?? 0) + 1;
        }
      }
    }
    return map;
  }, [entries]);

  const maxBookCount = useMemo(
    () => Math.max(1, ...Object.values(countsByBook)),
    [countsByBook]
  );

  const ntStartNorm = byId['mat']?.xStart ?? 0.78;
  const ntBoundaryX = paddingX + ntStartNorm * plotWidth;

  const { arcItems, totalArcsCount, totalPinsCount } = useMemo(() => {
    const items: Array<{
      entry: AnnotationEntry;
      xs: number[];
      arcs: Array<{ d: string; x1: number; x2: number; isCross: boolean }>;
    }> = [];
    const seenPins = new Set<string>();
    const dedupPins = entries.length > 1500;
    let arcsCount = 0;
    let pinsCount = 0;

    for (const entry of entries) {
      const xs = entry.passages.map(
        (p) => paddingX + getPassageNormalizedX(p.bookId, p.chapter, byId) * plotWidth
      );

      if (xs.length >= 2) {
        const anchorBook = booksById[entry.passages[0].bookId];
        const arcs: Array<{ d: string; x1: number; x2: number; isCross: boolean }> = [];
        const anchorX = xs[0];

        for (let i = 1; i < xs.length; i++) {
          const targetBook = booksById[entry.passages[i].bookId];
          const isCross =
            Boolean(anchorBook && targetBook) &&
            anchorBook.testament !== targetBook.testament;
          if (onlyCrossTestament && !isCross) continue;

          const targetX = xs[i];
          const dx = Math.abs(targetX - anchorX);
          const normDx = plotWidth > 0 ? dx / plotWidth : 0;
          const arcHeight = Math.min(282, Math.max(26, normDx * 432));
          const midX = (anchorX + targetX) / 2;
          const ctrlY = BASELINE_Y - arcHeight;
          arcs.push({
            x1: anchorX,
            x2: targetX,
            isCross,
            d: `M ${anchorX.toFixed(1)} ${BASELINE_Y} Q ${midX.toFixed(1)} ${ctrlY.toFixed(1)} ${targetX.toFixed(1)} ${BASELINE_Y}`,
          });
        }

        if (arcs.length > 0) {
          arcsCount += arcs.length;
          items.push({ entry, xs, arcs });
        }
      } else if (!hidePins && !onlyCrossTestament && entry.passages[0]) {
        if (dedupPins) {
          const p = entry.passages[0];
          const chapterBucket = Math.floor((p.chapter - 1) / 3);
          const key = `${entry.category}:${p.bookId}:${chapterBucket}`;
          if (seenPins.has(key)) continue;
          seenPins.add(key);
        }
        pinsCount++;
        items.push({ entry, xs, arcs: [] });
      }
    }

    return { arcItems: items, totalArcsCount: arcsCount, totalPinsCount: pinsCount };
  }, [entries, byId, booksById, onlyCrossTestament, hidePins, paddingX, plotWidth]);

  const clampOrigin = (x: number, y: number, targetZoom: number) => {
    const viewW = svgWidth / targetZoom;
    const viewH = SVG_HEIGHT / targetZoom;
    if (targetZoom <= 1) {
      return { x: 0, y: 0 };
    }
    return {
      x: Math.max(0, Math.min(svgWidth - viewW, x)),
      y: Math.max(0, Math.min(SVG_HEIGHT - viewH, y)),
    };
  };

  const applyZoom = (factor: number, focusNormX = 0.5) => {
    setZoom((prevZoom) => {
      const nextZoom = Math.max(1, Math.min(8, Number((prevZoom * factor).toFixed(2))));
      if (nextZoom <= 1) {
        setViewOrigin({ x: 0, y: 0 });
        return 1;
      }
      const prevW = svgWidth / prevZoom;
      const nextW = svgWidth / nextZoom;
      setViewOrigin((prev) => {
        const focalSvgX = prev.x + focusNormX * prevW;
        const nextX = focalSvgX - focusNormX * nextW;
        const nextY = prevZoom === 1 ? getDefaultViewY(nextZoom) : prev.y;
        return clampOrigin(nextX, nextY, nextZoom);
      });
      return nextZoom;
    });
  };

  const handleReset = () => {
    setZoom(1);
    setViewOrigin({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const rect = containerRef.current?.getBoundingClientRect();
    const focusNormX = rect ? (e.clientX - rect.left) / rect.width : 0.5;
    const factor = e.deltaY < 0 ? 1.25 : 0.8;
    applyZoom(factor, focusNormX);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    if ((e.target as HTMLElement).closest('[data-interactive="true"]')) return;
    setIsDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      originX: viewOrigin.x,
      originY: viewOrigin.y,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dxPx = e.clientX - dragStartRef.current.clientX;
    const dyPx = e.clientY - dragStartRef.current.clientY;
    if (Math.abs(dxPx) > 3 || Math.abs(dyPx) > 3) {
      dragStartRef.current.moved = true;
    }
    const viewW = svgWidth / zoom;
    const viewH = SVG_HEIGHT / zoom;
    const dxSvg = (dxPx / rect.width) * viewW;
    const dySvg = (dyPx / rect.height) * viewH;
    setViewOrigin(
      clampOrigin(
        dragStartRef.current.originX - dxSvg,
        dragStartRef.current.originY - dySvg,
        zoom
      )
    );
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const viewWidth = svgWidth / zoom;
  const viewHeight = SVG_HEIGHT / zoom;

  const getRelativeCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { relX: 0, relY: 0, containerW: 800, containerH: 400 };
    return {
      relX: clientX - rect.left,
      relY: clientY - rect.top,
      containerW: rect.width,
      containerH: rect.height,
    };
  };

  const tooltipStyle = useMemo(() => {
    const active = hover ?? bookHover;
    if (!active) return undefined;
    const tooltipW = hover ? 305 : 220;
    const tooltipH = hover ? 128 : 88;
    const left = Math.max(12, Math.min(active.containerW - tooltipW - 12, active.relX + 14));
    const top = Math.max(12, Math.min(active.containerH - tooltipH - 12, active.relY - tooltipH - 12));
    return { left, top, width: tooltipW };
  }, [hover, bookHover]);

  const activeId = hover?.entry.id ?? selectedEntryId;
  const baseArcOpacity = totalArcsCount > 300 ? 0.24 : totalArcsCount > 80 ? 0.42 : 0.65;
  const fontScale = Math.pow(zoom, 0.55);

  return (
    <section
      aria-label="Gráfico de Arcos Interativo das Escrituras"
      className="relative rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden w-full"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-xs font-medium text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)] tabular-nums">66</strong> livros
            {' · '}
            <strong className="text-[var(--text-primary)] tabular-nums">
              {totalArcsCount.toLocaleString('pt-BR')}
            </strong>{' '}
            arcos
            {totalPinsCount > 0 && (
              <>
                {' · '}
                <strong className="text-[var(--text-primary)] tabular-nums">
                  {totalPinsCount.toLocaleString('pt-BR')}
                </strong>{' '}
                marcadores
              </>
            )}
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyCrossTestament((v) => !v)}
              aria-pressed={onlyCrossTestament}
              title="Mostrar apenas arcos que ligam o Antigo ao Novo Testamento"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                onlyCrossTestament
                  ? 'bg-amber-500/18 text-[var(--text-accent)] border-amber-500/45'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" aria-hidden="true" />
              Apenas AT ↔ NT
            </button>

            <button
              type="button"
              onClick={() => setHidePins((v) => !v)}
              aria-pressed={hidePins}
              title="Ocultar marcadores isolados para ver apenas os arcos"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                hidePins
                  ? 'bg-amber-500/18 text-[var(--text-accent)] border-amber-500/45'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              Somente arcos
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedBookId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectBook('all')}
              aria-label={`Remover ampliação de ${booksById[selectedBookId]?.name}`}
              title={`O livro selecionado ocupa ${Math.round(FOCUSED_BOOK_WIDTH * 100)}% da régua. Clique para restaurar a escala canônica.`}
              className="mr-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-amber-500/15 text-[var(--text-accent)] border border-amber-500/35 hover:bg-amber-500/25 transition-colors cursor-pointer"
            >
              Faixa ampliada: {booksById[selectedBookId]?.name} ({Math.round(FOCUSED_BOOK_WIDTH * 100)}%) ×
            </button>
          )}
          <span className="text-xs text-[var(--text-muted)] tabular-nums mr-1">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom(1.4)}
            aria-label="Aumentar zoom"
            title="Aumentar zoom (ou Ctrl + Roda do mouse)"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => applyZoom(0.71)}
            disabled={zoom <= 1}
            aria-label="Diminuir zoom"
            className="p-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={zoom === 1 && viewOrigin.x === 0 && viewOrigin.y === 0}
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
        style={{ touchAction: zoom > 1 ? 'none' : 'pan-y' }}
        className={`relative w-full select-none ${
          zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <svg
          role="img"
          aria-label="Gráfico de arcos conectando passagens bíblicas por livro e capítulo"
          viewBox={`${viewOrigin.x} ${viewOrigin.y} ${viewWidth} ${viewHeight}`}
          shapeRendering={totalArcsCount > 300 ? 'optimizeSpeed' : 'auto'}
          className="w-full h-[180px] sm:h-[290px] md:h-[340px] lg:h-[400px] max-h-[60dvh] block"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Subtle horizontal height guides */}
          {[78, 152].map((gy) => (
            <line
              key={gy}
              x1={paddingX}
              y1={gy}
              x2={svgWidth - paddingX}
              y2={gy}
              stroke="var(--border-subtle)"
              strokeWidth={0.75 / fontScale}
            />
          ))}

          {/* Testament labels */}
          <text
            x={paddingX + (ntBoundaryX - paddingX) / 2}
            y={Math.max(20, viewOrigin.y + 18 / fontScale)}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize={11.5 / fontScale}
            fontWeight="500"
          >
            Antigo Testamento (39 livros)
          </text>
          <text
            x={ntBoundaryX + (svgWidth - paddingX - ntBoundaryX) / 2}
            y={Math.max(20, viewOrigin.y + 18 / fontScale)}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize={11.5 / fontScale}
            fontWeight="500"
          >
            Novo Testamento (27 livros)
          </text>

          {/* Testament divider */}
          <line
            x1={ntBoundaryX}
            y1={30}
            x2={ntBoundaryX}
            y2={BASELINE_Y + 34}
            stroke="var(--border-strong)"
            strokeWidth={1 / fontScale}
            strokeDasharray="3 4"
          />

          {/* Arcs & Pins layer */}
          <g>
            {arcItems.map(({ entry, xs, arcs }) => {
              const cat = CATEGORIES[entry.category];
              const isHighlighted = activeId === entry.id;
              const isDimmed = activeId !== null && !isHighlighted;
              const opacity = isHighlighted
                ? 1
                : isDimmed
                  ? 0.06
                  : arcs.length > 0
                    ? baseArcOpacity
                    : 0.45;
              const strokeW = (isHighlighted ? 2.6 : 1.15) / fontScale;

              return (
                <g
                  key={entry.id}
                  data-interactive="true"
                  className="cursor-pointer"
                  style={{
                    opacity,
                    transition: 'opacity 140ms ease',
                  }}
                  onMouseEnter={(e) => {
                    setBookHover(null);
                    setHover({ entry, ...getRelativeCoords(e.clientX, e.clientY) });
                  }}
                  onMouseMove={(e) =>
                    setHover({ entry, ...getRelativeCoords(e.clientX, e.clientY) })
                  }
                  onMouseLeave={() => setHover(null)}
                  onClick={() => onSelectEntry(entry)}
                >
                  {arcs.map((arc, idx) => (
                    <g key={idx}>
                      <path
                        d={arc.d}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={9 / fontScale}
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

                  {arcs.length === 0 && xs[0] !== undefined && (
                    <g>
                      <line
                        x1={xs[0]}
                        y1={BASELINE_Y}
                        x2={xs[0]}
                        y2={BASELINE_Y - 20}
                        stroke={cat.color}
                        strokeWidth={(isHighlighted ? 2.4 : 1.2) / fontScale}
                      />
                      <circle
                        cx={xs[0]}
                        cy={BASELINE_Y - 20}
                        r={(isHighlighted ? 4.8 : 2.8) / fontScale}
                        fill={cat.color}
                      />
                    </g>
                  )}

                  {isHighlighted &&
                    xs.map((x, idx) => (
                      <circle
                        key={idx}
                        cx={x}
                        cy={BASELINE_Y}
                        r={4.2 / fontScale}
                        fill={cat.color}
                        stroke="var(--bg-canvas)"
                        strokeWidth={1.2 / fontScale}
                      />
                    ))}
                </g>
              );
            })}
          </g>

          {/* 66 Books baseline + density bars */}
          <g>
            {positions.map((pos, idx) => {
              const x = paddingX + pos.xStart * plotWidth;
              const w = pos.width * plotWidth;
              const isSelectedBook = selectedBookId === pos.book.id;
              const isHoveredBook = bookHover?.book.id === pos.book.id;
              const isAT = pos.book.testament === 'AT';
              const bookCount = countsByBook[pos.book.id] ?? 0;
              const densityH =
                bookCount > 0
                  ? 8 + Math.round((bookCount / maxBookCount) * 18)
                  : 6;

              const screenWidthPx = w * zoom;
              const showLabel =
                screenWidthPx >= 15 || isSelectedBook || isHoveredBook;
              const labelText = pos.book.name;

              return (
                <g
                  key={pos.book.id}
                  data-interactive="true"
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelectedBook}
                  aria-label={
                    isSelectedBook
                      ? `Restaurar escala canônica de ${pos.book.name}`
                      : `Ampliar a faixa de ${pos.book.name}`
                  }
                  className="cursor-pointer focus:outline-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectBook(isSelectedBook ? 'all' : pos.book.id);
                    }
                  }}
                  onMouseEnter={(e) => {
                    setHover(null);
                    setBookHover({
                      book: pos.book,
                      count: bookCount,
                      ...getRelativeCoords(e.clientX, e.clientY),
                    });
                  }}
                  onMouseMove={(e) =>
                    setBookHover({
                      book: pos.book,
                      count: bookCount,
                      ...getRelativeCoords(e.clientX, e.clientY),
                    })
                  }
                  onMouseLeave={() => setBookHover(null)}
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
                    height={densityH}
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
                      y={BASELINE_Y + 38}
                      textAnchor="end"
                      transform={`rotate(-52 ${x + w / 2} ${BASELINE_Y + 38})`}
                      fill={
                        isSelectedBook || isHoveredBook
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)'
                      }
                      fontSize={12 / fontScale}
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

        {/* Viewport-safe Tooltip for Arcs */}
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

        {/* Viewport-safe Tooltip for Books */}
        {!hover && bookHover && tooltipStyle && (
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
            <p className="text-xs font-bold text-[var(--text-primary)]">
              {bookHover.book.name} ({bookHover.book.testament})
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
              {bookHover.book.chapters} capítulos ·{' '}
              <strong>{bookHover.count.toLocaleString('pt-BR')}</strong>{' '}
              {bookHover.count === 1 ? 'anotação' : 'anotações'}
            </p>
            <p className="text-[10px] text-[var(--text-accent)] mt-1">
              Clique para filtrar por este livro
            </p>
          </div>
        )}
      </div>

      {/* Bottom Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 text-[11px] text-[var(--text-muted)]">
        <div className="flex flex-wrap items-center gap-4">
          <span>Arcos: passagens conectadas</span>
          <span>Barras inferiores: densidade por livro</span>
          <span className="hidden sm:inline">
            {zoom > 1 ? 'Arraste para mover · ' : ''}Ctrl + Roda do mouse: zoom
          </span>
        </div>
        <div className="sm:hidden flex items-center gap-1">
          <Maximize2 className="w-3 h-3" aria-hidden="true" />
          <span>Use + / - acima para ampliar</span>
        </div>
      </div>
    </section>
  );
}
