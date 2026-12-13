import {
  GitBranch,
  Layers,
  LogOut,
  Monitor,
  Moon,
  Network,
  PanelLeft,
  PanelRight,
  Search,
  Sun,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { user, logout } = useAuthStore();
  const {
    theme,
    sidebarOpen,
    propertiesOpen,
    viewMode,
    setTheme,
    toggleSidebar,
    toggleProperties,
    setViewMode,
  } = useUiStore();

  const cycleTheme = () => {
    const order = ['light', 'dark', 'system'] as const;
    const next = order[(order.indexOf(theme) + 1) % order.length] ?? 'system';
    setTheme(next);
  };

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
      {/* Top Toolbar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b bg-card px-3">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            aria-label="Toggle workspace sidebar"
            className="hidden md:inline-flex"
          >
            <PanelLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Network className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold tracking-tight">Visual Mind</span>
          </div>
          <Badge variant="secondary" className="hidden sm:inline-flex">
            Foundation
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="hidden items-center rounded-md border bg-muted/40 p-0.5 sm:flex">
            <Button
              variant={viewMode === 'canvas' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('canvas')}
              className="h-7 px-2.5 text-xs"
            >
              <Layers className="h-3.5 w-3.5" />
              Canvas
            </Button>
            <Button
              variant={viewMode === 'graph' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('graph')}
              className="h-7 px-2.5 text-xs"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Graph
            </Button>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={cycleTheme}
            aria-label={`Theme: ${theme}`}
            title={`Theme: ${theme}`}
          >
            {theme === 'light' && <Sun className="h-4 w-4" />}
            {theme === 'dark' && <Moon className="h-4 w-4" />}
            {theme === 'system' && <Monitor className="h-4 w-4" />}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleProperties}
            aria-label="Toggle properties panel"
            className="hidden lg:inline-flex"
          >
            <PanelRight className="h-4 w-4" />
          </Button>

          {user && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void logout()}
              aria-label="Sign out"
              className="text-xs"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          )}
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="hidden w-60 shrink-0 flex-col border-r bg-card/60 p-3 md:flex">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Workspaces & Boards
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Workspace persistence and board management connect in Phase 5.
            </p>
          </aside>
        )}

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>

        {propertiesOpen && (
          <aside className="hidden w-64 shrink-0 flex-col border-l bg-card/60 p-3 lg:flex">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Properties
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Select a floating note panel to inspect tags, connections, and attachments.
            </p>
          </aside>
        )}
      </div>

      {/* Dedicated Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile workspace navigation"
        className="flex h-14 shrink-0 items-center justify-around border-t bg-card md:hidden"
      >
        <button
          type="button"
          onClick={() => setViewMode('canvas')}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            viewMode === 'canvas' ? 'text-primary font-medium' : 'text-muted-foreground'
          }`}
        >
          <Layers className="h-4 w-4" />
          Board
        </button>
        <button
          type="button"
          onClick={() => setViewMode('graph')}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            viewMode === 'graph' ? 'text-primary font-medium' : 'text-muted-foreground'
          }`}
        >
          <GitBranch className="h-4 w-4" />
          Graph
        </button>
        <button
          type="button"
          onClick={cycleTheme}
          className="flex flex-col items-center gap-0.5 text-[11px] text-muted-foreground"
        >
          <Search className="h-4 w-4" />
          Theme ({theme})
        </button>
      </nav>
    </div>
  );
}
