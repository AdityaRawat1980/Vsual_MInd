# Development Roadmap — Visual Mind

## Phase 1: Architecture and Planning (Complete)
- [x] Inspect repository and evaluate SDK licensing (`tldraw@5.7.0`).
- [x] Define modular system architecture, database schema, REST + Socket.IO API, and security controls.
- [x] Author `README.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `DEVELOPMENT_ROADMAP.md`.

## Phase 2: Project Foundation (Implemented; lint/deploy polish remains)
- [x] Initialize npm workspace monorepo (`packages/shared`, `apps/web`, `apps/api`).
- [x] Configure TypeScript, Vitest, Tailwind CSS, reusable UI primitives, and Light/Dark/System themes.
- [x] Set up `.env.example` templates and validated runtime configuration.
- [x] Configure Express, MongoDB connection manager, health check, and Firebase Admin verification.
- [x] Configure Firebase Client Auth, Login/Register pages, Protected Routes, and responsive workspace shell.
- [x] Verify production builds and foundation unit tests.

## Phase 3: Infinite Canvas Engine (Core implemented)
- [x] Integrate `tldraw` behind the canvas adapter with optional `VITE_TLDRAW_LICENSE_KEY`.
- [x] Implement custom note panels with move, resize, collapse/expand, color, pin, duplicate, delete, and context menu.
- [x] Implement curved/straight/orthogonal connectors, direction markers, relationship labels, and orphan cleanup.
- [x] Implement grid/dot/plain backgrounds, minimap, fit-to-screen, undo/redo, keyboard shortcuts, and viewport persistence.

## Phase 4: Rich Text & Panel-Specific Editors
- [ ] Integrate TipTap with StarterKit, Image, Link, Table, TaskList, TaskItem, CodeBlockLowlight, Highlight, TextAlign, Underline.
- [ ] Isolate canvas pointer/keyboard events while editing inside a panel so typing never drags the canvas.
- [ ] Implement specialized panel views for all 10 types (Text, Rich-Text, Image, Code, Checklist, PDF, Link/Bookmark, Video, Table, Drawing).
- [ ] Add drag-and-drop and clipboard image pasting hooked into attachment upload pipeline.

## Phase 5: Backend Services, Security & Storage
- [ ] Implement Mongoose models (`User`, `Workspace`, `Board`, `Note`, `Connection`, `Attachment`, `Tag`, `VersionHistory`) with indexes.
- [ ] Implement protected REST routes with Zod validation, ownership checks, and tiered rate limiting.
- [ ] Implement `StorageService` (Cloudinary / Supabase / verified dev fallback) with MIME + file-size validation.
- [ ] Add Supertest integration tests verifying auth, CRUD, cascade deletes, and cross-user isolation (403/404).

## Phase 6: Persistence, Offline Sync & Version History
- [ ] Implement debounced per-entity autosave (`POST /boards/:id/sync`) and viewport persistence.
- [ ] Implement IndexedDB board caching and offline mutation outbox queue.
- [ ] Implement PWA service worker + online/offline reconnection replay + conflict resolution UI.
- [ ] Implement Socket.IO multi-device real-time sync and Note Version History viewer/restore.

## Phase 7: Graph View, Global Search & Workspaces (In progress)
- [x] Implement a board graph view with connected edges, note selection, and title/content/tag filtering.
- [x] Implement a global search palette backed by the search API, with a current-board offline fallback.
- [x] Wire workspace and board creation, selection, rename, deletion, duplication, favorites, and recent boards into the signed-in shell.
- [ ] Add graph pan/zoom, advanced filters, focused-neighbor mode, and graph auto-layout.
- [ ] Add mobile workspace/board navigation and complete touch-first canvas controls.

## Phase 8: Testing & Production Deployment
- [ ] Expand unit, integration, and Playwright E2E tests (auth, canvas panels, connections, refresh persistence, offline sync, graph view).
- [ ] Security audit (headers, rate limits, ownership tests, upload fuzzing) and performance profiling (large board virtualization/memoization).
- [ ] Add Vercel (`vercel.json`) and Render (`render.yaml` / `Dockerfile`) deployment configs and verify production builds.

### Current implementation notes
- The signed-in route now mounts the real workspace, board canvas, graph view, properties panel, editor, and global search UI.
- The tldraw canvas is lazy-loaded to keep its large editor bundle out of the initial application chunk.
- Current browser graph layout is a simple radial layout. Graph pan/zoom, richer filtering, and touch-first board navigation remain future work.
- Build passed; shared, API, and web tests passed after adapting the web test to the live workspace behavior. The initial build reports a large canvas chunk, which is lazy-loaded separately.
