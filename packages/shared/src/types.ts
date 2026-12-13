import type {
  BoardBackgroundStyle,
  ConnectionDirection,
  CurveType,
  PanelType,
  RelationshipType,
  StrokeStyle,
  ThemeMode,
} from './constants.js';

export interface UserPreferences {
  theme: ThemeMode;
  defaultGrid: BoardBackgroundStyle;
  lastWorkspaceId?: string | null;
  lastBoardId?: string | null;
}

export interface UserDto {
  id: string;
  firebaseUid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  preferences: UserPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDto {
  id: string;
  ownerId: string;
  name: string;
  description?: string;
  icon?: string;
  color: string;
  isArchived: boolean;
  sortOrder: number;
  boardCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoardViewport {
  x: number;
  y: number;
  zoom: number;
}

export interface BoardDto {
  id: string;
  ownerId: string;
  workspaceId: string;
  title: string;
  description?: string;
  isFavorite: boolean;
  isArchived: boolean;
  lastOpenedAt: string;
  viewport: BoardViewport;
  backgroundStyle: BoardBackgroundStyle;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface NoteGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  rotation?: number;
}

export interface NoteStyle {
  backgroundColor: string;
  borderColor?: string;
  textColor?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteContent {
  type?: string;
  doc?: Record<string, unknown>;
  language?: string;
  code?: string;
  items?: ChecklistItem[];
  url?: string;
  bookmarkTitle?: string;
  bookmarkDescription?: string;
  attachmentId?: string;
  strokes?: Array<{ points: Array<[number, number]>; color: string; size: number }>;
  [key: string]: unknown;
}

export interface NoteDto {
  id: string;
  ownerId: string;
  workspaceId: string;
  boardId: string;
  panelType: PanelType;
  title: string;
  content: NoteContent;
  plainText: string;
  geometry: NoteGeometry;
  style: NoteStyle;
  isCollapsed: boolean;
  isPinned: boolean;
  groupId?: string | null;
  tags: string[];
  attachmentIds: string[];
  version: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectionLineStyle {
  curveType: CurveType;
  strokeStyle: StrokeStyle;
  color: string;
  strokeWidth: number;
}

export interface ConnectionDto {
  id: string;
  ownerId: string;
  workspaceId: string;
  boardId: string;
  sourceNoteId: string;
  targetNoteId: string;
  relationshipType: RelationshipType;
  label: string;
  direction: ConnectionDirection;
  lineStyle: ConnectionLineStyle;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface AttachmentDto {
  id: string;
  ownerId: string;
  workspaceId: string;
  boardId: string;
  noteId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'cloudinary' | 'supabase' | 'local';
  storageKey: string;
  url: string;
  thumbnailUrl?: string;
  metadata?: {
    width?: number;
    height?: number;
    pageCount?: number;
    durationSec?: number;
  };
  createdAt: string;
}

export interface TagDto {
  id: string;
  ownerId: string;
  workspaceId?: string | null;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface VersionHistoryDto {
  id: string;
  ownerId: string;
  boardId: string;
  noteId: string;
  versionNumber: number;
  title: string;
  content: NoteContent;
  geometry: NoteGeometry;
  changeSummary: string;
  createdAt: string;
}

export interface SyncNoteMutation {
  id: string;
  expectedVersion?: number;
  patch: Partial<
    Pick<
      NoteDto,
      | 'panelType'
      | 'title'
      | 'content'
      | 'plainText'
      | 'geometry'
      | 'style'
      | 'isCollapsed'
      | 'isPinned'
      | 'groupId'
      | 'tags'
      | 'attachmentIds'
    >
  >;
}

export interface SyncConnectionMutation {
  id: string;
  expectedVersion?: number;
  patch: Partial<
    Pick<
      ConnectionDto,
      'sourceNoteId' | 'targetNoteId' | 'relationshipType' | 'label' | 'direction' | 'lineStyle'
    >
  >;
}

export interface BatchSyncRequest {
  clientTimestamp: string;
  viewport?: BoardViewport;
  notesUpserted?: SyncNoteMutation[];
  notesDeleted?: string[];
  connectionsUpserted?: SyncConnectionMutation[];
  connectionsDeleted?: string[];
}

export interface SyncConflict {
  entityType: 'note' | 'connection';
  id: string;
  serverRecord: NoteDto | ConnectionDto;
  clientPatch: Record<string, unknown>;
}

export interface BatchSyncResponse {
  appliedNotes: NoteDto[];
  deletedNoteIds: string[];
  appliedConnections: ConnectionDto[];
  deletedConnectionIds: string[];
  conflicts: SyncConflict[];
  serverTimestamp: string;
}
