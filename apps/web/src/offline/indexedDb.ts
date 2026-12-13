import { openDB, type IDBPDatabase } from 'idb';
import type {
  AttachmentDto,
  BatchSyncRequest,
  BoardDto,
  ConnectionDto,
  NoteDto,
  TagDto,
  WorkspaceDto,
} from '@visual-mind/shared';

export interface CachedBoardBundle {
  board: BoardDto;
  notes: NoteDto[];
  connections: ConnectionDto[];
  tags: TagDto[];
  attachments: AttachmentDto[];
  cachedAt: string;
}

export interface OutboxEntry {
  id: string;
  boardId: string;
  payload: BatchSyncRequest;
  createdAt: string;
}

const DB_NAME = 'visual-mind-offline';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('boards')) {
          db.createObjectStore('boards', { keyPath: 'board.id' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          db.createObjectStore('outbox', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveCachedBoardBundle(bundle: Omit<CachedBoardBundle, 'cachedAt'>): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.put('boards', { ...bundle, cachedAt: new Date().toISOString() });
}

export async function getCachedBoardBundle(boardId: string): Promise<CachedBoardBundle | null> {
  const promise = getDb();
  if (!promise) return null;
  const db = await promise;
  return (await db.get('boards', boardId)) ?? null;
}

export async function saveCachedWorkspaces(workspaces: WorkspaceDto[]): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.put('meta', { key: 'workspaces', value: workspaces, updatedAt: new Date().toISOString() });
}

export async function getCachedWorkspaces(): Promise<WorkspaceDto[]> {
  const promise = getDb();
  if (!promise) return [];
  const db = await promise;
  const record = await db.get('meta', 'workspaces');
  return (record?.value as WorkspaceDto[] | undefined) ?? [];
}

export async function enqueueOutboxSync(entry: OutboxEntry): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.put('outbox', entry);
}

export async function listOutboxEntries(): Promise<OutboxEntry[]> {
  const promise = getDb();
  if (!promise) return [];
  const db = await promise;
  const all = (await db.getAll('outbox')) as OutboxEntry[];
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeOutboxEntry(id: string): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.delete('outbox', id);
}
