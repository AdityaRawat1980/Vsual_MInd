import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  MoreHorizontal,
  Pencil,
  PenTool,
  Pin,
  StickyNote,
  Table2,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import {
  BaseBoxShapeUtil,
  HTMLContainer,
  Rectangle2d,
  T,
  type RecordProps,
  type TLBaseShape,
} from 'tldraw';
import type { NoteDto, PanelType } from '@visual-mind/shared';
import { PanelBody } from '@/components/panels/PanelBody';
import { useBoardStore } from '@/store/boardStore';

export type NotePanelShape = TLBaseShape<
  'note-panel',
  {
    w: number;
    h: number;
    noteId: string;
  }
>;

const PANEL_ICONS: Record<PanelType, typeof StickyNote> = {
  text: StickyNote,
  rich_text: FileText,
  image: ImageIcon,
  code: Code2,
  checklist: CheckSquare,
  pdf: FileText,
  link: Link2,
  video: Film,
  table: Table2,
  drawing: PenTool,
};

function NotePanelCard({
  note,
  width,
  height,
  isSelected,
  isEditing,
  onStartEdit,
  onStopEdit,
}: {
  note: NoteDto;
  width: number;
  height: number;
  isSelected: boolean;
  isEditing: boolean;
  onStartEdit: () => void;
  onStopEdit: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const updateNoteLocal = useBoardStore((s) => s.updateNoteLocal);
  const deleteNotesLocal = useBoardStore((s) => s.deleteNotesLocal);
  const duplicateNotesLocal = useBoardStore((s) => s.duplicateNotesLocal);
  const connectingFromNoteId = useBoardStore((s) => s.connectingFromNoteId);
  const setConnectingFromNoteId = useBoardStore((s) => s.setConnectingFromNoteId);
  const createConnectionLocal = useBoardStore((s) => s.createConnectionLocal);
  const connectionsById = useBoardStore((s) => s.connectionsById);
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);

  const Icon = PANEL_ICONS[note.panelType] ?? StickyNote;

  const isNeighborOfSelected =
    !isSelected &&
    selectedNoteIds.length > 0 &&
    Object.values(connectionsById).some(
      (c) =>
        (selectedNoteIds.includes(c.sourceNoteId) && c.targetNoteId === note.id) ||
        (selectedNoteIds.includes(c.targetNoteId) && c.sourceNoteId === note.id)
    );

  const isConnectingSource = connectingFromNoteId === note.id;
  const isConnectingTarget = Boolean(connectingFromNoteId && connectingFromNoteId !== note.id);

  const handleAnchorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!connectingFromNoteId) {
      setConnectingFromNoteId(note.id);
    } else if (connectingFromNoteId === note.id) {
      setConnectingFromNoteId(null);
    } else {
      createConnectionLocal(connectingFromNoteId, note.id);
    }
  };

  return (
    <div
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (!isEditing) onStartEdit();
      }}
      onClick={(e) => {
        if (isConnectingTarget) {
          e.stopPropagation();
          createConnectionLocal(connectingFromNoteId!, note.id);
        }
      }}
      style={{
        width,
        height: note.isCollapsed ? 52 : height,
        backgroundColor: note.style.backgroundColor || '#141D1A',
      }}
      className={`group relative flex flex-col rounded-xl border text-foreground shadow-lg transition-shadow ${
        isEditing
          ? 'border-emerald-400 ring-2 ring-emerald-400/40 shadow-[0_0_28px_rgba(52,211,153,0.16)]'
          : isConnectingSource
            ? 'border-[#E5B84B] ring-2 ring-emerald-400/50'
            : isSelected
              ? 'border-[#E5B84B] ring-1 ring-[#E5B84B]/60 shadow-[0_0_28px_rgba(229,184,75,0.14)]'
              : isNeighborOfSelected
                ? 'border-emerald-400/80 ring-1 ring-emerald-400/40'
                : isConnectingTarget
                  ? 'border-emerald-400 border-dashed cursor-crosshair hover:ring-2 hover:ring-emerald-400/50'
                  : 'border-border/90 hover:border-emerald-500/40'
      }`}
    >
      {/* Connection Handles (Left / Right / Top / Bottom) */}
      {(['top', 'right', 'bottom', 'left'] as const).map((side) => {
        const posClass =
          side === 'top'
            ? '-top-2 left-1/2 -translate-x-1/2'
            : side === 'right'
              ? 'top-1/2 -right-2 -translate-y-1/2'
              : side === 'bottom'
                ? '-bottom-2 left-1/2 -translate-x-1/2'
                : 'top-1/2 -left-2 -translate-y-1/2';
        return (
          <button
            key={side}
            type="button"
            title={
              isConnectingSource
                ? 'Cancel connection'
                : connectingFromNoteId
                  ? 'Click to connect here'
                  : 'Connect to another panel'
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={handleAnchorClick}
            className={`absolute z-10 h-4 w-4 rounded-full border-2 border-background transition-all hover:scale-125 md:h-3.5 md:w-3.5 ${posClass} ${
              isConnectingSource
                ? 'bg-emerald-400 opacity-100 scale-110'
                : isSelected || isConnectingTarget
                  ? 'bg-[#E5B84B] opacity-100'
                  : 'bg-emerald-400/90 opacity-0 group-hover:opacity-100'
            }`}
          />
        );
      })}

      {/* Panel Header */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border/50 px-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Icon
            className={`h-3.5 w-3.5 shrink-0 ${
              isEditing ? 'text-emerald-400' : isSelected ? 'text-[#E5B84B]' : 'text-emerald-400'
            }`}
          />
          {isEditing ? (
            <input
              value={note.title}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) => updateNoteLocal(note.id, { title: e.target.value })}
              className="min-w-0 flex-1 rounded bg-black/25 px-1.5 py-0.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          ) : (
            <span className="truncate text-xs font-semibold tracking-tight">{note.title}</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {note.isPinned && <Pin className="h-3 w-3 text-[#E5B84B]" />}
          {isEditing ? (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onStopEdit();
              }}
              className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 hover:bg-emerald-500/30"
              title="Finish editing (Esc)"
            >
              <Check className="h-3 w-3" />
              Done
            </button>
          ) : (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onStartEdit();
              }}
              className={`rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground ${
                isSelected ? 'opacity-100' : 'opacity-100 md:opacity-0 md:group-hover:opacity-100'
              }`}
              aria-label="Edit panel inline"
              title="Edit panel (or double-click)"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              updateNoteLocal(note.id, { isCollapsed: !note.isCollapsed });
            }}
            className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground"
            aria-label={note.isCollapsed ? 'Expand panel' : 'Collapse panel'}
          >
            {note.isCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              className="rounded p-1 text-muted-foreground hover:bg-white/10 hover:text-foreground"
              aria-label="Panel context menu"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
            {menuOpen && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute right-0 top-7 z-30 w-36 rounded-lg border border-border bg-card p-1 text-xs shadow-xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onStartEdit();
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-secondary"
                >
                  Edit content
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    updateNoteLocal(note.id, { isPinned: !note.isPinned });
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-secondary"
                >
                  <Pin className="h-3 w-3" />
                  {note.isPinned ? 'Unpin' : 'Pin note'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setConnectingFromNoteId(note.id);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-secondary"
                >
                  <Link2 className="h-3 w-3" />
                  Connect
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    duplicateNotesLocal([note.id]);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-secondary"
                >
                  <Copy className="h-3 w-3" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    deleteNotesLocal([note.id]);
                  }}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Panel Content */}
      {!note.isCollapsed && (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2.5">
          <PanelBody note={note} editable={isEditing} />
        </div>
      )}

      {/* Tags strip when present */}
      {!note.isCollapsed && note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 border-t border-border/40 px-3 py-1.5">
          {note.tags.slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-muted-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export class NotePanelShapeUtil extends BaseBoxShapeUtil<NotePanelShape> {
  static override type = 'note-panel' as const;
  static override props: RecordProps<NotePanelShape> = {
    w: T.number,
    h: T.number,
    noteId: T.string,
  };

  override canEdit(): boolean {
    return true;
  }

  override canResize(): boolean {
    return true;
  }

  override getDefaultProps(): NotePanelShape['props'] {
    return {
      w: 340,
      h: 260,
      noteId: '',
    };
  }

  override getGeometry(shape: NotePanelShape): Rectangle2d {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.h,
      isFilled: true,
    });
  }

  override getIndicatorPath(shape: NotePanelShape): Path2D {
    const path = new Path2D();
    path.roundRect(0, 0, shape.props.w, shape.props.h, 12);
    return path;
  }

  override component(shape: NotePanelShape) {
    const note = useBoardStore((s) => s.notesById[shape.props.noteId]);
    const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
    const editingNoteId = useBoardStore((s) => s.editingNoteId);
    const setEditingNoteId = useBoardStore((s) => s.setEditingNoteId);

    if (!note) {
      return <HTMLContainer />;
    }

    const isSelected = selectedNoteIds.includes(note.id);
    const isEditing = editingNoteId === note.id;

    return (
      <HTMLContainer style={{ pointerEvents: 'all' }}>
        <NotePanelCard
          note={note}
          width={shape.props.w}
          height={shape.props.h}
          isSelected={isSelected}
          isEditing={isEditing}
          onStartEdit={() => {
            this.editor.setEditingShape(shape.id);
            setEditingNoteId(note.id);
          }}
          onStopEdit={() => {
            this.editor.setEditingShape(null);
            setEditingNoteId(null);
          }}
        />
      </HTMLContainer>
    );
  }
}
