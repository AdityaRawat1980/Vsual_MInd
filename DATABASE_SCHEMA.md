# Database Schema — Visual Mind (MongoDB + Mongoose)

All collections enforce `ownerId` ownership, UTC timestamps (`createdAt`, `updatedAt`), and strict indexes for multi-tenant isolation and low-latency queries.

---

## 1. Entity Relationship Overview

```text
User (1) ────< Workspace (N) ────< Board (N) ────< Note (N)
  │                                  │               │
  │                                  ├────< Connection (N)  (sourceNoteId -> targetNoteId)
  │                                  │               │
  ├────< Tag (N)                     └───────────────┴────< Attachment (N)
  │                                                  │
  └──────────────────────────────────────────────────┴────< VersionHistory (N)
```

---

## 2. Collection Definitions

### `users` (`User`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `firebaseUid` | String | Unique, indexed, required |
| `email` | String | Unique, lowercase, trimmed, required |
| `displayName` | String | Required, max 120 chars |
| `avatarUrl` | String | Optional validated URL |
| `preferences` | Object | `{ theme: 'light' \| 'dark' \| 'system', defaultGrid: 'dots' \| 'grid' \| 'none', lastWorkspaceId?, lastBoardId? }` |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:** `{ firebaseUid: 1 }` (unique), `{ email: 1 }` (unique).

---

### `workspaces` (`Workspace`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required, indexed |
| `name` | String | Required, 1–100 chars |
| `description` | String | Optional, max 500 chars |
| `icon` | String | Optional emoji or Lucide icon key |
| `color` | String | Hex color token |
| `isArchived` | Boolean | Default `false` |
| `sortOrder` | Number | Default `0` |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:** `{ ownerId: 1, isArchived: 1, sortOrder: 1 }`.

---

### `boards` (`Board`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required |
| `workspaceId` | ObjectId (ref `Workspace`) | Required |
| `title` | String | Required, 1–150 chars |
| `description` | String | Optional, max 500 chars |
| `isFavorite` | Boolean | Default `false` |
| `isArchived` | Boolean | Default `false` |
| `lastOpenedAt` | Date | Used for "Recently opened boards" |
| `viewport` | Object | `{ x: number, y: number, zoom: number }` (saved separately from note content) |
| `backgroundStyle` | String | `'dots' \| 'grid' \| 'plain'` (default `'dots'`) |
| `version` | Number | Optimistic board revision counter, default `1` |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:**
- `{ ownerId: 1, workspaceId: 1, isArchived: 1 }`
- `{ ownerId: 1, isFavorite: 1 }`
- `{ ownerId: 1, lastOpenedAt: -1 }`

---

### `notes` (`Note`)
Separates **canvas geometry** (`geometry`) from **editor content** (`content` / `plainText`) as required.

| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key (stable UUID/ObjectId referenced by `tldraw` shape IDs & connections) |
| `ownerId` | ObjectId (ref `User`) | Required |
| `workspaceId` | ObjectId (ref `Workspace`) | Required |
| `boardId` | ObjectId (ref `Board`) | Required |
| `panelType` | Enum | `'text' \| 'rich_text' \| 'image' \| 'code' \| 'checklist' \| 'pdf' \| 'link' \| 'video' \| 'table' \| 'drawing'` |
| `title` | String | Default `'Untitled Note'`, max 200 chars |
| `content` | Mixed (JSON) | Structured TipTap ProseMirror JSON (or panel-specific structured JSON, e.g. code language + code, checklist items, bookmark URL/metadata, drawing strokes) |
| `plainText` | String | Extracted searchable plain text for full-text search & previews |
| `geometry` | Object | `{ x: number, y: number, width: number, height: number, zIndex: number, rotation?: number }` |
| `style` | Object | `{ backgroundColor: string, borderColor?: string, textColor?: string }` |
| `isCollapsed` | Boolean | Default `false` |
| `isPinned` | Boolean | Default `false` |
| `groupId` | String / ObjectId | Optional visual group ID |
| `tagIds` | Array<ObjectId> | References `Tag._id` |
| `tags` | Array<String> | Denormalized tag names for fast search/filtering |
| `attachmentIds` | Array<ObjectId> | References `Attachment._id` |
| `version` | Number | Optimistic concurrency version, incremented on each save, default `1` |
| `deletedAt` | Date \| null | Soft-delete support for sync/recovery, default `null` |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:**
- `{ ownerId: 1, boardId: 1, deletedAt: 1 }` (primary board load)
- `{ ownerId: 1, workspaceId: 1, panelType: 1 }`
- `{ ownerId: 1, tags: 1 }`
- Text index: `{ title: 'text', plainText: 'text', tags: 'text' }` (global search)

---

### `connections` (`Connection`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required |
| `workspaceId` | ObjectId (ref `Workspace`) | Required |
| `boardId` | ObjectId (ref `Board`) | Required |
| `sourceNoteId` | ObjectId (ref `Note`) | Required |
| `targetNoteId` | ObjectId (ref `Note`) | Required (must differ from `sourceNoteId` or allow self-loop prevention) |
| `relationshipType` | Enum | `'related_to' \| 'depends_on' \| 'parent_of' \| 'child_of' \| 'reference' \| 'further_explanation' \| 'implementation_of' \| 'custom'` |
| `label` | String | Max 80 chars, optional display label |
| `direction` | Enum | `'directed' \| 'bidirectional' \| 'undirected'` |
| `lineStyle` | Object | `{ curveType: 'curved' \| 'straight' \| 'orthogonal', strokeStyle: 'solid' \| 'dashed' \| 'dotted', color: string, strokeWidth: number }` |
| `version` | Number | Default `1` |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:**
- `{ ownerId: 1, boardId: 1 }`
- `{ ownerId: 1, sourceNoteId: 1 }`
- `{ ownerId: 1, targetNoteId: 1 }`

---

### `attachments` (`Attachment`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required |
| `workspaceId` | ObjectId (ref `Workspace`) | Required |
| `boardId` | ObjectId (ref `Board`) | Required |
| `noteId` | ObjectId (ref `Note`) | Optional until bound to a note, then required |
| `fileName` | String | Sanitized original file name, max 255 chars |
| `mimeType` | String | Allowlisted MIME type |
| `sizeBytes` | Number | Validated file size |
| `storageProvider` | Enum | `'cloudinary' \| 'supabase' \| 'local'` |
| `storageKey` | String | Remote public ID / object path for deletion |
| `url` | String | CDN/signed delivery URL |
| `thumbnailUrl` | String | Optional generated thumbnail URL |
| `metadata` | Object | `{ width?: number, height?: number, pageCount?: number, durationSec?: number }` |
| `createdAt` | Date | Auto |

**Indexes:**
- `{ ownerId: 1, noteId: 1 }`
- `{ ownerId: 1, fileName: 1 }`

---

### `tags` (`Tag`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required |
| `workspaceId` | ObjectId (ref `Workspace`) | Optional (null = global user tag) |
| `name` | String | Required, normalized lowercase slug/label, max 50 chars |
| `color` | String | Hex color |
| `createdAt` | Date | Auto |
| `updatedAt` | Date | Auto |

**Indexes:** `{ ownerId: 1, workspaceId: 1, name: 1 }` (unique per user+workspace).

---

### `versionhistories` (`VersionHistory`)
| Field | Type | Constraints / Notes |
|---|---|---|
| `_id` | ObjectId | Primary key |
| `ownerId` | ObjectId (ref `User`) | Required |
| `boardId` | ObjectId (ref `Board`) | Required |
| `noteId` | ObjectId (ref `Note`) | Required |
| `versionNumber` | Number | Monotonic revision number for that note |
| `title` | String | Snapshot title |
| `content` | Mixed (JSON) | Snapshot TipTap/panel JSON |
| `geometry` | Object | Snapshot `{ x, y, width, height }` |
| `changeSummary` | String | e.g. `'autosave'`, `'manual_checkpoint'`, `'conflict_backup'`, `'restored'` |
| `createdAt` | Date | Auto |

**Indexes:** `{ ownerId: 1, noteId: 1, versionNumber: -1 }`.
