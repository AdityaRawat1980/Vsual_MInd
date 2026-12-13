# API Documentation — Visual Mind

**Base URL:** `/api/v1`  
**Authentication:** All endpoints except `/health` require `Authorization: Bearer <Firebase_ID_Token>`.  
**Content-Type:** `application/json` (except `POST /attachments/upload` which uses `multipart/form-data`).

---

## Standard Error Format

```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | RATE_LIMITED | INTERNAL_ERROR",
    "message": "Human-readable description",
    "details": {}
  }
}
```

---

## 1. Health & Auth

- `GET /api/v1/health` — Public health check (`{ status: "ok", db: "connected" | "disconnected", timestamp }`).
- `GET /api/v1/auth/me` — Verify Firebase token, auto-provision `User` profile on first login (and default "Personal Knowledge" workspace + welcome board), return user + preferences.
- `PATCH /api/v1/auth/preferences` — Update `theme`, `defaultGrid`, `lastWorkspaceId`, `lastBoardId`.

---

## 2. Workspaces

- `GET /api/v1/workspaces` — List all non-archived workspaces owned by the authenticated user (with board counts).
- `POST /api/v1/workspaces` — Create workspace (`name`, `description?`, `icon?`, `color?`).
- `PATCH /api/v1/workspaces/:workspaceId` — Rename or update workspace metadata.
- `DELETE /api/v1/workspaces/:workspaceId` — Delete/archive workspace and cascade boards, notes, connections, attachments.

---

## 3. Boards

- `GET /api/v1/workspaces/:workspaceId/boards` — List boards in a workspace.
- `GET /api/v1/boards/recent` — List recently opened boards and favorite boards across all workspaces.
- `POST /api/v1/workspaces/:workspaceId/boards` — Create a new board.
- `GET /api/v1/boards/:boardId` — Load full board payload: `board`, `notes[]`, `connections[]`, `tags[]`, `attachments[]`. Updates `lastOpenedAt`.
- `PATCH /api/v1/boards/:boardId` — Update board `title`, `description`, `isFavorite`, `backgroundStyle`, or `viewport` (`{ x, y, zoom }`).
- `POST /api/v1/boards/:boardId/duplicate` — Deep-clone board, all its notes, and remapped connections.
- `DELETE /api/v1/boards/:boardId` — Delete board and cascade its notes, connections, and version histories.

---

## 4. Notes (Floating Panels)

- `POST /api/v1/boards/:boardId/notes` — Create a new floating panel (`panelType`, `title`, `content`, `geometry`, `style`, `tags`).
- `PATCH /api/v1/notes/:noteId` — Partial update of note content, title, geometry, style, collapse/pin state, tags, with optional `expectedVersion` for conflict detection (`409` if mismatched).
- `DELETE /api/v1/notes/:noteId` — Delete note and atomically remove any incoming/outgoing `Connection` records referencing it.
- `GET /api/v1/notes/:noteId/versions` — List `VersionHistory` entries for a note.
- `POST /api/v1/notes/:noteId/versions/:versionId/restore` — Restore a note to a prior version (creating a backup snapshot first).

---

## 5. Connections (Relationships)

- `POST /api/v1/boards/:boardId/connections` — Create a connection between `sourceNoteId` and `targetNoteId` (validates both notes belong to `boardId` and `ownerId`).
- `PATCH /api/v1/connections/:connectionId` — Update `relationshipType`, `label`, `direction`, or `lineStyle`.
- `DELETE /api/v1/connections/:connectionId` — Remove connection.

---

## 6. Batch Synchronization & Offline Replay

- `POST /api/v1/boards/:boardId/sync`
  - Accepts queued offline/debounced mutations:
    ```json
    {
      "clientTimestamp": "2026-12-03T18:00:00.000Z",
      "viewport": { "x": 120, "y": -40, "zoom": 0.95 },
      "notesUpserted": [ { "id": "...", "expectedVersion": 3, "patch": { ... } } ],
      "notesDeleted": [ "..." ],
      "connectionsUpserted": [ ... ],
      "connectionsDeleted": [ "..." ]
    }
    ```
  - Returns `{ applied: [...], conflicts: [{ entityType, id, serverRecord, clientPatch }], serverTimestamp }`.
  - Broadcasts applied changes to other connected sockets in `board:<boardId>`.

---

## 7. Search & Graph

- `GET /api/v1/search?q=...&workspaceId=...&panelType=...&tag=...`
  - Searches across note `title`, `plainText`, `tags`, `panelType`, connected note titles, and attachment `fileName`s scoped strictly to `ownerId`.
- `GET /api/v1/boards/:boardId/graph?tag=...&panelType=...`
  - Returns optimized graph projection `{ nodes: [...], edges: [...] }` for Graph View.

---

## 8. Tags & Attachments

- `GET /api/v1/tags` / `POST /api/v1/tags` / `DELETE /api/v1/tags/:tagId`
- `POST /api/v1/attachments/upload` — Multipart upload (`file`, `boardId`, `noteId?`). Validates MIME type + file size, uploads to configured storage provider, returns `Attachment` metadata + URL.
- `DELETE /api/v1/attachments/:attachmentId` — Removes storage object + MongoDB record + unlinks from note.

---

## 9. Socket.IO Events (`/socket.io`)

- **Handshake Auth**: `socket.handshake.auth.token` (Firebase ID token verified server-side).
- **Client -> Server**:
  - `board:join` (`{ boardId }`) — Server checks ownership before joining room `board:<boardId>`.
  - `board:leave` (`{ boardId }`)
- **Server -> Client** (broadcast to user's other active sessions/tabs):
  - `board:synced` (`{ boardId, notesUpserted, notesDeleted, connectionsUpserted, connectionsDeleted, senderSocketId }`)
  - `board:updated` (`{ boardId, board }`)
