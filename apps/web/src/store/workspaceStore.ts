import type { BoardBackgroundStyle, BoardDto, WorkspaceDto } from '@visual-mind/shared';
import { create } from 'zustand';
import { apiRequest } from '@/lib/apiClient';
import { getCachedWorkspaces, saveCachedWorkspaces } from '@/offline/indexedDb';

interface WorkspaceState {
  workspaces: WorkspaceDto[];
  boardsByWorkspace: Record<string, BoardDto[]>;
  recentBoards: BoardDto[];
  favoriteBoards: BoardDto[];
  activeWorkspaceId: string | null;
  activeBoardId: string | null;
  loading: boolean;
  error: string | null;

  loadWorkspaces: () => Promise<void>;
  selectWorkspace: (workspaceId: string) => Promise<void>;
  createWorkspace: (input: { name: string; description?: string; color?: string }) => Promise<WorkspaceDto>;
  renameWorkspace: (workspaceId: string, name: string) => Promise<void>;
  deleteWorkspace: (workspaceId: string) => Promise<void>;

  loadBoards: (workspaceId: string) => Promise<BoardDto[]>;
  loadRecentAndFavorites: () => Promise<void>;
  createBoard: (workspaceId: string, title: string, backgroundStyle?: BoardBackgroundStyle) => Promise<BoardDto>;
  updateBoardMeta: (boardId: string, patch: Partial<Pick<BoardDto, 'title' | 'isFavorite' | 'backgroundStyle'>>) => Promise<void>;
  duplicateBoard: (boardId: string) => Promise<BoardDto>;
  deleteBoard: (boardId: string, workspaceId: string) => Promise<void>;
  setActiveBoardId: (boardId: string | null) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  boardsByWorkspace: {},
  recentBoards: [],
  favoriteBoards: [],
  activeWorkspaceId: null,
  activeBoardId: null,
  loading: false,
  error: null,

  loadWorkspaces: async () => {
    set({ loading: true, error: null });
    try {
      // Ensure user profile & starter workspace exist on first login
      await apiRequest('/auth/me');
      const data = await apiRequest<{ workspaces: WorkspaceDto[] }>('/workspaces');
      await saveCachedWorkspaces(data.workspaces);

      const firstWorkspaceId = get().activeWorkspaceId ?? data.workspaces[0]?.id ?? null;
      set({ workspaces: data.workspaces, activeWorkspaceId: firstWorkspaceId });

      if (firstWorkspaceId) {
        const boards = await get().loadBoards(firstWorkspaceId);
        if (!get().activeBoardId && boards[0]) {
          set({ activeBoardId: boards[0].id });
        }
      }
      await get().loadRecentAndFavorites();
    } catch (err) {
      const cached = await getCachedWorkspaces();
      if (cached.length > 0) {
        set({
          workspaces: cached,
          activeWorkspaceId: get().activeWorkspaceId ?? cached[0]?.id ?? null,
          error: null,
        });
      } else {
        set({ error: err instanceof Error ? err.message : 'Failed to load workspaces' });
      }
    } finally {
      set({ loading: false });
    }
  },

  selectWorkspace: async (workspaceId) => {
    set({ activeWorkspaceId: workspaceId });
    const boards = await get().loadBoards(workspaceId);
    if (boards[0]) {
      set({ activeBoardId: boards[0].id });
    } else {
      set({ activeBoardId: null });
    }
  },

  createWorkspace: async (input) => {
    const data = await apiRequest<{ workspace: WorkspaceDto }>('/workspaces', {
      method: 'POST',
      body: JSON.stringify({ color: '#E5B84B', ...input }),
    });
    const next = [...get().workspaces, data.workspace];
    set({ workspaces: next, activeWorkspaceId: data.workspace.id });
    await saveCachedWorkspaces(next);
    const boards = await get().loadBoards(data.workspace.id);
    if (boards[0]) {
      set({ activeBoardId: boards[0].id });
    }
    return data.workspace;
  },

  renameWorkspace: async (workspaceId, name) => {
    const data = await apiRequest<{ workspace: WorkspaceDto }>(`/workspaces/${workspaceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    set({
      workspaces: get().workspaces.map((w) => (w.id === workspaceId ? data.workspace : w)),
    });
  },

  deleteWorkspace: async (workspaceId) => {
    await apiRequest(`/workspaces/${workspaceId}`, { method: 'DELETE' });
    const remaining = get().workspaces.filter((w) => w.id !== workspaceId);
    set({ workspaces: remaining });
    if (get().activeWorkspaceId === workspaceId) {
      const nextId = remaining[0]?.id ?? null;
      set({ activeWorkspaceId: nextId, activeBoardId: null });
      if (nextId) {
        await get().selectWorkspace(nextId);
      }
    }
  },

  loadBoards: async (workspaceId) => {
    const data = await apiRequest<{ boards: BoardDto[] }>(`/workspaces/${workspaceId}/boards`);
    set({
      boardsByWorkspace: {
        ...get().boardsByWorkspace,
        [workspaceId]: data.boards,
      },
    });
    return data.boards;
  },

  loadRecentAndFavorites: async () => {
    try {
      const data = await apiRequest<{ recent: BoardDto[]; favorites: BoardDto[] }>('/boards/recent');
      set({ recentBoards: data.recent, favoriteBoards: data.favorites });
    } catch {
      // Non-blocking if offline
    }
  },

  createBoard: async (workspaceId, title, backgroundStyle = 'dots') => {
    const data = await apiRequest<{ board: BoardDto }>(`/workspaces/${workspaceId}/boards`, {
      method: 'POST',
      body: JSON.stringify({ title, backgroundStyle }),
    });
    const current = get().boardsByWorkspace[workspaceId] ?? [];
    set({
      boardsByWorkspace: {
        ...get().boardsByWorkspace,
        [workspaceId]: [data.board, ...current],
      },
      activeBoardId: data.board.id,
    });
    return data.board;
  },

  updateBoardMeta: async (boardId, patch) => {
    const data = await apiRequest<{ board: BoardDto }>(`/boards/${boardId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const updatedMap = { ...get().boardsByWorkspace };
    const wsBoards = updatedMap[data.board.workspaceId];
    if (wsBoards) {
      updatedMap[data.board.workspaceId] = wsBoards.map((b) =>
        b.id === boardId ? data.board : b
      );
    }
    set({ boardsByWorkspace: updatedMap });
    await get().loadRecentAndFavorites();
  },

  duplicateBoard: async (boardId) => {
    const data = await apiRequest<{ board: BoardDto }>(`/boards/${boardId}/duplicate`, {
      method: 'POST',
    });
    const current = get().boardsByWorkspace[data.board.workspaceId] ?? [];
    set({
      boardsByWorkspace: {
        ...get().boardsByWorkspace,
        [data.board.workspaceId]: [data.board, ...current],
      },
      activeBoardId: data.board.id,
    });
    return data.board;
  },

  deleteBoard: async (boardId, workspaceId) => {
    await apiRequest(`/boards/${boardId}`, { method: 'DELETE' });
    const filtered = (get().boardsByWorkspace[workspaceId] ?? []).filter((b) => b.id !== boardId);
    set({
      boardsByWorkspace: {
        ...get().boardsByWorkspace,
        [workspaceId]: filtered,
      },
      activeBoardId: get().activeBoardId === boardId ? (filtered[0]?.id ?? null) : get().activeBoardId,
    });
  },

  setActiveBoardId: (boardId) => set({ activeBoardId: boardId }),
}));
