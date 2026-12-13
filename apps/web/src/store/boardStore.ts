import {
  DEFAULT_PANEL_DIMENSIONS,
  generateObjectId,
  RELATIONSHIP_LABELS,
  type AttachmentDto,
  type BatchSyncRequest,
  type BatchSyncResponse,
  type BoardBackgroundStyle,
  type BoardDto,
  type BoardViewport,
  type ConnectionDto,
  type NoteDto,
  type PanelType,
  type RelationshipType,
  type SyncConflict,
  type TagDto,
} from '@visual-mind/shared';
import { create } from 'zustand';
import { useCanvasController } from '@/canvas/canvasController';
import { apiRequest } from '@/lib/apiClient';
import {
  enqueueOutboxSync,
  getCachedBoardBundle,
  listOutboxEntries,
  removeOutboxEntry,
  saveCachedBoardBundle,
} from '@/offline/indexedDb';

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'conflict' | 'error';

interface HistorySnapshot {
  notesById: Record<string, NoteDto>;
  connectionsById: Record<string, ConnectionDto>;
}

interface BoardState {
  board: BoardDto | null;
  notesById: Record<string, NoteDto>;
  connectionsById: Record<string, ConnectionDto>;
  attachmentsById: Record<string, AttachmentDto>;
  tags: TagDto[];
  selectedNoteIds: string[];
  selectedConnectionIds: string[];
  editingNoteId: string | null;
  connectingFromNoteId: string | null;
  viewport: BoardViewport;
  syncStatus: SyncStatus;
  lastSavedAt: string | null;
  conflicts: SyncConflict[];
  loading: boolean;
  error: string | null;

  dirtyNoteIds: Set<string>;
  deletedNoteIds: Set<string>;
  dirtyConnectionIds: Set<string>;
  deletedConnectionIds: Set<string>;
  clipboardNotes: NoteDto[];
  historyPast: HistorySnapshot[];
  historyFuture: HistorySnapshot[];

  loadBoard: (boardId: string) => Promise<void>;
  setSelectedNotes: (ids: string[]) => void;
  setSelectedConnections: (ids: string[]) => void;
  setEditingNoteId: (id: string | null) => void;
  setConnectingFromNoteId: (id: string | null) => void;
  setViewport: (viewport: BoardViewport, persist?: boolean) => void;
  setBackgroundStyle: (style: BoardBackgroundStyle) => void;

  createPanel: (panelType: PanelType, position?: { x: number; y: number }) => NoteDto | null;
  updateNoteLocal: (
    noteId: string,
    patch: Partial<NoteDto>,
    options?: { recordHistory?: boolean }
  ) => void;
  deleteNotesLocal: (noteIds: string[]) => void;
  duplicateNotesLocal: (noteIds: string[]) => NoteDto[];
  copySelectedNotes: () => void;
  pasteClipboardNotes: () => NoteDto[];

  createConnectionLocal: (
    sourceNoteId: string,
    targetNoteId: string,
    relationshipType?: RelationshipType
  ) => ConnectionDto | null;
  updateConnectionLocal: (connectionId: string, patch: Partial<ConnectionDto>) => void;
  deleteConnectionLocal: (connectionId: string) => void;

  undo: () => void;
  redo: () => void;

  addAttachmentLocal: (attachment: AttachmentDto, noteId?: string) => void;
  applyRemoteSync: (payload: {
    notesUpserted?: NoteDto[];
    notesDeleted?: string[];
    connectionsUpserted?: ConnectionDto[];
    connectionsDeleted?: string[];
  }) => void;
  flushSync: () => Promise<void>;
  replayOutbox: () => Promise<void>;
  resolveConflict: (conflictId: string, strategy: 'keep_local' | 'accept_server') => void;
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;

function toRecord<T extends { id: string }>(items: T[]): Record<string, T> {
  const record: Record<string, T> = {};
  for (const item of items) {
    record[item.id] = item;
  }
  return record;
}

function defaultContentForPanel(panelType: PanelType): NoteDto['content'] {
  switch (panelType) {
    case 'checklist':
      return {
        items: [
          { id: generateObjectId(), text: 'First task', checked: false },
          { id: generateObjectId(), text: 'Second task', checked: false },
        ],
      };
    case 'code':
      return { language: 'typescript', code: '// Write code here\nexport const ready = true;\n' };
    case 'link':
      return { url: 'https://', bookmarkTitle: 'Bookmark', bookmarkDescription: '' };
    case 'table':
      return {
        doc: {
          type: 'doc',
          content: [
            {
              type: 'table',
              content: [
                {
                  type: 'tableRow',
                  content: [
                    { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Column A' }] }] },
                    { type: 'tableHeader', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Column B' }] }] },
                  ],
                },
                {
                  type: 'tableRow',
                  content: [
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Value 1' }] }] },
                    { type: 'tableCell', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Value 2' }] }] },
                  ],
                },
              ],
            },
          ],
        },
      };
    case 'drawing':
      return { strokes: [] };
    default:
      return {
        doc: {
          type: 'doc',
          content: [{ type: 'paragraph' }],
        },
      };
  }
}

export const useBoardStore = create<BoardState>((set, get) => {
  const pushHistory = () => {
    const { notesById, connectionsById, historyPast } = get();
    set({
      historyPast: [...historyPast.slice(-29), { notesById, connectionsById }],
      historyFuture: [],
    });
  };

  const persistCache = () => {
    const { board, notesById, connectionsById, tags, attachmentsById } = get();
    if (!board) return;
    void saveCachedBoardBundle({
      board,
      notes: Object.values(notesById),
      connections: Object.values(connectionsById),
      tags,
      attachments: Object.values(attachmentsById),
    });
  };

  const scheduleSync = () => {
    persistCache();
    if (syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      void get().flushSync();
    }, 800);
  };

  return {
    board: null,
    notesById: {},
    connectionsById: {},
    attachmentsById: {},
    tags: [],
    selectedNoteIds: [],
    selectedConnectionIds: [],
    editingNoteId: null,
    connectingFromNoteId: null,
    viewport: { x: 0, y: 0, zoom: 1 },
    syncStatus: 'idle',
    lastSavedAt: null,
    conflicts: [],
    loading: false,
    error: null,

    dirtyNoteIds: new Set<string>(),
    deletedNoteIds: new Set<string>(),
    dirtyConnectionIds: new Set<string>(),
    deletedConnectionIds: new Set<string>(),
    clipboardNotes: [],
    historyPast: [],
    historyFuture: [],

    loadBoard: async (boardId) => {
      set({
        loading: true,
        error: null,
        selectedNoteIds: [],
        selectedConnectionIds: [],
        editingNoteId: null,
        connectingFromNoteId: null,
      });

      try {
        const bundle = await apiRequest<{
          board: BoardDto;
          notes: NoteDto[];
          connections: ConnectionDto[];
          tags: TagDto[];
          attachments: AttachmentDto[];
        }>(`/boards/${boardId}`);

        await saveCachedBoardBundle(bundle);
        set({
          board: bundle.board,
          notesById: toRecord(bundle.notes),
          connectionsById: toRecord(bundle.connections),
          attachmentsById: toRecord(bundle.attachments),
          tags: bundle.tags,
          viewport: bundle.board.viewport ?? { x: 0, y: 0, zoom: 1 },
          syncStatus: 'saved',
          dirtyNoteIds: new Set(),
          deletedNoteIds: new Set(),
          dirtyConnectionIds: new Set(),
          deletedConnectionIds: new Set(),
          historyPast: [],
          historyFuture: [],
        });
      } catch (err) {
        const cached = await getCachedBoardBundle(boardId);
        if (cached) {
          set({
            board: cached.board,
            notesById: toRecord(cached.notes),
            connectionsById: toRecord(cached.connections),
            attachmentsById: toRecord(cached.attachments),
            tags: cached.tags,
            viewport: cached.board.viewport ?? { x: 0, y: 0, zoom: 1 },
            syncStatus: navigator.onLine ? 'error' : 'offline',
            error: null,
          });
        } else {
          set({ error: err instanceof Error ? err.message : 'Failed to load board' });
        }
      } finally {
        set({ loading: false });
      }
    },

    setSelectedNotes: (ids) => set({ selectedNoteIds: ids, selectedConnectionIds: [] }),
    setSelectedConnections: (ids) => set({ selectedConnectionIds: ids, selectedNoteIds: [] }),
    setEditingNoteId: (id) => set({ editingNoteId: id }),
    setConnectingFromNoteId: (id) => set({ connectingFromNoteId: id }),

    setViewport: (viewport, persist = true) => {
      const board = get().board;
      set({
        viewport,
        board: board ? { ...board, viewport } : null,
      });
      if (persist) scheduleSync();
    },

    setBackgroundStyle: (backgroundStyle) => {
      const board = get().board;
      if (!board) return;
      set({ board: { ...board, backgroundStyle } });
      void apiRequest(`/boards/${board.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ backgroundStyle }),
      }).catch(() => undefined);
    },

    createPanel: (panelType, position) => {
      const { board, notesById, viewport, dirtyNoteIds } = get();
      if (!board) return null;

      pushHistory();
      const id = generateObjectId();
      const dims = DEFAULT_PANEL_DIMENSIONS[panelType];
      const count = Object.keys(notesById).length;
      const now = new Date().toISOString();
      const maxZ = Object.values(notesById).reduce((m, n) => Math.max(m, n.geometry.zIndex), 1);

      const viewportCenter = useCanvasController.getState().getViewportCenter();
      const cascadeX = ((count % 5) - 2) * 24;
      const cascadeY = ((count % 4) - 1) * 20;
      const x =
        position?.x ??
        (viewportCenter
          ? Math.round(viewportCenter.x - dims.width / 2 + cascadeX)
          : Math.round(-viewport.x + 120 + (count % 4) * 40));
      const y =
        position?.y ??
        (viewportCenter
          ? Math.round(viewportCenter.y - dims.height / 2 + cascadeY)
          : Math.round(-viewport.y + 100 + (count % 4) * 32));

      const note: NoteDto = {
        id,
        ownerId: board.ownerId,
        workspaceId: board.workspaceId,
        boardId: board.id,
        panelType,
        title: `New ${panelType.replace('_', ' ')}`.replace(/\b\w/g, (c) => c.toUpperCase()),
        content: defaultContentForPanel(panelType),
        plainText: '',
        geometry: { x, y, width: dims.width, height: dims.height, zIndex: maxZ + 1 },
        style: { backgroundColor: '#141D1A' },
        isCollapsed: false,
        isPinned: false,
        groupId: null,
        tags: [],
        attachmentIds: [],
        version: 1,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      };

      const nextDirty = new Set(dirtyNoteIds);
      nextDirty.add(id);

      set({
        notesById: { ...notesById, [id]: note },
        selectedNoteIds: [id],
        dirtyNoteIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
      return note;
    },

    updateNoteLocal: (noteId, patch, options) => {
      const existing = get().notesById[noteId];
      if (!existing) return;
      if (options?.recordHistory) {
        pushHistory();
      }
      const nextNote: NoteDto = {
        ...existing,
        ...patch,
        geometry: patch.geometry ? { ...existing.geometry, ...patch.geometry } : existing.geometry,
        style: patch.style ? { ...existing.style, ...patch.style } : existing.style,
        content: patch.content ? { ...existing.content, ...patch.content } : existing.content,
        updatedAt: new Date().toISOString(),
      };
      const nextDirty = new Set(get().dirtyNoteIds);
      nextDirty.add(noteId);

      set({
        notesById: { ...get().notesById, [noteId]: nextNote },
        dirtyNoteIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    deleteNotesLocal: (noteIds) => {
      if (noteIds.length === 0) return;
      pushHistory();
      const idSet = new Set(noteIds);
      const nextNotes = { ...get().notesById };
      const nextDeletedNotes = new Set(get().deletedNoteIds);
      const nextDirtyNotes = new Set(get().dirtyNoteIds);

      for (const id of noteIds) {
        delete nextNotes[id];
        nextDirtyNotes.delete(id);
        nextDeletedNotes.add(id);
      }

      // Prevent orphaned references to deleted panels
      const nextConns = { ...get().connectionsById };
      const nextDeletedConns = new Set(get().deletedConnectionIds);
      const nextDirtyConns = new Set(get().dirtyConnectionIds);
      for (const [connId, conn] of Object.entries(nextConns)) {
        if (idSet.has(conn.sourceNoteId) || idSet.has(conn.targetNoteId)) {
          delete nextConns[connId];
          nextDirtyConns.delete(connId);
          nextDeletedConns.add(connId);
        }
      }

      set({
        notesById: nextNotes,
        connectionsById: nextConns,
        selectedNoteIds: get().selectedNoteIds.filter((id) => !idSet.has(id)),
        editingNoteId:
          get().editingNoteId && idSet.has(get().editingNoteId!) ? null : get().editingNoteId,
        deletedNoteIds: nextDeletedNotes,
        dirtyNoteIds: nextDirtyNotes,
        deletedConnectionIds: nextDeletedConns,
        dirtyConnectionIds: nextDirtyConns,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    duplicateNotesLocal: (noteIds) => {
      const { notesById, dirtyNoteIds } = get();
      if (noteIds.length === 0) return [];
      pushHistory();
      const created: NoteDto[] = [];
      const nextNotes = { ...notesById };
      const nextDirty = new Set(dirtyNoteIds);
      const now = new Date().toISOString();

      for (const id of noteIds) {
        const src = notesById[id];
        if (!src) continue;
        const copyId = generateObjectId();
        const copy: NoteDto = {
          ...src,
          id: copyId,
          title: `${src.title} (Copy)`,
          geometry: { ...src.geometry, x: src.geometry.x + 36, y: src.geometry.y + 36 },
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        nextNotes[copyId] = copy;
        nextDirty.add(copyId);
        created.push(copy);
      }

      set({
        notesById: nextNotes,
        selectedNoteIds: created.map((n) => n.id),
        dirtyNoteIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
      return created;
    },

    copySelectedNotes: () => {
      const { selectedNoteIds, notesById } = get();
      const copied = selectedNoteIds
        .map((id) => notesById[id])
        .filter((n): n is NoteDto => Boolean(n));
      set({ clipboardNotes: copied });
    },

    pasteClipboardNotes: () => {
      const { clipboardNotes, notesById, dirtyNoteIds, board } = get();
      if (!board || clipboardNotes.length === 0) return [];
      pushHistory();
      const nextNotes = { ...notesById };
      const nextDirty = new Set(dirtyNoteIds);
      const pasted: NoteDto[] = [];
      const now = new Date().toISOString();

      for (const src of clipboardNotes) {
        const newId = generateObjectId();
        const clone: NoteDto = {
          ...src,
          id: newId,
          boardId: board.id,
          geometry: { ...src.geometry, x: src.geometry.x + 48, y: src.geometry.y + 48 },
          version: 1,
          createdAt: now,
          updatedAt: now,
        };
        nextNotes[newId] = clone;
        nextDirty.add(newId);
        pasted.push(clone);
      }

      set({
        notesById: nextNotes,
        selectedNoteIds: pasted.map((n) => n.id),
        dirtyNoteIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
      return pasted;
    },

    createConnectionLocal: (sourceNoteId, targetNoteId, relationshipType = 'related_to') => {
      const { board, notesById, connectionsById, dirtyConnectionIds } = get();
      if (!board || sourceNoteId === targetNoteId) return null;
      if (!notesById[sourceNoteId] || !notesById[targetNoteId]) return null;

      pushHistory();
      const id = generateObjectId();
      const now = new Date().toISOString();
      const conn: ConnectionDto = {
        id,
        ownerId: board.ownerId,
        workspaceId: board.workspaceId,
        boardId: board.id,
        sourceNoteId,
        targetNoteId,
        relationshipType,
        label: RELATIONSHIP_LABELS[relationshipType],
        direction: 'directed',
        lineStyle: {
          curveType: 'curved',
          strokeStyle: 'solid',
          color: '#34D399',
          strokeWidth: 2,
        },
        version: 1,
        createdAt: now,
        updatedAt: now,
      };

      const nextDirty = new Set(dirtyConnectionIds);
      nextDirty.add(id);

      set({
        connectionsById: { ...connectionsById, [id]: conn },
        selectedConnectionIds: [id],
        selectedNoteIds: [],
        connectingFromNoteId: null,
        dirtyConnectionIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
      return conn;
    },

    updateConnectionLocal: (connectionId, patch) => {
      const existing = get().connectionsById[connectionId];
      if (!existing) return;
      pushHistory();
      const updated: ConnectionDto = {
        ...existing,
        ...patch,
        lineStyle: patch.lineStyle
          ? { ...existing.lineStyle, ...patch.lineStyle }
          : existing.lineStyle,
        updatedAt: new Date().toISOString(),
      };
      const nextDirty = new Set(get().dirtyConnectionIds);
      nextDirty.add(connectionId);

      set({
        connectionsById: { ...get().connectionsById, [connectionId]: updated },
        dirtyConnectionIds: nextDirty,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    deleteConnectionLocal: (connectionId) => {
      if (!get().connectionsById[connectionId]) return;
      pushHistory();
      const nextConns = { ...get().connectionsById };
      delete nextConns[connectionId];
      const nextDirty = new Set(get().dirtyConnectionIds);
      nextDirty.delete(connectionId);
      const nextDeleted = new Set(get().deletedConnectionIds);
      nextDeleted.add(connectionId);

      set({
        connectionsById: nextConns,
        selectedConnectionIds: get().selectedConnectionIds.filter((id) => id !== connectionId),
        dirtyConnectionIds: nextDirty,
        deletedConnectionIds: nextDeleted,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    undo: () => {
      const { historyPast, historyFuture, notesById, connectionsById } = get();
      const prev = historyPast[historyPast.length - 1];
      if (!prev) return;
      const nextDirtyNotes = new Set(Object.keys(prev.notesById));
      const nextDeletedNotes = new Set(
        Object.keys(notesById).filter((id) => !prev.notesById[id])
      );
      const nextDirtyConns = new Set(Object.keys(prev.connectionsById));
      const nextDeletedConns = new Set(
        Object.keys(connectionsById).filter((id) => !prev.connectionsById[id])
      );

      set({
        notesById: prev.notesById,
        connectionsById: prev.connectionsById,
        historyPast: historyPast.slice(0, -1),
        historyFuture: [{ notesById, connectionsById }, ...historyFuture.slice(0, 29)],
        dirtyNoteIds: nextDirtyNotes,
        deletedNoteIds: nextDeletedNotes,
        dirtyConnectionIds: nextDirtyConns,
        deletedConnectionIds: nextDeletedConns,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    redo: () => {
      const { historyPast, historyFuture, notesById, connectionsById } = get();
      const next = historyFuture[0];
      if (!next) return;
      const nextDirtyNotes = new Set(Object.keys(next.notesById));
      const nextDeletedNotes = new Set(
        Object.keys(notesById).filter((id) => !next.notesById[id])
      );
      const nextDirtyConns = new Set(Object.keys(next.connectionsById));
      const nextDeletedConns = new Set(
        Object.keys(connectionsById).filter((id) => !next.connectionsById[id])
      );

      set({
        notesById: next.notesById,
        connectionsById: next.connectionsById,
        historyPast: [...historyPast, { notesById, connectionsById }],
        historyFuture: historyFuture.slice(1),
        dirtyNoteIds: nextDirtyNotes,
        deletedNoteIds: nextDeletedNotes,
        dirtyConnectionIds: nextDirtyConns,
        deletedConnectionIds: nextDeletedConns,
        syncStatus: 'saving',
      });
      scheduleSync();
    },

    addAttachmentLocal: (attachment, noteId) => {
      const nextAttachments = { ...get().attachmentsById, [attachment.id]: attachment };
      set({ attachmentsById: nextAttachments });
      if (noteId && get().notesById[noteId]) {
        const note = get().notesById[noteId]!;
        if (!note.attachmentIds.includes(attachment.id)) {
          get().updateNoteLocal(noteId, {
            attachmentIds: [...note.attachmentIds, attachment.id],
          });
        }
      }
    },

    applyRemoteSync: (payload) => {
      const nextNotes = { ...get().notesById };
      for (const note of payload.notesUpserted ?? []) {
        nextNotes[note.id] = note;
      }
      for (const deletedId of payload.notesDeleted ?? []) {
        delete nextNotes[deletedId];
      }

      const nextConns = { ...get().connectionsById };
      for (const conn of payload.connectionsUpserted ?? []) {
        nextConns[conn.id] = conn;
      }
      for (const deletedId of payload.connectionsDeleted ?? []) {
        delete nextConns[deletedId];
      }

      set({ notesById: nextNotes, connectionsById: nextConns });
      persistCache();
    },

    flushSync: async () => {
      const {
        board,
        notesById,
        connectionsById,
        dirtyNoteIds,
        deletedNoteIds,
        dirtyConnectionIds,
        deletedConnectionIds,
        viewport,
      } = get();
      if (!board) return;

      const hasChanges =
        dirtyNoteIds.size > 0 ||
        deletedNoteIds.size > 0 ||
        dirtyConnectionIds.size > 0 ||
        deletedConnectionIds.size > 0;
      if (!hasChanges) return;

      const payload: BatchSyncRequest = {
        clientTimestamp: new Date().toISOString(),
        viewport,
        notesUpserted: Array.from(dirtyNoteIds)
          .map((id) => notesById[id])
          .filter((n): n is NoteDto => Boolean(n))
          .map((n) => ({
            id: n.id,
            expectedVersion: n.version,
            patch: {
              panelType: n.panelType,
              title: n.title,
              content: n.content,
              plainText: n.plainText,
              geometry: n.geometry,
              style: n.style,
              isCollapsed: n.isCollapsed,
              isPinned: n.isPinned,
              groupId: n.groupId,
              tags: n.tags,
              attachmentIds: n.attachmentIds,
            },
          })),
        notesDeleted: Array.from(deletedNoteIds),
        connectionsUpserted: Array.from(dirtyConnectionIds)
          .map((id) => connectionsById[id])
          .filter((c): c is ConnectionDto => Boolean(c))
          .map((c) => ({
            id: c.id,
            expectedVersion: c.version,
            patch: {
              sourceNoteId: c.sourceNoteId,
              targetNoteId: c.targetNoteId,
              relationshipType: c.relationshipType,
              label: c.label,
              direction: c.direction,
              lineStyle: c.lineStyle,
            },
          })),
        connectionsDeleted: Array.from(deletedConnectionIds),
      };

      // Clear local dirty sets optimistically and capture snapshot for offline fallback
      set({
        dirtyNoteIds: new Set(),
        deletedNoteIds: new Set(),
        dirtyConnectionIds: new Set(),
        deletedConnectionIds: new Set(),
      });

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await enqueueOutboxSync({
          id: generateObjectId(),
          boardId: board.id,
          payload,
          createdAt: payload.clientTimestamp,
        });
        set({ syncStatus: 'offline' });
        return;
      }

      try {
        set({ syncStatus: 'saving' });
        const result = await apiRequest<BatchSyncResponse>(`/boards/${board.id}/sync`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });

        const updatedNotes = { ...get().notesById };
        for (const n of result.appliedNotes) {
          updatedNotes[n.id] = n;
        }
        const updatedConns = { ...get().connectionsById };
        for (const c of result.appliedConnections) {
          updatedConns[c.id] = c;
        }

        set({
          notesById: updatedNotes,
          connectionsById: updatedConns,
          conflicts: [...get().conflicts, ...result.conflicts],
          syncStatus: result.conflicts.length > 0 ? 'conflict' : 'saved',
          lastSavedAt: result.serverTimestamp,
        });
        persistCache();
      } catch {
        await enqueueOutboxSync({
          id: generateObjectId(),
          boardId: board.id,
          payload,
          createdAt: payload.clientTimestamp,
        });
        set({ syncStatus: navigator.onLine ? 'error' : 'offline' });
      }
    },

    replayOutbox: async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const entries = await listOutboxEntries();
      for (const entry of entries) {
        try {
          const result = await apiRequest<BatchSyncResponse>(`/boards/${entry.boardId}/sync`, {
            method: 'POST',
            body: JSON.stringify(entry.payload),
          });
          await removeOutboxEntry(entry.id);
          if (get().board?.id === entry.boardId) {
            get().applyRemoteSync({
              notesUpserted: result.appliedNotes,
              notesDeleted: result.deletedNoteIds,
              connectionsUpserted: result.appliedConnections,
              connectionsDeleted: result.deletedConnectionIds,
            });
            set({
              conflicts: [...get().conflicts, ...result.conflicts],
              syncStatus: result.conflicts.length > 0 ? 'conflict' : 'saved',
              lastSavedAt: result.serverTimestamp,
            });
          }
        } catch {
          break;
        }
      }
    },

    resolveConflict: (conflictId, strategy) => {
      const conflict = get().conflicts.find((c) => c.id === conflictId);
      if (!conflict) return;

      if (conflict.entityType === 'note') {
        const serverNote = conflict.serverRecord as NoteDto;
        if (strategy === 'accept_server') {
          set({
            notesById: { ...get().notesById, [serverNote.id]: serverNote },
          });
        } else {
          const localNote = get().notesById[serverNote.id];
          if (localNote) {
            const nextDirty = new Set(get().dirtyNoteIds);
            nextDirty.add(localNote.id);
            set({
              notesById: {
                ...get().notesById,
                [localNote.id]: { ...localNote, version: serverNote.version },
              },
              dirtyNoteIds: nextDirty,
            });
            scheduleSync();
          }
        }
      }

      const remaining = get().conflicts.filter((c) => c.id !== conflictId);
      set({
        conflicts: remaining,
        syncStatus: remaining.length > 0 ? 'conflict' : 'saved',
      });
    },
  };
});
