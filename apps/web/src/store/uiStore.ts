import type { ThemeMode } from '@visual-mind/shared';
import { create } from 'zustand';

export type WorkspaceViewMode = 'canvas' | 'graph';

interface UiState {
  theme: ThemeMode;
  sidebarOpen: boolean;
  propertiesOpen: boolean;
  viewMode: WorkspaceViewMode;
  searchOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleProperties: () => void;
  setPropertiesOpen: (open: boolean) => void;
  setViewMode: (mode: WorkspaceViewMode) => void;
  setSearchOpen: (open: boolean) => void;
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', isDark);
}

const isDesktopViewport = () =>
  typeof window === 'undefined' ? true : window.innerWidth >= 768;
const isWideViewport = () =>
  typeof window === 'undefined' ? true : window.innerWidth >= 1024;

export const useUiStore = create<UiState>((set) => ({
  theme: 'system',
  sidebarOpen: isDesktopViewport(),
  propertiesOpen: isWideViewport(),
  viewMode: 'canvas',
  searchOpen: false,
  setTheme: (theme) => {
    applyThemeToDocument(theme);
    set({ theme });
  },
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleProperties: () => set((state) => ({ propertiesOpen: !state.propertiesOpen })),
  setPropertiesOpen: (propertiesOpen) => set({ propertiesOpen }),
  setViewMode: (viewMode) => set({ viewMode }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
}));
