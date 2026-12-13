import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from './App';
import { WorkspacePage } from './pages/WorkspacePage';
import { useAuthStore } from './store/authStore';
import { useUiStore } from './store/uiStore';
import { useWorkspaceStore } from './store/workspaceStore';
import { useBoardStore } from './store/boardStore';

describe('Visual Mind Web Foundation', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, initialized: true, loading: false, error: null });
    useWorkspaceStore.setState({ workspaces: [], boardsByWorkspace: {}, recentBoards: [], favoriteBoards: [], activeWorkspaceId: null, activeBoardId: null, loading: false, error: null, loadWorkspaces: vi.fn(async () => undefined) });
    useBoardStore.setState({ board: null, notesById: {}, connectionsById: {}, attachmentsById: {}, tags: [], selectedNoteIds: [], selectedConnectionIds: [], editingNoteId: null, connectingFromNoteId: null, viewport: { x: 0, y: 0, zoom: 1 }, syncStatus: 'idle', lastSavedAt: null, conflicts: [], loading: false, error: null });
    useUiStore.setState({
      theme: 'light',
      sidebarOpen: true,
      propertiesOpen: true,
      viewMode: 'canvas',
      searchOpen: false,
    });
  });

  it('shows the landing page to unauthenticated visitors at /', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText('Visual Mind')).toBeInTheDocument();
    expect(screen.getByText(/Think spatially\./i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Create free workspace/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /workspace to the sign-in page', () => {
    render(
      <MemoryRouter initialEntries={['/workspace']}>
        <AppRoutes />
      </MemoryRouter>
    );

    expect(screen.getByText('Sign in to your spatial workspace')).toBeInTheDocument();
  });

  it('shows the board empty state and exposes the graph view control', () => {
    render(
      <MemoryRouter>
        <WorkspacePage />
      </MemoryRouter>
    );

    expect(screen.getByText('Create your first board')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Graph view/i }));
    expect(useUiStore.getState().viewMode).toBe('graph');
    expect(screen.getByRole('button', { name: /Canvas view/i })).toBeInTheDocument();
  });
});
