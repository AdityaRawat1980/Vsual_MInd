import {
  ArrowRight,
  CheckSquare,
  Cloud,
  Code2,
  FileText,
  Film,
  GitBranch,
  Image as ImageIcon,
  Layers,
  Link2,
  Moon,
  Network,
  PenTool,
  Search,
  Sparkles,
  StickyNote,
  Sun,
  Table2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

const PANEL_SHOWCASE = [
  { name: 'Rich-Text', desc: 'Formatted docs & markdown', icon: FileText },
  { name: 'Quick Text', desc: 'Lightweight sticky notes', icon: StickyNote },
  { name: 'Checklist', desc: 'Track tasks with progress', icon: CheckSquare },
  { name: 'Code Snippet', desc: 'Multi-language code blocks', icon: Code2 },
  { name: 'Image', desc: 'Visual references & captions', icon: ImageIcon },
  { name: 'PDF / Doc', desc: 'Attach and preview files', icon: FileText },
  { name: 'Link Bookmark', desc: 'Saved URLs & metadata', icon: Link2 },
  { name: 'Video', desc: 'Clip & lecture references', icon: Film },
  { name: 'Table', desc: 'Structured data grids', icon: Table2 },
  { name: 'Drawing', desc: 'Freehand sketches & ink', icon: PenTool },
];

const FEATURES = [
  {
    title: 'Infinite Spatial Canvas',
    desc: 'Pan, zoom, resize, collapse, and arrange floating cards freely across dot, grid, or plain boards with minimap navigation.',
    icon: Layers,
  },
  {
    title: 'Typed Relationship Links',
    desc: 'Connect ideas with curved, straight, or orthogonal arrows, custom labels, direction markers, and neighbor highlighting.',
    icon: Link2,
  },
  {
    title: 'Interactive Knowledge Graph',
    desc: 'Toggle seamlessly between spatial canvas and graph view to filter nodes by tag, content, or connection neighborhood.',
    icon: GitBranch,
  },
  {
    title: 'Rich Block & Code Editing',
    desc: 'Edit inline on any card or expand into the full TipTap editor with tables, task lists, highlights, and syntax highlighting.',
    icon: Sparkles,
  },
  {
    title: 'Multi-Workspace & Search',
    desc: 'Organize projects into separate workspaces and boards with favorites, recent boards, and fast cross-board search.',
    icon: Search,
  },
  {
    title: 'Offline-First Cloud Sync',
    desc: 'IndexedDB caching and an automatic mutation outbox keep your notes safe offline and sync changes when reconnected.',
    icon: Cloud,
  },
];

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const { theme, setTheme } = useUiStore();

  const isDark =
    theme === 'dark' ||
    (theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const toggleTheme = () => setTheme(isDark ? 'light' : 'dark');

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/home" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5B84B] text-[#0B1210] shadow-sm">
              <Network className="h-4 w-4 stroke-[2.2]" />
            </div>
            <span className="text-sm font-bold tracking-wider uppercase">Visual Mind</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-muted-foreground md:flex">
            <a href="#features" className="transition-colors hover:text-foreground">
              Features
            </a>
            <a href="#panels" className="transition-colors hover:text-foreground">
              Panel Types
            </a>
            <a href="#workflow" className="transition-colors hover:text-foreground">
              Workflow
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-8 w-8"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {user ? (
              <Link
                to="/workspace"
                className={cn(
                  buttonVariants({ size: 'sm' }),
                  'bg-[#E5B84B] text-xs font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90'
                )}
              >
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'text-xs')}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={cn(
                    buttonVariants({ size: 'sm' }),
                    'bg-[#E5B84B] text-xs font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90'
                  )}
                >
                  Get started
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Infinite Canvas · Knowledge Graph · Offline-First Sync
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl sm:leading-[1.12]">
              Think spatially.{' '}
              <span className="bg-gradient-to-r from-[#E5B84B] to-emerald-400 bg-clip-text text-transparent">
                Connect everything you know.
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Visual Mind brings together an infinite whiteboard, 10 specialized note panels,
              typed relationship connectors, and an interactive knowledge graph — synced across
              desktop, tablet, and mobile.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {user ? (
                <Link
                  to="/workspace"
                  className={cn(
                    buttonVariants({ size: 'lg' }),
                    'bg-[#E5B84B] font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90'
                  )}
                >
                  Go to your workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className={cn(
                      buttonVariants({ size: 'lg' }),
                      'bg-[#E5B84B] font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90'
                    )}
                  >
                    Create free workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/login" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                    Sign in to existing account
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Interactive-style Spatial Canvas Preview */}
          <div className="mt-12 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                <span className="ml-2 truncate font-medium text-muted-foreground">
                  Personal Knowledge / System Architecture
                </span>
              </div>
              <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-400 sm:inline">
                Synced · Canvas View
              </span>
            </div>

            <div className="canvas-bg-dots relative p-5 sm:p-8">
              <div className="grid gap-4 md:grid-cols-3 md:items-center md:gap-6">
                {/* Card 1 */}
                <div className="rounded-xl border border-[#E5B84B] bg-[#141D1A] p-3.5 text-[#F1F5F3] shadow-[0_0_24px_rgba(229,184,75,0.12)]">
                  <div className="mb-2 flex items-center gap-2 border-b border-white/10 pb-2 text-xs font-semibold">
                    <FileText className="h-3.5 w-3.5 text-[#E5B84B]" />
                    Core Architecture
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-300">
                    Organize research notes spatially, group related ideas, and switch to graph
                    mode anytime.
                  </p>
                  <div className="mt-2.5 flex gap-1.5">
                    <span className="rounded-full bg-[#E5B84B]/15 px-2 py-0.5 text-[10px] text-[#E5B84B]">
                      #architecture
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                      #core
                    </span>
                  </div>
                </div>

                {/* Connector Badge + Card 2 */}
                <div className="flex flex-col items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-[#0D1513] px-3 py-1 text-[10px] font-medium text-emerald-300">
                    <span>Depends on</span>
                    <ArrowRight className="h-3 w-3 text-[#E5B84B]" />
                  </div>
                  <div className="w-full rounded-xl border border-emerald-500/40 bg-[#141D1A] p-3.5 text-[#F1F5F3] shadow-lg">
                    <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2 text-xs font-semibold">
                      <span className="flex items-center gap-2">
                        <Code2 className="h-3.5 w-3.5 text-emerald-400" />
                        Sync Engine
                      </span>
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-[#E5B84B]">
                        TS
                      </span>
                    </div>
                    <pre className="overflow-x-auto rounded bg-black/40 p-2 font-mono text-[10px] text-amber-200">
                      {`await queueSync(boardId,\n  { notes, connections });`}
                    </pre>
                  </div>
                </div>

                {/* Card 3 */}
                <div className="rounded-xl border border-white/15 bg-[#141D1A] p-3.5 text-[#F1F5F3] shadow-lg">
                  <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2 text-xs font-semibold">
                    <span className="flex items-center gap-2">
                      <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                      Release Checklist
                    </span>
                    <span className="font-mono text-[10px] text-emerald-400">2/3</span>
                  </div>
                  <div className="space-y-1.5 text-[11px] text-slate-300">
                    <div className="flex items-center gap-2 text-slate-400 line-through">
                      <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                      Map canvas connections
                    </div>
                    <div className="flex items-center gap-2 text-slate-400 line-through">
                      <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />
                      Verify offline queue
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-3.5 w-3.5 rounded border border-slate-500" />
                      Review knowledge graph
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Features */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Built for visual thinkers and deep work
          </h2>
          <p className="mt-2.5 text-sm text-muted-foreground">
            Everything you need to capture ideas quickly, structure complex projects, and find
            connections effortlessly.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border border-border bg-card p-5 transition-colors hover:border-[#E5B84B]/50"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5B84B]/12 text-[#E5B84B]">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold">{feature.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {feature.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 10 Panel Types */}
      <section id="panels" className="border-y border-border/60 bg-secondary/25">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              10 specialized panel types on one canvas
            </h2>
            <p className="mt-2.5 text-sm text-muted-foreground">
              Mix rich documents, code snippets, checklists, tables, sketches, links, and media
              side by side.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PANEL_SHOWCASE.map((panel) => {
              const Icon = panel.icon;
              return (
                <div
                  key={panel.name}
                  className="rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-emerald-500/40"
                >
                  <Icon className="h-4 w-4 text-emerald-400" />
                  <div className="mt-2 text-xs font-semibold">{panel.name}</div>
                  <div className="mt-0.5 text-[11px] text-muted-foreground">{panel.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section id="workflow" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            From blank board to connected knowledge in 3 steps
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Drop panels anywhere',
              desc: 'Double-click the canvas or tap + Add to create notes, checklists, code blocks, or drawings right where you are looking.',
            },
            {
              step: '02',
              title: 'Link relationships',
              desc: 'Click any panel handle to draw directed or bidirectional links and label how ideas depend on or explain each other.',
            },
            {
              step: '03',
              title: 'Explore in Graph View',
              desc: 'Switch to Graph View to filter by tag or topic, inspect neighbor clusters, and jump directly back to any note.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-xl border border-border bg-card p-5">
              <div className="font-mono text-xs font-bold text-[#E5B84B]">{item.step}</div>
              <h3 className="mt-2 text-sm font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>

        {/* Bottom CTA */}
        <div className="mt-14 rounded-2xl border border-[#E5B84B]/30 bg-gradient-to-br from-card to-secondary/50 p-6 text-center sm:p-10">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Ready to map out your next big idea?
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-xs text-muted-foreground sm:text-sm">
            Create an account in seconds and start organizing your notes visually across all your
            devices.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? '/workspace' : '/register'}
              className={cn(
                buttonVariants({ size: 'lg' }),
                'bg-[#E5B84B] font-semibold text-[#0B1210] hover:bg-[#E5B84B]/90'
              )}
            >
              {user ? 'Open Workspace' : 'Start building now'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            {!user && (
              <Link to="/login" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                Sign in
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/70 py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Network className="h-3.5 w-3.5 text-[#E5B84B]" />
            <span>Visual Mind — Spatial Knowledge Workspace</span>
          </div>
          <div className="flex items-center gap-4">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <Link to="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-foreground">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
