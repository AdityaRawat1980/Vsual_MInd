import {
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  CloudOff,
  Code2,
  FileText,
  Film,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Link2,
  Loader2,
  PanelLeft,
  PanelRight,
  Pencil,
  PenTool,
  Plus,
  Redo2,
  Search,
  Share2,
  StickyNote,
  Table2,
  Undo2,
  AlertTriangle,
} from 'lucide-react';
import { useState } from 'react';
import type { PanelType } from '@visual-mind/shared';
import { useCanvasController } from '@/canvas/canvasController';
import { Button } from '@/components/ui/button';
import { useBoardStore } from '@/store/boardStore';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

const ALL_PANEL_OPTIONS: Array<{ type: PanelType; label: string; icon: typeof StickyNote }> = [
  { type: 'rich_text', label: 'Rich-text note', icon: FileText },
  { type: 'text', label: 'Text note', icon: StickyNote },
  { type: 'checklist', label: 'Checklist', icon: CheckSquare },
  { type: 'code', label: 'Code snippet', icon: Code2 },
  { type: 'image', label: 'Image panel', icon: ImageIcon },
  { type: 'pdf', label: 'PDF / Document', icon: FileText },
  { type: 'link', label: 'Link / Bookmark', icon: Link2 },
  { type: 'video', label: 'Video reference', icon: Film },
  { type: 'table', label: 'Table panel', icon: Table2 },
  { type: 'drawing', label: 'Drawing panel', icon: PenTool },
];

export function TopToolbar() {
  const { workspaces, activeWorkspaceId, updateBoardMeta } = useWorkspaceStore();
  const board = useBoardStore((s) => s.board);
  const syncStatus = useBoardStore((s) => s.syncStatus);
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
  const createPanel = useBoardStore((s) => s.createPanel);
  const setConnectingFromNoteId = useBoardStore((s) => s.setConnectingFromNoteId);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);

  const { viewMode, setViewMode, setSearchOpen, toggleSidebar, toggleProperties } = useUiStore();
  const { zoomPercent, resetZoom } = useCanvasController();

  const [morePanelsOpen, setMorePanelsOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  const handleRenameBoard = () => {
    if (!board) return;
    const next = window.prompt('Rename board', board.title);
    if (!next?.trim()) return;
    void updateBoardMeta(board.id, { title: next.trim() });
  };

  const handleShare = () => {
    void navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 1500);
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3">
      {/* Left: Breadcrumb & Sync Status */}
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          aria-label="Toggle workspace sidebar"
          className="h-8 w-8 shrink-0"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>

        <div className="flex min-w-0 items-center gap-1.5 text-xs">
          <span className="hidden truncate text-muted-foreground sm:inline">
            {activeWorkspace?.name ?? 'Workspace'}
          </span>
          <span className="hidden text-muted-foreground/60 sm:inline">/</span>
          <span className="truncate font-semibold text-foreground">
            {board?.title ?? 'Select a board'}
          </span>
          {board && (
            <button
              type="button"
              onClick={handleRenameBoard}
              className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Rename board"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Live Sync Indicator */}
        <div className="hidden items-center gap-1 rounded-full border border-border bg-secondary/50 px-2 py-0.5 text-[10px] text-muted-foreground xl:flex">
          {syncStatus === 'saving' && (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-[#E5B84B]" />
              <span>Saving</span>
            </>
          )}
          {(syncStatus === 'saved' || syncStatus === 'idle') && (
            <>
              <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              <span>Synced</span>
            </>
          )}
          {syncStatus === 'offline' && (
            <>
              <CloudOff className="h-3 w-3 text-amber-400" />
              <span>Offline</span>
            </>
          )}
          {(syncStatus === 'conflict' || syncStatus === 'error') && (
            <>
              <AlertTriangle className="h-3 w-3 text-destructive" />
              <span className="capitalize">{syncStatus}</span>
            </>
          )}
        </div>
      </div>

      {/* Center: Undo/Redo & Quick-Add Panel Pill Bar */}
      <div className="hidden items-center gap-1.5 lg:flex">
        <div className="flex items-center rounded-lg border border-border bg-secondary/40 p-0.5">
          <button
            type="button"
            onClick={() => undo()}
            title="Undo"
            className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => redo()}
            title="Redo"
            className="rounded p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative flex items-center gap-1 rounded-lg border border-border bg-secondary/40 p-0.5 text-xs">
          <button
            type="button"
            disabled={!board}
            onClick={() => createPanel('rich_text')}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-foreground hover:bg-secondary disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5 text-[#E5B84B]" />
            Note
          </button>
          <button
            type="button"
            disabled={!board}
            onClick={() => createPanel('image')}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
          >
            <ImageIcon className="h-3.5 w-3.5 text-emerald-400" />
            Image
          </button>
          <button
            type="button"
            disabled={!board}
            onClick={() => createPanel('code')}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
          >
            <Code2 className="h-3.5 w-3.5 text-emerald-400" />
            Code
          </button>
          <button
            type="button"
            disabled={!board || selectedNoteIds.length === 0}
            onClick={() => {
              if (selectedNoteIds[0]) setConnectingFromNoteId(selectedNoteIds[0]);
            }}
            title={
              selectedNoteIds.length === 0
                ? 'Select a panel first to connect'
                : 'Connect selected panel'
            }
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-muted-foreground hover:bg-secondary hover:text-[#E5B84B] disabled:opacity-40"
          >
            <Link2 className="h-3.5 w-3.5 text-[#E5B84B]" />
            Connect
          </button>

          <button
            type="button"
            disabled={!board}
            onClick={() => setMorePanelsOpen((prev) => !prev)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="More panel types"
          >
            <ChevronDown className="h-3.5 w-3.5" />
          </button>

          {morePanelsOpen && (
            <div className="absolute right-0 top-9 z-40 w-48 rounded-xl border border-border bg-card p-1.5 shadow-2xl">
              {ALL_PANEL_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => {
                      setMorePanelsOpen(false);
                      createPanel(opt.type);
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-secondary"
                  >
                    <Icon className="h-3.5 w-3.5 text-emerald-400" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right: Graph View Toggle, Search, Zoom %, Share, Properties Toggle */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode(viewMode === 'canvas' ? 'graph' : 'canvas')}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
            viewMode === 'graph'
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
              : 'border-border bg-secondary/60 text-foreground hover:bg-secondary'
          }`}
        >
          {viewMode === 'graph' ? (
            <>
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Canvas view</span>
            </>
          ) : (
            <>
              <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Graph view</span>
            </>
          )}
        </button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setSearchOpen(true)}
          aria-label="Global search"
          className="h-8 w-8"
        >
          <Search className="h-4 w-4" />
        </Button>

        <button
          type="button"
          onClick={resetZoom}
          title="Reset zoom to 100%"
          className="hidden h-8 items-center rounded-lg border border-border bg-secondary/50 px-2.5 font-mono text-[11px] text-muted-foreground hover:text-foreground sm:inline-flex"
        >
          {zoomPercent}%
        </button>

        <Button
          size="sm"
          onClick={handleShare}
          className="h-8 bg-[#E5B84B] px-3 text-xs font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{copiedShare ? 'Copied!' : 'Share'}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleProperties}
          aria-label="Toggle properties panel"
          className="h-8 w-8 shrink-0"
        >
          <PanelRight className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
