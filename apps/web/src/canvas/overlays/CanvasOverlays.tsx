import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileText,
  Film,
  Hand,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minus,
  MousePointer2,
  Pencil,
  PenTool,
  Pin,
  Plus,
  Redo2,
  Spline,
  StickyNote,
  Table2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useEditor, useValue } from 'tldraw';
import {
  CONNECTION_DIRECTIONS,
  CURVE_TYPES,
  PANEL_COLOR_PALETTE,
  RELATIONSHIP_LABELS,
  RELATIONSHIP_TYPES,
  type ConnectionDto,
  type NoteDto,
  type PanelType,
  type RelationshipType,
} from '@visual-mind/shared';
import { useBoardStore } from '@/store/boardStore';
import { useCanvasController } from '../canvasController';

const QUICK_PANEL_OPTIONS: Array<{ type: PanelType; label: string; icon: typeof StickyNote }> = [
  { type: 'rich_text', label: 'Rich Note', icon: FileText },
  { type: 'text', label: 'Quick Text', icon: StickyNote },
  { type: 'checklist', label: 'Checklist', icon: CheckSquare },
  { type: 'code', label: 'Code', icon: Code2 },
  { type: 'link', label: 'Link', icon: Link2 },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'table', label: 'Table', icon: Table2 },
  { type: 'drawing', label: 'Drawing', icon: PenTool },
  { type: 'pdf', label: 'PDF / Doc', icon: FileText },
  { type: 'video', label: 'Video', icon: Film },
];

function getAnchorPair(source: NoteDto, target: NoteDto) {
  const sH = source.isCollapsed ? 52 : source.geometry.height;
  const tH = target.isCollapsed ? 52 : target.geometry.height;

  const sCx = source.geometry.x + source.geometry.width / 2;
  const sCy = source.geometry.y + sH / 2;
  const tCx = target.geometry.x + target.geometry.width / 2;
  const tCy = target.geometry.y + tH / 2;

  const dx = tCx - sCx;
  const dy = tCy - sCy;

  if (Math.abs(dx) > Math.abs(dy)) {
    return dx >= 0
      ? {
          sx: source.geometry.x + source.geometry.width,
          sy: sCy,
          tx: target.geometry.x,
          ty: tCy,
          axis: 'x' as const,
        }
      : {
          sx: source.geometry.x,
          sy: sCy,
          tx: target.geometry.x + target.geometry.width,
          ty: tCy,
          axis: 'x' as const,
        };
  }

  return dy >= 0
    ? {
        sx: sCx,
        sy: source.geometry.y + sH,
        tx: tCx,
        ty: target.geometry.y,
        axis: 'y' as const,
      }
    : {
        sx: sCx,
        sy: source.geometry.y,
        tx: tCx,
        ty: target.geometry.y + tH,
        axis: 'y' as const,
      };
}

function buildConnectorPath(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  axis: 'x' | 'y',
  curveType: ConnectionDto['lineStyle']['curveType']
) {
  if (curveType === 'straight') {
    return {
      d: `M ${sx} ${sy} L ${tx} ${ty}`,
      midX: (sx + tx) / 2,
      midY: (sy + ty) / 2,
    };
  }

  if (curveType === 'orthogonal') {
    if (axis === 'x') {
      const mx = (sx + tx) / 2;
      return {
        d: `M ${sx} ${sy} L ${mx} ${sy} L ${mx} ${ty} L ${tx} ${ty}`,
        midX: mx,
        midY: (sy + ty) / 2,
      };
    }
    const my = (sy + ty) / 2;
    return {
      d: `M ${sx} ${sy} L ${sx} ${my} L ${tx} ${my} L ${tx} ${ty}`,
      midX: (sx + tx) / 2,
      midY: my,
    };
  }

  // Smooth cubic Bezier
  const dist = Math.max(40, Math.hypot(tx - sx, ty - sy) * 0.42);
  const c1x = axis === 'x' ? sx + (tx >= sx ? dist : -dist) : sx;
  const c1y = axis === 'y' ? sy + (ty >= sy ? dist : -dist) : sy;
  const c2x = axis === 'x' ? tx - (tx >= sx ? dist : -dist) : tx;
  const c2y = axis === 'y' ? ty - (ty >= sy ? dist : -dist) : ty;

  return {
    d: `M ${sx} ${sy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${tx} ${ty}`,
    midX: (sx + tx) / 2,
    midY: (sy + ty) / 2,
  };
}

export function CanvasOverlays({
  onOpenFullEditor,
}: {
  onOpenFullEditor: (noteId: string) => void;
}) {
  const editor = useEditor();
  const camera = useValue('camera', () => editor.getCamera(), [editor]);
  const currentToolId = useValue('currentToolId', () => editor.getCurrentToolId(), [editor]);
  const viewportPageBounds = useValue(
    'viewportBounds',
    () => editor.getViewportPageBounds(),
    [editor]
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number } | null>(null);

  const notesById = useBoardStore((s) => s.notesById);
  const connectionsById = useBoardStore((s) => s.connectionsById);
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
  const selectedConnectionIds = useBoardStore((s) => s.selectedConnectionIds);
  const editingNoteId = useBoardStore((s) => s.editingNoteId);
  const connectingFromNoteId = useBoardStore((s) => s.connectingFromNoteId);
  const setEditingNoteId = useBoardStore((s) => s.setEditingNoteId);
  const setSelectedConnections = useBoardStore((s) => s.setSelectedConnections);
  const setConnectingFromNoteId = useBoardStore((s) => s.setConnectingFromNoteId);
  const createPanel = useBoardStore((s) => s.createPanel);
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const duplicateNotesLocal = useBoardStore((s) => s.duplicateNotesLocal);
  const deleteNotesLocal = useBoardStore((s) => s.deleteNotesLocal);
  const updateConnectionLocal = useBoardStore((s) => s.updateConnectionLocal);
  const deleteConnectionLocal = useBoardStore((s) => s.deleteConnectionLocal);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const historyPast = useBoardStore((s) => s.historyPast);
  const historyFuture = useBoardStore((s) => s.historyFuture);

  const zoomPercent = useCanvasController((s) => s.zoomPercent);
  const fitToScreen = useCanvasController((s) => s.fitToScreen);
  const zoomIn = useCanvasController((s) => s.zoomIn);
  const zoomOut = useCanvasController((s) => s.zoomOut);
  const resetZoom = useCanvasController((s) => s.resetZoom);

  // Track cursor in canvas-local coordinates while drawing a connection
  useEffect(() => {
    if (!connectingFromNoteId) {
      setPointerPos(null);
      return;
    }
    const onPointerMove = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, [connectingFromNoteId]);

  const toScreen = (wx: number, wy: number) => ({
    x: (wx + camera.x) * camera.z,
    y: (wy + camera.y) * camera.z,
  });

  const notes = Object.values(notesById);
  const connections = Object.values(connectionsById);
  const selectedNote =
    selectedNoteIds.length === 1 ? notesById[selectedNoteIds[0]!] ?? null : null;
  const selectedConnection =
    selectedConnectionIds.length === 1
      ? connectionsById[selectedConnectionIds[0]!] ?? null
      : null;

  const containerWidth = containerRef.current?.clientWidth ?? 900;
  const containerHeight = containerRef.current?.clientHeight ?? 700;

  // Minimap bounds calculation (includes viewport so box remains visible)
  const minimapBounds = (() => {
    if (notes.length === 0) return { minX: -400, minY: -300, width: 1200, height: 800 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of notes) {
      minX = Math.min(minX, n.geometry.x);
      minY = Math.min(minY, n.geometry.y);
      maxX = Math.max(maxX, n.geometry.x + n.geometry.width);
      maxY = Math.max(maxY, n.geometry.y + (n.isCollapsed ? 52 : n.geometry.height));
    }
    const pad = 180;
    return {
      minX: minX - pad,
      minY: minY - pad,
      width: Math.max(600, maxX - minX + pad * 2),
      height: Math.max(400, maxY - minY + pad * 2),
    };
  })();

  const selectedToolbarPos = selectedNote
    ? toScreen(selectedNote.geometry.x, selectedNote.geometry.y)
    : null;

  // Compute midpoint for selected connection toolbar
  const selectedConnectionToolbarPos = (() => {
    if (!selectedConnection) return null;
    const src = notesById[selectedConnection.sourceNoteId];
    const tgt = notesById[selectedConnection.targetNoteId];
    if (!src || !tgt) return null;
    const anchors = getAnchorPair(src, tgt);
    const sPt = toScreen(anchors.sx, anchors.sy);
    const tPt = toScreen(anchors.tx, anchors.ty);
    const { midX, midY } = buildConnectorPath(
      sPt.x,
      sPt.y,
      tPt.x,
      tPt.y,
      anchors.axis,
      selectedConnection.lineStyle.curveType
    );
    return { x: midX, y: midY };
  })();

  // Compute live preview line when connecting from a panel
  const connectingSource = connectingFromNoteId ? notesById[connectingFromNoteId] : undefined;
  const livePreviewLine = (() => {
    if (!connectingSource || !pointerPos) return null;
    const h = connectingSource.isCollapsed ? 52 : connectingSource.geometry.height;
    const center = toScreen(
      connectingSource.geometry.x + connectingSource.geometry.width / 2,
      connectingSource.geometry.y + h / 2
    );
    return { sx: center.x, sy: center.y, tx: pointerPos.x, ty: pointerPos.y };
  })();

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 z-[220] overflow-hidden">
      {/* Connector SVG Layer in Canvas Coordinates */}
      <svg className="h-full w-full">
        <defs>
          <marker
            id="vm-arrow-emerald"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#34D399" />
          </marker>
          <marker
            id="vm-arrow-gold"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#E5B84B" />
          </marker>
        </defs>

        {connections.map((conn) => {
          const src = notesById[conn.sourceNoteId];
          const tgt = notesById[conn.targetNoteId];
          if (!src || !tgt) return null;

          const anchors = getAnchorPair(src, tgt);
          const sPt = toScreen(anchors.sx, anchors.sy);
          const tPt = toScreen(anchors.tx, anchors.ty);
          const { d, midX, midY } = buildConnectorPath(
            sPt.x,
            sPt.y,
            tPt.x,
            tPt.y,
            anchors.axis,
            conn.lineStyle.curveType
          );

          const isConnSelected = selectedConnectionIds.includes(conn.id);
          const isIncidentToSelectedNote =
            selectedNoteIds.includes(conn.sourceNoteId) ||
            selectedNoteIds.includes(conn.targetNoteId);

          const strokeColor = isConnSelected
            ? '#E5B84B'
            : isIncidentToSelectedNote
              ? '#E5B84B'
              : conn.lineStyle.color || '#34D399';

          const dashArray =
            conn.lineStyle.strokeStyle === 'dashed'
              ? '6 4'
              : conn.lineStyle.strokeStyle === 'dotted'
                ? '2 4'
                : undefined;

          const markerEnd =
            conn.direction === 'directed' || conn.direction === 'bidirectional'
              ? isConnSelected || isIncidentToSelectedNote
                ? 'url(#vm-arrow-gold)'
                : 'url(#vm-arrow-emerald)'
              : undefined;

          const markerStart =
            conn.direction === 'bidirectional'
              ? isConnSelected || isIncidentToSelectedNote
                ? 'url(#vm-arrow-gold)'
                : 'url(#vm-arrow-emerald)'
              : undefined;

          return (
            <g key={conn.id}>
              {/* Invisible thick hit target */}
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={18}
                className="pointer-events-auto cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedConnections([conn.id]);
                  editor.selectNone();
                }}
              />
              <path
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={
                  isConnSelected ? conn.lineStyle.strokeWidth + 1 : conn.lineStyle.strokeWidth
                }
                strokeDasharray={dashArray}
                markerEnd={markerEnd}
                markerStart={markerStart}
                opacity={isConnSelected || isIncidentToSelectedNote ? 1 : 0.78}
              />
              {conn.label && (
                <g
                  transform={`translate(${midX}, ${midY})`}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedConnections([conn.id]);
                    editor.selectNone();
                  }}
                >
                  <rect
                    x={-Math.max(36, conn.label.length * 3.6 + 12)}
                    y={-11}
                    width={Math.max(72, conn.label.length * 7.2 + 24)}
                    height={22}
                    rx={11}
                    fill="#0D1513"
                    stroke={isConnSelected ? '#E5B84B' : '#1E2B27'}
                    strokeWidth={1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isConnSelected ? '#E5B84B' : '#A7F3D0'}
                    fontSize={10.5}
                    fontWeight={500}
                  >
                    {conn.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {livePreviewLine && (
          <line
            x1={livePreviewLine.sx}
            y1={livePreviewLine.sy}
            x2={livePreviewLine.tx}
            y2={livePreviewLine.ty}
            stroke="#34D399"
            strokeWidth={2}
            strokeDasharray="6 4"
            markerEnd="url(#vm-arrow-emerald)"
          />
        )}
      </svg>

      {/* Empty Canvas Quick-Start Overlay */}
      {notes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div
            data-canvas-ui="true"
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="pointer-events-auto max-w-md rounded-2xl border border-border/80 bg-card/90 p-5 text-center shadow-2xl backdrop-blur"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Double-click or tap + Add to create a note
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Drag panels to organize ideas, connect handles to map relationships, or start with a template:
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {QUICK_PANEL_OPTIONS.slice(0, 5).map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => createPanel(opt.type)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-[#E5B84B]/60 hover:bg-secondary"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#E5B84B]" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Connecting Mode Helper Banner */}
      {connectingFromNoteId && (
        <div
          data-canvas-ui="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-emerald-400/50 bg-[#0D1513]/95 px-4 py-1.5 text-xs text-emerald-300 shadow-lg backdrop-blur"
        >
          Click any target panel to connect — or{' '}
          <button
            type="button"
            onClick={() => setConnectingFromNoteId(null)}
            className="font-semibold text-[#E5B84B] underline"
          >
            Cancel (Esc)
          </button>
        </div>
      )}

      {/* Contextual Floating Connection Toolbar */}
      {selectedConnection && selectedConnectionToolbarPos && (
        <div
          data-canvas-ui="true"
          style={{
            left: Math.max(12, Math.min(selectedConnectionToolbarPos.x - 140, Math.max(12, containerWidth - 310))),
            top: Math.max(12, Math.min(selectedConnectionToolbarPos.y - 48, Math.max(12, containerHeight - 100))),
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute flex max-w-[calc(100%-24px)] items-center gap-1.5 overflow-x-auto rounded-lg border border-[#E5B84B]/50 bg-[#0D1513]/95 px-2 py-1 text-xs shadow-xl backdrop-blur"
        >
          <select
            aria-label="Connection relationship"
            value={selectedConnection.relationshipType}
            onChange={(e) => {
              const rel = e.target.value as RelationshipType;
              updateConnectionLocal(selectedConnection.id, {
                relationshipType: rel,
                label: RELATIONSHIP_LABELS[rel],
              });
            }}
            className="h-6 rounded border border-border bg-secondary/70 px-1.5 text-[11px] text-foreground focus:outline-none"
          >
            {RELATIONSHIP_TYPES.map((type) => (
              <option key={type} value={type}>
                {RELATIONSHIP_LABELS[type]}
              </option>
            ))}
          </select>

          <button
            type="button"
            title={`Direction: ${selectedConnection.direction} (click to cycle)`}
            onClick={() => {
              const idx = CONNECTION_DIRECTIONS.indexOf(selectedConnection.direction);
              const next = CONNECTION_DIRECTIONS[(idx + 1) % CONNECTION_DIRECTIONS.length]!;
              updateConnectionLocal(selectedConnection.id, { direction: next });
            }}
            className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            {selectedConnection.direction === 'bidirectional' ? (
              <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
            ) : selectedConnection.direction === 'directed' ? (
              <ArrowRight className="h-3.5 w-3.5 text-[#E5B84B]" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            title={`Curve: ${selectedConnection.lineStyle.curveType} (click to cycle)`}
            onClick={() => {
              const idx = CURVE_TYPES.indexOf(selectedConnection.lineStyle.curveType);
              const next = CURVE_TYPES[(idx + 1) % CURVE_TYPES.length]!;
              updateConnectionLocal(selectedConnection.id, {
                lineStyle: { ...selectedConnection.lineStyle, curveType: next },
              });
            }}
            className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[11px] capitalize text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <Spline className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Delete connection (Del)"
            onClick={() => deleteConnectionLocal(selectedConnection.id)}
            className="rounded p-1 text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Contextual Floating Panel Toolbar above selected card */}
      {selectedNote && selectedToolbarPos && (
        <div
          data-canvas-ui="true"
          style={{
            left: Math.max(12, Math.min(selectedToolbarPos.x, Math.max(12, containerWidth - 340))),
            top: Math.max(8, Math.min(selectedToolbarPos.y - 44, Math.max(8, containerHeight - 100))),
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute flex max-w-[calc(100%-24px)] items-center gap-1 overflow-x-auto rounded-lg border border-[#E5B84B]/50 bg-[#0D1513]/95 px-2 py-1 text-xs shadow-xl backdrop-blur"
        >
          <button
            type="button"
            title={editingNoteId === selectedNote.id ? 'Finish editing (Esc)' : 'Edit inline'}
            onClick={() =>
              setEditingNoteId(editingNoteId === selectedNote.id ? null : selectedNote.id)
            }
            className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] font-medium ${
              editingNoteId === selectedNote.id
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
            }`}
          >
            {editingNoteId === selectedNote.id ? (
              <>
                <Check className="h-3 w-3" />
                Done
              </>
            ) : (
              <>
                <Pencil className="h-3 w-3" />
                Edit
              </>
            )}
          </button>

          <button
            type="button"
            title="Open full document editor"
            onClick={() => onOpenFullEditor(selectedNote.id)}
            className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Connect to another panel"
            onClick={() => setConnectingFromNoteId(selectedNote.id)}
            className="rounded p-1 text-emerald-400 hover:bg-white/10"
          >
            <Link2 className="h-3.5 w-3.5" />
          </button>

          <div className="mx-1 h-3.5 w-px bg-border" />

          {PANEL_COLOR_PALETTE.slice(0, 4).map((swatch) => (
            <button
              key={swatch.name}
              type="button"
              title={`Color: ${swatch.name}`}
              onClick={() =>
                updateNoteLocal(selectedNote.id, {
                  style: { ...selectedNote.style, backgroundColor: swatch.darkValue },
                })
              }
              style={{ backgroundColor: swatch.darkValue }}
              className={`h-3.5 w-3.5 rounded-full border ${
                selectedNote.style.backgroundColor === swatch.darkValue
                  ? 'border-[#E5B84B] ring-1 ring-[#E5B84B]'
                  : 'border-white/20'
              }`}
            />
          ))}

          <div className="mx-1 h-3.5 w-px bg-border" />

          <button
            type="button"
            title={selectedNote.isCollapsed ? 'Expand panel' : 'Collapse panel'}
            onClick={() =>
              updateNoteLocal(selectedNote.id, { isCollapsed: !selectedNote.isCollapsed })
            }
            className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            {selectedNote.isCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            title={selectedNote.isPinned ? 'Unpin panel' : 'Pin panel'}
            onClick={() =>
              updateNoteLocal(selectedNote.id, { isPinned: !selectedNote.isPinned })
            }
            className={`rounded p-1 hover:bg-white/10 ${
              selectedNote.isPinned ? 'text-[#E5B84B]' : 'text-muted-foreground'
            }`}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Duplicate panel"
            onClick={() => duplicateNotesLocal([selectedNote.id])}
            className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Delete panel (Del)"
            onClick={() => deleteNotesLocal([selectedNote.id])}
            className="rounded p-1 text-muted-foreground hover:bg-destructive/20 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Center Floating Canvas Dock */}
      <div
        data-canvas-ui="true"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute bottom-3 left-1/2 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-0.5 rounded-full border border-border bg-[#0D1513]/95 p-1 shadow-2xl backdrop-blur sm:bottom-4 sm:gap-1 sm:p-1.5"
      >
        <button
          type="button"
          onClick={() => editor.setCurrentTool('select')}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            currentToolId === 'select'
              ? 'bg-[#E5B84B] text-[#0D1513] shadow'
              : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
          }`}
          title="Select tool (V)"
          aria-label="Select tool"
        >
          <MousePointer2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => editor.setCurrentTool('hand')}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            currentToolId === 'hand'
              ? 'bg-[#E5B84B] text-[#0D1513] shadow'
              : 'text-muted-foreground hover:bg-white/10 hover:text-foreground'
          }`}
          title="Pan / Hand tool (H or hold Space)"
          aria-label="Pan tool"
        >
          <Hand className="h-4 w-4" />
        </button>

        <div className="mx-0.5 h-4 w-px bg-border" />

        {/* Quick-Add Panel Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((prev) => !prev)}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-500/20 px-3 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30"
            title="Add a new panel to the canvas"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>

          {addMenuOpen && (
            <div className="absolute bottom-11 left-1/2 z-40 grid w-64 max-w-[calc(100vw-24px)] -translate-x-1/2 grid-cols-2 gap-1 rounded-xl border border-border bg-card p-2 shadow-2xl">
              {QUICK_PANEL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setAddMenuOpen(false);
                      const created = createPanel(opt.type);
                      if (created) setEditingNoteId(created.id);
                    }}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-foreground hover:bg-secondary"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#E5B84B]" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mx-0.5 h-4 w-px bg-border" />

        <button
          type="button"
          onClick={() => undo()}
          disabled={historyPast.length === 0}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground disabled:opacity-35"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => redo()}
          disabled={historyFuture.length === 0}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground disabled:opacity-35"
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <div className="mx-0.5 hidden h-4 w-px bg-border sm:block" />

        {/* Zoom Controls */}
        <div className="hidden items-center gap-0.5 sm:flex">
          <button
            type="button"
            onClick={zoomOut}
            className="flex h-8 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            className="h-8 min-w-[44px] rounded-full px-1.5 font-mono text-[11px] text-muted-foreground hover:bg-white/10 hover:text-foreground"
            title="Reset zoom to 100%"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={zoomIn}
            className="flex h-8 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-white/10 hover:text-foreground"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={fitToScreen}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-foreground hover:bg-white/10"
          title="Fit all panels to screen"
        >
          <Maximize2 className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="hidden md:inline">Fit</span>
        </button>
      </div>

      {/* Bottom Right Minimap with Viewport Box */}
      <div
        data-canvas-ui="true"
        onPointerDown={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="pointer-events-auto absolute bottom-4 right-4 hidden h-28 w-44 overflow-hidden rounded-xl border border-border bg-[#0D1513]/90 p-1.5 shadow-xl backdrop-blur sm:block"
      >
        <svg
          viewBox={`${minimapBounds.minX} ${minimapBounds.minY} ${minimapBounds.width} ${minimapBounds.height}`}
          className="h-full w-full cursor-pointer"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const rx = (e.clientX - rect.left) / rect.width;
            const ry = (e.clientY - rect.top) / rect.height;
            const worldX = minimapBounds.minX + rx * minimapBounds.width;
            const worldY = minimapBounds.minY + ry * minimapBounds.height;
            editor.centerOnPoint({ x: worldX, y: worldY }, { animation: { duration: 200 } });
          }}
        >
          {notes.map((n) => (
            <rect
              key={n.id}
              x={n.geometry.x}
              y={n.geometry.y}
              width={n.geometry.width}
              height={n.isCollapsed ? 52 : n.geometry.height}
              rx={16}
              fill={selectedNoteIds.includes(n.id) ? '#E5B84B' : '#34D399'}
              opacity={selectedNoteIds.includes(n.id) ? 0.85 : 0.45}
            />
          ))}
          {/* Current Viewport Indicator */}
          <rect
            x={viewportPageBounds.minX}
            y={viewportPageBounds.minY}
            width={Math.max(10, viewportPageBounds.width)}
            height={Math.max(10, viewportPageBounds.height)}
            fill="rgba(229, 184, 75, 0.06)"
            stroke="#E5B84B"
            strokeWidth={Math.max(6, minimapBounds.width * 0.008)}
            strokeDasharray={`${Math.max(12, minimapBounds.width * 0.015)} ${Math.max(8, minimapBounds.width * 0.01)}`}
            rx={12}
          />
        </svg>
      </div>
    </div>
  );
}
