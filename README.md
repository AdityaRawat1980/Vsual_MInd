# Visual Mind — Infinite Canvas & Personal Knowledge Management System

**Visual Mind** is a cloud-synced, offline-capable visual Personal Knowledge Management (PKM) platform combining an infinite spatial canvas, typed multi-panel note cards, a rich block/document editor, labelled relationship connectors, and an interactive knowledge graph.

> Think of Visual Mind as a unified workspace blending spatial whiteboarding (tldraw), visual thinking (Heptabase / Milanote), networked thought (Obsidian Canvas / Graph), and a modern rich-text editor (TipTap).

---

## Core Capabilities

- **Infinite Spatial Canvas (`tldraw` SDK v5.7.0)**: Smooth pan/zoom, minimap, grid/dot backgrounds, multi-select, copy/paste, undo/redo, fit-to-screen, center-on-panel, and viewport persistence per board.
- **10 Floating Panel Types**: Text, Rich-Text, Image, Code, Checklist, PDF/Document, Link/Bookmark, Video Reference, Table, and Drawing panels — each independently movable, resizable, collapsible, color-customizable, taggable, pinnable, and attachable.
- **Typed Relationship Connectors**: Directional and non-directional connectors (curved, straight, orthogonal) with relationship labels (`Related to`, `Depends on`, `Parent of`, `Child of`, `Reference`, `Further explanation`, `Implementation of`), custom styles, neighbor highlighting, and orphan-reference prevention.
- **Interactive Knowledge Graph View**: Switch seamlessly between Canvas View and Graph View with tag/category filtering, node isolation (selected node + k-hop neighbors), search highlighting, and force-directed / automatic layouts.
- **Professional Rich-Text Editor (TipTap)**: Headings, formatting, highlights, task lists, tables, code blocks with syntax highlighting, blockquotes, links, markdown shortcuts, and clipboard/drag-and-drop image uploads.
- **Multi-Workspace & Multi-Board Organization**: Separate workspaces (e.g., *Personal Knowledge*, *Programming*, *Research*) containing independent boards, favorites, recent boards, and global cross-workspace search.
- **Cloud Sync + Offline-First Persistence**: Debounced autosave to MongoDB Atlas, real-time multi-device updates via Socket.IO, IndexedDB offline queue + PWA caching, conflict detection/resolution, and Note Version History.
- **Security & Ownership**: Firebase Authentication (Google + Email/Password), server-side Firebase Admin ID token verification, strict `ownerId` authorization on every resource, rate limiting, Zod validation, and safe MIME/size-validated media uploads.

---

## Repository Structure

```text
visual-mind/
├── README.md
├── ARCHITECTURE.md
├── DATABASE_SCHEMA.md
├── API_DOCUMENTATION.md
├── DEVELOPMENT_ROADMAP.md
├── package.json                  # npm workspaces root
├── packages/
│   └── shared/                   # Shared TypeScript types, Zod schemas, constants
└── apps/
    ├── web/                      # React + TypeScript + Vite + Tailwind + tldraw + TipTap
    └── api/                      # Node.js + Express + TypeScript + Mongoose + Socket.IO
```

---

## SDK Licensing Notice (`tldraw`)

As verified against `tldraw@5.7.0` (`LICENSE.md`):
- **Development, testing, and staging** are permitted under the standard tldraw license.
- **Public Production deployments** require a `tldraw` Trial or Commercial license key (`VITE_TLDRAW_LICENSE_KEY`). Without a license key, tldraw displays a watermark and restricts production usage per `https://tldraw.dev`.
- To preserve portability and avoid lock-in, Visual Mind isolates `tldraw` behind a `CanvasEngineAdapter` interface in `apps/web/src/canvas/adapter/`, storing canonical note geometry and connections in domain models rather than opaque canvas snapshots.

---

## Local Development Setup (Preview)

1. Install dependencies from the repository root:
   ```bash
   npm install
   ```
2. Configure environment variables:
   - Copy `apps/api/.env.example` to `apps/api/.env`
   - Copy `apps/web/.env.example` to `apps/web/.env`
3. Start development servers:
   ```bash
   npm run dev
   ```
4. Run tests and typechecks:
   ```bash
   npm run typecheck
   npm test
   ```

See [ARCHITECTURE.md](./ARCHITECTURE.md), [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md), [API_DOCUMENTATION.md](./API_DOCUMENTATION.md), and [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) for complete technical specifications.
