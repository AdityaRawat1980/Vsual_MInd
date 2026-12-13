import {
  ChevronDown,
  Clock,
  Copy,
  FolderPlus,
  LayoutGrid,
  LogOut,
  MoreHorizontal,
  Network,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { BoardBackgroundStyle, ThemeMode } from '@visual-mind/shared';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import { useBoardStore } from '@/store/boardStore';
import { useUiStore } from '@/store/uiStore';
import { useWorkspaceStore } from '@/store/workspaceStore';

export function LeftSidebar() {
  const { user, logout } = useAuthStore();
  const { theme, setTheme, setSearchOpen, setSidebarOpen } = useUiStore();
  const {
    workspaces,
    boardsByWorkspace,
    recentBoards,
    favoriteBoards,
    activeWorkspaceId,
    activeBoardId,
    selectWorkspace,
    createWorkspace,
    createBoard,
    updateBoardMeta,
    duplicateBoard,
    deleteBoard,
    setActiveBoardId,
  } = useWorkspaceStore();

  const board = useBoardStore((s) => s.board);
  const setBackgroundStyle = useBoardStore((s) => s.setBackgroundStyle);

  const [wsMenuOpen, setWsMenuOpen] = useState(false);
  const [boardMenuId, setBoardMenuId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickSection, setQuickSection] = useState<'all' | 'recent' | 'favorites'>('all');

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const currentBoards = activeWorkspaceId ? (boardsByWorkspace[activeWorkspaceId] ?? []) : [];

  const displayedBoards =
    quickSection === 'recent'
      ? recentBoards
      : quickSection === 'favorites'
        ? favoriteBoards
        : currentBoards;

  const handleCreateWorkspace = async () => {
    const name = window.prompt('Workspace name (e.g. Engineering KB, Research)');
    if (!name?.trim()) return;
    await createWorkspace({ name: name.trim() });
  };

  const handleCreateBoard = async () => {
    if (!activeWorkspaceId) return;
    const title = window.prompt('Board title');
    if (!title?.trim()) return;
    await createBoard(activeWorkspaceId, title.trim());
  };

  const handleRenameBoard = async (boardId: string, currentTitle: string) => {
    const next = window.prompt('Rename board', currentTitle);
    if (!next?.trim()) return;
    await updateBoardMeta(boardId, { title: next.trim() });
  };

  const closeOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
        className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px] md:hidden"
      />
      <aside className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-border bg-card shadow-2xl md:static md:z-auto md:w-64 md:shadow-none">
        {/* Brand Header */}
        <div className="flex h-12 items-center justify-between border-b border-border px-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E5B84B] text-[#0B1210] shadow-sm">
              <Network className="h-4 w-4 stroke-[2.2]" />
            </div>
            <span className="text-sm font-bold tracking-wider uppercase text-foreground">
              Visual Mind
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              v0.1
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
              aria-label="Close workspace sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

      {/* Workspace Selector & New Workspace CTA */}
      <div className="space-y-2.5 p-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setWsMenuOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-lg border border-border bg-secondary/50 px-2.5 py-2 text-xs font-medium hover:bg-secondary"
          >
            <span className="flex items-center gap-2 truncate">
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[11px] font-bold text-[#0B1210]"
                style={{ backgroundColor: activeWorkspace?.color ?? '#E5B84B' }}
              >
                {(activeWorkspace?.name ?? 'W').slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate">{activeWorkspace?.name ?? 'Select workspace'}</span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </button>

          {wsMenuOpen && (
            <div className="absolute left-0 right-0 top-10 z-30 rounded-lg border border-border bg-card p-1 shadow-xl">
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  onClick={() => {
                    setWsMenuOpen(false);
                    void selectWorkspace(ws.id);
                  }}
                  className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs ${
                    ws.id === activeWorkspaceId
                      ? 'bg-[#E5B84B]/15 text-[#E5B84B]'
                      : 'hover:bg-secondary'
                  }`}
                >
                  <span className="truncate">{ws.name}</span>
                  <span className="text-[10px] text-muted-foreground">{ws.boardCount ?? ''}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCreateWorkspace()}
          className="flex w-full items-center gap-2 rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/10 px-3 py-2 text-xs font-medium text-[#E5B84B] transition-colors hover:bg-[#E5B84B]/20"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          New workspace
        </button>

        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex w-full items-center justify-between rounded-lg border border-border bg-background/60 px-2.5 py-1.5 text-xs text-muted-foreground hover:border-[#E5B84B]/40 hover:text-foreground"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            Search
          </span>
          <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px]">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-1">
        {/* Quick Access */}
        <div>
          <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Access
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setQuickSection(quickSection === 'recent' ? 'all' : 'recent')}
              className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs ${
                quickSection === 'recent'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              }`}
            >
              <span className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5" />
                Recent boards
              </span>
              <span className="text-[10px]">{recentBoards.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setQuickSection(quickSection === 'favorites' ? 'all' : 'favorites')}
              className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs ${
                quickSection === 'favorites'
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              }`}
            >
              <span className="flex items-center gap-2">
                <Star className="h-3.5 w-3.5 text-[#E5B84B]" />
                Favourites
              </span>
              <span className="text-[10px]">{favoriteBoards.length}</span>
            </button>
          </div>
        </div>

        {/* Boards List */}
        <div>
          <div className="mb-1.5 flex items-center justify-between px-1">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <LayoutGrid className="h-3 w-3" />
              {quickSection === 'recent'
                ? 'Recent'
                : quickSection === 'favorites'
                  ? 'Favourites'
                  : 'My boards'}
              <span className="text-muted-foreground/70">({displayedBoards.length})</span>
            </span>
            <button
              type="button"
              onClick={() => void handleCreateBoard()}
              title="New board"
              className="rounded p-0.5 text-muted-foreground hover:bg-secondary hover:text-[#E5B84B]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-0.5">
            {displayedBoards.map((b) => {
              const isActive = b.id === activeBoardId;
              return (
                <div
                  key={b.id}
                  className={`group relative flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors ${
                    isActive
                      ? 'bg-[#E5B84B]/12 text-[#E5B84B] font-medium'
                      : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveBoardId(b.id);
                      closeOnMobile();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        isActive ? 'bg-[#E5B84B]' : 'bg-emerald-400/70'
                      }`}
                    />
                    <span className="truncate">{b.title}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setBoardMenuId(boardMenuId === b.id ? null : b.id);
                    }}
                    className="opacity-100 md:opacity-0 md:group-hover:opacity-100 rounded p-1 hover:bg-white/10"
                    aria-label={`Board options for ${b.title}`}
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" />
                  </button>

                  {boardMenuId === b.id && (
                    <div className="absolute right-1 top-8 z-30 w-36 rounded-lg border border-border bg-card p-1 text-foreground shadow-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setBoardMenuId(null);
                          void handleRenameBoard(b.id, b.title);
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                      >
                        <Pencil className="h-3 w-3" />
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBoardMenuId(null);
                          void updateBoardMeta(b.id, { isFavorite: !b.isFavorite });
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                      >
                        <Star className="h-3 w-3 text-[#E5B84B]" />
                        {b.isFavorite ? 'Unfavourite' : 'Favourite'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBoardMenuId(null);
                          void duplicateBoard(b.id);
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs hover:bg-secondary"
                      >
                        <Copy className="h-3 w-3" />
                        Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBoardMenuId(null);
                          void deleteBoard(b.id, b.workspaceId);
                        }}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {displayedBoards.length === 0 && (
              <div className="px-2 py-3 text-[11px] text-muted-foreground">
                No boards yet. Click + to create one.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Settings Drawer + User Footer */}
      <div className="relative border-t border-border p-3 space-y-2">
        {settingsOpen && (
          <div className="mb-2 space-y-3 rounded-lg border border-border bg-secondary/70 p-2.5 text-xs">
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
                Theme
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['dark', 'light', 'system'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setTheme(mode)}
                    className={`rounded py-1 text-[11px] capitalize ${
                      theme === mode
                        ? 'bg-[#E5B84B] text-[#0B1210] font-semibold'
                        : 'bg-background/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {board && (
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
                  Canvas Background
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['dots', 'grid', 'plain'] as BoardBackgroundStyle[]).map((bg) => (
                    <button
                      key={bg}
                      type="button"
                      onClick={() => setBackgroundStyle(bg)}
                      className={`rounded py-1 text-[11px] capitalize ${
                        board.backgroundStyle === bg
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-background/60 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>

        <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-secondary/40 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-semibold text-emerald-300">
              {(user?.displayName ?? user?.email ?? 'U').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-medium">{user?.displayName || 'User'}</div>
              <div className="truncate text-[10px] text-muted-foreground">{user?.email}</div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void logout()}
            title="Sign out"
            aria-label="Sign out"
            className="h-7 w-7 shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </aside>
    </>
  );
}
