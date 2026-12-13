import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, GitBranch, Layers, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import type { NoteDto } from '@visual-mind/shared';
import { LeftSidebar } from '@/components/layout/LeftSidebar';
import { RightPropertiesPanel } from '@/components/layout/RightPropertiesPanel';
import { TopToolbar } from '@/components/layout/TopToolbar';
import { Button } from '@/components/ui/button';
import { EditorModal } from '@/editor/EditorModal';
import { apiRequest } from '@/lib/apiClient';
import { useBoardStore } from '@/store/boardStore';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

const TldrawCanvasAdapter = lazy(() => import('@/canvas/TldrawCanvasAdapter').then((module) => ({ default: module.TldrawCanvasAdapter })));

function KnowledgeGraph({ onOpenNote }: { onOpenNote: (noteId: string) => void }) {
  const notes = useBoardStore((s) => Object.values(s.notesById));
  const connections = useBoardStore((s) => Object.values(s.connectionsById));
  const selectedNoteIds = useBoardStore((s) => s.selectedNoteIds);
  const setSelectedNotes = useBoardStore((s) => s.setSelectedNotes);
  const [query, setQuery] = useState('');
  const positions = useMemo(() => {
    const radius = Math.max(120, Math.min(300, notes.length * 24));
    return new Map(notes.map((note, index) => {
      const angle = (Math.PI * 2 * index) / Math.max(notes.length, 1) - Math.PI / 2;
      return [note.id, { x: 50 + Math.cos(angle) * radius, y: 50 + Math.sin(angle) * radius }];
    }));
  }, [notes]);
  const matched = notes.filter((note) => `${note.title} ${note.plainText} ${note.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const visibleIds = new Set(matched.map((note) => note.id));
  const focusedId = selectedNoteIds[0];
  const neighbours = new Set(connections.flatMap((edge) => edge.sourceNoteId === focusedId ? [edge.targetNoteId] : edge.targetNoteId === focusedId ? [edge.sourceNoteId] : []));

  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b1210]">
      <div className="absolute left-3 right-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-border bg-card/95 p-2 shadow-lg sm:left-4 sm:right-auto sm:top-4">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter this graph" className="min-w-0 flex-1 bg-transparent text-xs outline-none sm:w-44" />
        <span className="shrink-0 text-[10px] text-muted-foreground">{matched.length} nodes</span>
      </div>
      {notes.length === 0 ? (
        <div className="m-auto max-w-sm p-8 text-center"><GitBranch className="mx-auto h-8 w-8 text-emerald-400" /><h2 className="mt-3 font-semibold">Your graph starts with a note</h2><p className="mt-1 text-xs text-muted-foreground">Create a panel on the canvas and connect it to build your knowledge network.</p></div>
      ) : (
        <svg className="h-full w-full" viewBox="-800 -800 1600 1600" role="img" aria-label="Knowledge graph">
          <g transform="translate(0 0)">
            {connections.map((edge) => {
              const source = positions.get(edge.sourceNoteId); const target = positions.get(edge.targetNoteId);
              if (!source || !target || !visibleIds.has(edge.sourceNoteId) || !visibleIds.has(edge.targetNoteId)) return null;
              return <g key={edge.id}><line x1={(source.x - 50) * 2.5} y1={(source.y - 50) * 2.5} x2={(target.x - 50) * 2.5} y2={(target.y - 50) * 2.5} stroke={edge.lineStyle.color || '#34d399'} strokeOpacity=".45" strokeWidth="1.5" />{edge.label && <text x={(source.x + target.x - 100) * 1.25} y={(source.y + target.y - 100) * 1.25} fill="#a7f3d0" fontSize="9" textAnchor="middle">{edge.label}</text>}</g>;
            })}
            {notes.filter((note) => visibleIds.has(note.id)).map((note) => {
              const pos = positions.get(note.id)!; const x = (pos.x - 50) * 2.5; const y = (pos.y - 50) * 2.5;
              const active = note.id === focusedId; const neighbour = neighbours.has(note.id);
              return <g key={note.id} transform={`translate(${x} ${y})`} className="cursor-pointer" onClick={() => { setSelectedNotes([note.id]); onOpenNote(note.id); }}>
                <rect x="-76" y="-25" width="152" height="50" rx="12" fill={note.style.backgroundColor || '#141d1a'} stroke={active ? '#e5b84b' : neighbour ? '#34d399' : '#31413b'} strokeWidth={active ? 2 : 1.2} opacity={focusedId && !active && !neighbour ? .48 : 1} />
                <text textAnchor="middle" y="-2" fill="#f1f5f3" fontSize="11" fontWeight="600">{note.title.slice(0, 22)}{note.title.length > 22 ? '…' : ''}</text>
                <text textAnchor="middle" y="13" fill="#9ca9a2" fontSize="8">{note.panelType.replace('_', ' ')} · {note.tags.slice(0, 2).join(' · ')}</text>
              </g>;
            })}
          </g>
        </svg>
      )}
    </section>
  );
}

export function WorkspacePage() {
  const { viewMode, sidebarOpen, propertiesOpen, setViewMode, setSearchOpen, searchOpen, toggleProperties } = useUiStore();
  const { activeBoardId, loadWorkspaces, loading: workspaceLoading, error: workspaceError } = useWorkspaceStore();
  const { board, loadBoard, loading: boardLoading, error: boardError, notesById } = useBoardStore();
  const [editorNoteId, setEditorNoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NoteDto[]>([]);
  const [searching, setSearching] = useState(false);
  const openEditor = useCallback((noteId: string) => setEditorNoteId(noteId), []);

  useEffect(() => { void loadWorkspaces(); }, [loadWorkspaces]);
  useEffect(() => { if (activeBoardId) void loadBoard(activeBoardId); }, [activeBoardId, loadBoard]);
  useEffect(() => {
    if (!searchOpen || !searchQuery.trim()) { setSearchResults([]); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await apiRequest<{ results: NoteDto[] }>(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(response.results);
      } catch {
        setSearchResults(Object.values(notesById).filter((note) => `${note.title} ${note.plainText} ${note.tags.join(' ')}`.toLowerCase().includes(searchQuery.toLowerCase())));
      } finally { if (!controller.signal.aborted) setSearching(false); }
    }, 220);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [searchOpen, searchQuery, notesById]);

  const selectedEditorNote = editorNoteId ? notesById[editorNoteId] : undefined;
  const showEmpty = !workspaceLoading && !workspaceError && !activeBoardId;
  const openSearchResult = async (note: NoteDto) => {
    setSearchOpen(false);
    setSearchQuery('');
    if (note.boardId !== activeBoardId) {
      await useWorkspaceStore.getState().selectWorkspace(note.workspaceId);
      useWorkspaceStore.getState().setActiveBoardId(note.boardId);
      await loadBoard(note.boardId);
    }
    setViewMode('canvas');
    openEditor(note.id);
  };

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {sidebarOpen && <LeftSidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        <TopToolbar />
        {workspaceError && <div role="alert" className="m-3 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4" />{workspaceError}<Button variant="ghost" size="sm" onClick={() => void loadWorkspaces()}>Retry</Button></div>}
        <div className="flex min-h-0 flex-1">
          <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
            {boardLoading && <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80"><Loader2 className="h-5 w-5 animate-spin text-primary" /><span className="ml-2 text-xs text-muted-foreground">Opening board…</span></div>}
            {boardError && <div role="alert" className="m-auto flex max-w-md flex-col items-center gap-3 p-6 text-center"><AlertCircle className="h-7 w-7 text-destructive" /><p className="text-sm">{boardError}</p><Button onClick={() => activeBoardId && void loadBoard(activeBoardId)}>Try again</Button></div>}
            {showEmpty ? <div className="m-auto flex max-w-md flex-col items-center gap-3 p-8 text-center"><Layers className="h-9 w-9 text-primary" /><h1 className="text-lg font-semibold">Create your first board</h1><p className="text-xs text-muted-foreground">Choose a workspace and create a board to start collecting and connecting ideas.</p></div> : board && (viewMode === 'canvas' ? <Suspense fallback={<div className="m-auto flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin"/>Loading canvas…</div>}><TldrawCanvasAdapter onOpenFullEditor={openEditor} /></Suspense> : <KnowledgeGraph onOpenNote={openEditor} />)}
          </main>
          {propertiesOpen && <RightPropertiesPanel onOpenFullEditor={openEditor} />}
        </div>
        <nav aria-label="Mobile workspace navigation" className="flex min-h-[3rem] shrink-0 items-center justify-around border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
          <button type="button" onClick={() => setViewMode('canvas')} className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs ${viewMode === 'canvas' ? 'text-primary font-medium' : 'text-muted-foreground'}`}><Layers className="h-4 w-4"/>Canvas</button>
          <button type="button" onClick={() => setSearchOpen(true)} className="flex flex-1 items-center justify-center gap-1.5 py-2 text-xs text-muted-foreground"><Search className="h-4 w-4"/>Search</button>
          <button type="button" onClick={() => setViewMode('graph')} className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs ${viewMode === 'graph' ? 'text-primary font-medium' : 'text-muted-foreground'}`}><GitBranch className="h-4 w-4"/>Graph</button>
          <button type="button" onClick={toggleProperties} className={`flex flex-1 items-center justify-center gap-1.5 py-2 text-xs ${propertiesOpen ? 'text-primary font-medium' : 'text-muted-foreground'}`}><SlidersHorizontal className="h-4 w-4"/>Details</button>
        </nav>
      </div>
      {selectedEditorNote && <EditorModal note={selectedEditorNote} onClose={() => setEditorNoteId(null)} />}
      {searchOpen && <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-3 pt-4 sm:p-4 sm:pt-[12vh]" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}><div role="dialog" aria-modal="true" aria-label="Search notes" className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-card shadow-2xl"><div className="flex items-center gap-3 border-b border-border px-4"><Search className="h-4 w-4 text-muted-foreground"/><input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search notes, tags, and content…" className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none" onKeyDown={(event) => { if (event.key === 'Escape') setSearchOpen(false); }}/><button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)}><X className="h-4 w-4 text-muted-foreground"/></button></div><div className="max-h-[65dvh] overflow-auto p-2">{searching && <p className="p-3 text-xs text-muted-foreground">Searching…</p>}{!searching && searchQuery && searchResults.length === 0 && <p className="p-3 text-xs text-muted-foreground">No matching notes found.</p>}{searchResults.map((note) => <button type="button" key={note.id} onClick={() => void openSearchResult(note)} className="flex w-full items-start gap-3 rounded-lg p-3 text-left hover:bg-secondary"><Layers className="mt-0.5 h-4 w-4 text-primary"/><span className="min-w-0"><span className="block truncate text-sm font-medium">{note.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{note.plainText || note.tags.join(' · ') || note.panelType}</span></span></button>)}</div></div></div>}
    </div>
  );
}
