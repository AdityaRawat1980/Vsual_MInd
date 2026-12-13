# System Architecture — Visual Mind

## 1. Product Understanding & Design Philosophy

Visual Mind bridges two worlds that are usually fragmented:
1. **Spatial Synthesis**: Thinking visually on an unbounded 2D canvas where notes, code snippets, PDFs, diagrams, and media live side-by-side and link together with semantic edges.
2. **Structured Long-Form PKM**: Editing rich documents inside those spatial nodes, organizing them into Workspaces and Boards, searching globally, browsing a force-directed Knowledge Graph, and synchronizing reliably across devices and offline sessions.

Key architectural mandates:
- **Domain-first state**: The source of truth for notes, positions, sizes, styles, and connections is Visual Mind's normalized domain model (`Note`, `Connection`, `Board`, `Workspace`), **not** an opaque serialized canvas blob.
- **Modular adapters**: Canvas rendering (`tldraw`), authentication (`Firebase`), file storage (`Cloudinary` / `Supabase Storage`), and offline cache (`IndexedDB`) sit behind explicit interfaces so any provider can be swapped without rewriting core logic.
- **Performance under scale**: Board edits never send full-board payloads on mouse move. Drag/resize/editor mutations are batched and debounced per dirty entity (`noteIds`, `connectionIds`), while viewport coordinates persist separately.

---

## 2. High-Level System Architecture

```text
+-----------------------------------------------------------------------------------+
|                                  CLIENTS (PWA)                                    |
|  Desktop / Tablet / Dedicated Mobile UI (React 19 + TypeScript + Vite)            |
|                                                                                   |
|  +------------------+   +--------------------+   +-----------------------------+  |
|  | UI Shell         |   | Canvas & Graph     |   | Offline & Sync Engine       |  |
|  | - Sidebar        |   | - TldrawAdapter    |   | - Zustand Normalized Store  |  |
|  | - Top Toolbar    |   | - 10 Custom Shapes |   | - IndexedDB (Dexie/idb)     |  |
|  | - Props Panel    |   | - TipTap Editors   |   | - Mutation Outbox Queue     |  |
|  | - Global Search  |   | - Graph View       |   | - Conflict Resolver (ETag/  |  |
|  +--------+---------+   +---------+----------+   |   updatedAt / version)      |  |
|           |                       |              +--------------+--------------+  |
|           +-----------------------+-----------------------------+                 |
+-----------------------------------+-----------------------------------------------+
                                    | HTTPS (REST + JWT) & WSS (Socket.IO)
                                    v
+-----------------------------------------------------------------------------------+
|                           BACKEND API (Node.js + Express + TS)                    |
|                                                                                   |
|  +-----------------------+  +-----------------------+  +-----------------------+  |
|  | Security Middleware   |  | Domain Services       |  | Real-Time Gateway     |  |
|  | - Helmet & CORS       |  | - Workspace/Board     |  | - Socket.IO Server    |  |
|  | - Rate Limiter        |  | - Note & Connection   |  | - Firebase JWT Hand-  |  |
|  | - Firebase Admin Auth |  | - Search & Graph      |  |   shake Verification  |  |
|  | - Ownership Guards    |  | - Version History     |  | - Board Room Sync     |  |
|  | - Zod Validation      |  | - Attachment Uploads  |  +-----------------------+  |
|  +-----------------------+  +-----------+-----------+                             |
+-----------------------------------------+-----------------------------------------+
                                          |
                +-------------------------+-------------------------+
                v                                                   v
+-------------------------------+                   +-------------------------------+
|       MongoDB Atlas           |                   |   Object / Media Storage      |
|  - Users, Workspaces, Boards  |                   |  - Cloudinary or Supabase     |
|  - Notes (TipTap JSON + Geom) |                   |  - Signed/Validated Uploads   |
|  - Connections, Tags          |                   |  - Thumbnails & MIME Checks   |
|  - Attachments, VersionHistory|                   +-------------------------------+
+-------------------------------+
```

---

## 3. Technology & Dependency Decisions

| Layer | Choice | Rationale & Modularity Boundary |
|---|---|---|
| **Monorepo** | npm Workspaces (`apps/web`, `apps/api`, `packages/shared`) | Zero external toolchain overhead (Node 22 + npm 11 built-in); enables shared TypeScript DTOs & Zod schemas between frontend and backend. |
| **Frontend Core** | React + TypeScript + Vite + Tailwind CSS + shadcn/ui | Fast HMR, strict typing, accessible UI primitives (Radix-backed shadcn/ui), consistent design tokens for Light/Dark/System themes. |
| **State Management** | Zustand (+ Immer) | Fine-grained selector subscriptions prevent canvas re-renders when only a single note property or sidebar item changes. |
| **Routing** | React Router v7 | Protected route wrappers, deep links (`/w/:workspaceId/b/:boardId`, `/w/:workspaceId/b/:boardId/graph`). |
| **Canvas Engine** | `tldraw` SDK (`5.7.0`) via `CanvasAdapter` | Built-in infinite pan/zoom, spatial indexing, multi-select, minimap, undo/redo, and custom `ShapeUtil`s for our 10 panel types + custom connector bindings. |
| **Rich Text** | TipTap (`@tiptap/react` + StarterKit, Image, Link, Table, TaskList, TaskItem, CodeBlockLowlight, Highlight, TextAlign, Underline, Placeholder) | Outputs structured ProseMirror JSON (stored safely in MongoDB `Note.content`), avoids raw HTML XSS risks, and supports markdown shortcuts + image paste/drop. |
| **Graph View** | `react-force-graph-2d` (or `cytoscape` / custom canvas force layout) | Smooth 2D WebGL/Canvas rendering for thousands of nodes/edges, node isolation, tag filtering, and interactive zoom/pan. |
| **Offline Storage** | `idb` (IndexedDB wrapper) + `vite-plugin-pwa` | Stores full board snapshots, pending outbox mutations, and offline drafts; reconciles on reconnect using `version` / `updatedAt`. |
| **Backend** | Node.js 22 + Express + TypeScript + Socket.IO | Mature REST + WebSocket stack, strong middleware ecosystem, clean deployment to Render. |
| **Database** | MongoDB Atlas + Mongoose | Document flexibility for TipTap JSON + panel-specific metadata, strong indexing, atomic version increments, and text search indexes. |
| **Auth** | Firebase Authentication (Client SDK + `firebase-admin`) | Out-of-the-box Google OAuth & Email/Password flows; backend verifies RS256 ID tokens on every HTTP request and Socket.IO handshake. |
| **Media Storage** | Pluggable `StorageProvider` (`CloudinaryStorage` / `SupabaseStorage` / `LocalDiskFallback` in dev) | Keeps binary assets out of MongoDB; stores URL, publicId, MIME type, size, and dimensions in `Attachment`. |
| **Testing** | Vitest + React Testing Library + Supertest + Playwright (E2E) | Unified fast test runner across `shared`, `api`, and `web`. |

---

## 4. `tldraw` SDK Licensing Evaluation

Verified directly from `tldraw@5.7.0` (`https://github.com/tldraw/tldraw/blob/main/LICENSE.md`):
- **Development Environments**: Permitted free of charge for internal development, testing, and staging.
- **Production Environments**: Not permitted under the default license without obtaining a **Trial License** or **Commercial License** (configured via a License Key). Without a valid license key in production, the SDK enforces watermark display and compliance checks.
- **Architectural Mitigation**:
  1. Support `VITE_TLDRAW_LICENSE_KEY` via environment variables so licensed deployments activate cleanly.
  2. Never persist `tldraw`'s raw internal `TLStoreSnapshot` as our primary database record. Instead, sync bi-directionally between our canonical `Note`/`Connection` store and `tldraw` shapes via `TldrawBoardBridge`. This guarantees we can swap the canvas renderer later without migrating user data.

---

## 5. Frontend Module Architecture (`apps/web/src`)

- `config/` — Environment validation, Firebase client init, theme tokens.
- `types/` & `@visual-mind/shared` — Shared schemas and DTOs.
- `store/` — Zustand slices:
  - `authStore`: Current user session, Firebase token accessor, auth state.
  - `workspaceStore`: Workspaces, boards, favorites, recents, active board metadata.
  - `boardStore`: Normalized `notesById`, `connectionsById`, `selectedNoteIds`, `selectedConnectionIds`, `syncStatus`, `viewport`, dirty-entity tracker.
  - `uiStore`: Theme (`light` | `dark` | `system`), view mode (`canvas` | `graph`), sidebar/inspector open states, global search modal, mobile active tab.
- `canvas/` — `tldraw` integration:
  - `TldrawCanvas.tsx`: Infinite canvas wrapper, keyboard shortcuts, minimap, grid/dot styles, viewport debounced persistence.
  - `shapes/`: Custom `NotePanelShapeUtil` supporting all 10 panel types, collapse/expand, drag-safe TipTap focus isolation (`pointer-events` / `stopEventPropagation` while editing).
  - `connectors/`: Custom `ConnectionBindingUtil` / `ConnectionShapeUtil` for curved, straight, orthogonal, directional, and undirected labelled edges + orphan cleanup.
  - `bridge/`: Two-way sync between Zustand `boardStore` and `tldraw` editor store with loop prevention (`syncOrigin: 'local' | 'remote' | 'canvas'`).
- `editor/` — TipTap editor configuration, bubble/floating formatting toolbar, lowlight syntax highlighting, table controls, checklist, clipboard/drop image uploader.
- `graph/` — Knowledge graph visualization, tag/panel-type filters, neighbor isolation, search-and-focus.
- `offline/` — IndexedDB cache, mutation outbox queue, online/offline listener, conflict resolution modal (keep local / accept server / duplicate as copy).
- `components/`:
  - `layout/`: Desktop 3-pane shell (`LeftSidebar`, `TopToolbar`, `RightPropertiesPanel`, `ContextualPanelToolbar`) + dedicated **Mobile Workspace UI** (card deck, bottom nav, quick capture, mobile graph/list switcher — never a cramped desktop canvas).
  - `panels/`: Panel-type renderers (RichText, Code, Checklist, Image, PDF, Link/Bookmark, Video, Table, Drawing).
  - `search/`: `Cmd/Ctrl+K` Global Search modal across titles, contents, tags, panel types, connected note titles, and attachments.

---

## 6. Backend Module Architecture (`apps/api/src`)

Layered Express architecture (`routes -> controllers -> services -> repositories/models`):
- `middleware/auth.ts`: Extracts `Bearer <idToken>`, verifies via `firebase-admin`, upserts/loads `User` document, attaches `req.user`.
- `middleware/ownership.ts`: Verifies `resource.ownerId.equals(req.user.id)` on every workspace, board, note, connection, attachment, and version history request.
- `middleware/validate.ts`: Validates `body`, `query`, and `params` against shared Zod schemas.
- `middleware/rateLimit.ts`: Tiered rate limits (auth/upload stricter than standard reads/autosave).
- `services/`:
  - `workspaceService`, `boardService`, `noteService`, `connectionService`
  - `batchSyncService`: Applies debounced batched delta updates (`notesUpserted`, `notesDeleted`, `connectionsUpserted`, `connectionsDeleted`) with optimistic concurrency (`expectedVersion`) and returns conflict records if stale.
  - `versionService`: Snapshots note revisions on significant edits or manual checkpoints; supports restore.
  - `searchService`: Cross-workspace query across notes, tags, connected titles, and attachment filenames.
  - `storageService`: Validates MIME types (allowlist: `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `application/pdf`, `video/mp4`, `video/webm`), enforces max byte size, strips unsafe filenames, uploads to Cloudinary/Supabase, and stores metadata in `Attachment`.
- `realtime/socketServer.ts`: Authenticates Socket.IO clients via Firebase ID token, joins user-owned board rooms (`board:<boardId>` after ownership verification), and broadcasts delta updates to other active devices of the same user.

---

## 7. Security & Risk Analysis

| Risk | Impact | Mitigation |
|---|---|---|
| **IDOR / Cross-user data access** | Critical | Every query filters by `ownerId: req.user._id`; board/note/connection mutations validate parent workspace/board ownership atomically. |
| **TipTap / HTML / SVG XSS** | High | Store ProseMirror JSON (never raw unsanitized HTML); validate external URLs (`http:`/`https:` only, block `javascript:`/`data:text/html`). |
| **Malicious File Uploads** | High | Server-side magic-byte/MIME validation, strict size limits (e.g., 10 MB images, 25 MB PDFs), isolated object storage domain (Cloudinary/Supabase), never executed on API origin. |
| **Canvas Drag vs. Editor Focus Conflict** | High (UX) | Use explicit "Select vs. Edit" interaction state: double-click or "Edit" button enters editing mode inside a panel, stopping pointer/keyboard propagation to `tldraw`; clicking outside exits editing cleanly. |
| **High-Frequency Autosave Storms** | High (Perf) | Separate ephemeral drag previews from persistence. Persist canvas viewport every 1500ms; batch dirty note/connection deltas with 800ms debounce + `beforeunload` beacon/IndexedDB flush. |
| **Offline Conflict Overwrites** | Medium | Optimistic concurrency using integer `version` per Note/Board; server rejects stale mutations with `409 Conflict` + server snapshot so user can merge, overwrite, or fork. |
| **Orphaned Connections** | Medium | Deleting a note atomically deletes all connections where `sourceNoteId == id` or `targetNoteId == id` inside a MongoDB transaction/session (with non-replica fallback) and updates UI store. |
| **`tldraw` Production Licensing** | Legal/Ops | Documented license check; env-gated license key; `CanvasAdapter` abstraction isolates domain data from `tldraw`. |
