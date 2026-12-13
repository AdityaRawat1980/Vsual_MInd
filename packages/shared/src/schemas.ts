import { z } from 'zod';
import {
  BOARD_BACKGROUND_STYLES,
  CONNECTION_DIRECTIONS,
  CURVE_TYPES,
  PANEL_TYPES,
  RELATIONSHIP_TYPES,
  STROKE_STYLES,
  THEME_MODES,
} from './constants.js';

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL must use http or https protocol' }
  );

export const userPreferencesSchema = z.object({
  theme: z.enum(THEME_MODES).optional(),
  defaultGrid: z.enum(BOARD_BACKGROUND_STYLES).optional(),
  lastWorkspaceId: z.string().min(1).nullable().optional(),
  lastBoardId: z.string().min(1).nullable().optional(),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, 'Workspace name is required').max(100),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(32).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .default('#6366f1'),
});

export const updateWorkspaceSchema = createWorkspaceSchema.partial().extend({
  isArchived: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const boardViewportSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  zoom: z.number().finite().min(0.05).max(8),
});

export const createBoardSchema = z.object({
  title: z.string().trim().min(1, 'Board title is required').max(150),
  description: z.string().trim().max(500).optional(),
  backgroundStyle: z.enum(BOARD_BACKGROUND_STYLES).default('dots'),
});

export const updateBoardSchema = z.object({
  title: z.string().trim().min(1).max(150).optional(),
  description: z.string().trim().max(500).optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  backgroundStyle: z.enum(BOARD_BACKGROUND_STYLES).optional(),
  viewport: boardViewportSchema.optional(),
});

export const noteGeometrySchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  width: z.number().finite().min(160).max(4000),
  height: z.number().finite().min(80).max(4000),
  zIndex: z.number().int().min(0).default(1),
  rotation: z.number().finite().optional(),
});

export const noteStyleSchema = z.object({
  backgroundColor: z.string().trim().min(1).max(32).default('#ffffff'),
  borderColor: z.string().trim().max(32).optional(),
  textColor: z.string().trim().max(32).optional(),
});

export const createNoteSchema = z.object({
  id: z.string().min(1).optional(),
  panelType: z.enum(PANEL_TYPES),
  title: z.string().trim().max(200).default('Untitled Note'),
  content: z.record(z.unknown()).default({}),
  plainText: z.string().max(200000).default(''),
  geometry: noteGeometrySchema,
  style: noteStyleSchema.default({ backgroundColor: '#ffffff' }),
  isCollapsed: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  groupId: z.string().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(50)).max(30).default([]),
  attachmentIds: z.array(z.string().min(1)).max(50).default([]),
});

export const updateNoteSchema = createNoteSchema
  .omit({ id: true })
  .partial()
  .extend({
    expectedVersion: z.number().int().min(1).optional(),
  });

export const connectionLineStyleSchema = z.object({
  curveType: z.enum(CURVE_TYPES).default('curved'),
  strokeStyle: z.enum(STROKE_STYLES).default('solid'),
  color: z.string().trim().min(1).max(32).default('#64748b'),
  strokeWidth: z.number().min(1).max(8).default(2),
});

export const createConnectionSchema = z
  .object({
    id: z.string().min(1).optional(),
    sourceNoteId: z.string().min(1),
    targetNoteId: z.string().min(1),
    relationshipType: z.enum(RELATIONSHIP_TYPES).default('related_to'),
    label: z.string().trim().max(80).default(''),
    direction: z.enum(CONNECTION_DIRECTIONS).default('directed'),
    lineStyle: connectionLineStyleSchema.default({
      curveType: 'curved',
      strokeStyle: 'solid',
      color: '#64748b',
      strokeWidth: 2,
    }),
  })
  .refine((data) => data.sourceNoteId !== data.targetNoteId, {
    message: 'Cannot connect a panel to itself',
    path: ['targetNoteId'],
  });

export const updateConnectionSchema = z.object({
  relationshipType: z.enum(RELATIONSHIP_TYPES).optional(),
  label: z.string().trim().max(80).optional(),
  direction: z.enum(CONNECTION_DIRECTIONS).optional(),
  lineStyle: connectionLineStyleSchema.partial().optional(),
  expectedVersion: z.number().int().min(1).optional(),
});

export const batchSyncSchema = z.object({
  clientTimestamp: z.string().datetime(),
  viewport: boardViewportSchema.optional(),
  notesUpserted: z
    .array(
      z.object({
        id: z.string().min(1),
        expectedVersion: z.number().int().min(1).optional(),
        patch: createNoteSchema.omit({ id: true }).partial(),
      })
    )
    .max(200)
    .optional(),
  notesDeleted: z.array(z.string().min(1)).max(200).optional(),
  connectionsUpserted: z
    .array(
      z.object({
        id: z.string().min(1),
        expectedVersion: z.number().int().min(1).optional(),
        patch: z.object({
          sourceNoteId: z.string().min(1).optional(),
          targetNoteId: z.string().min(1).optional(),
          relationshipType: z.enum(RELATIONSHIP_TYPES).optional(),
          label: z.string().trim().max(80).optional(),
          direction: z.enum(CONNECTION_DIRECTIONS).optional(),
          lineStyle: connectionLineStyleSchema.partial().optional(),
        }),
      })
    )
    .max(200)
    .optional(),
  connectionsDeleted: z.array(z.string().min(1)).max(200).optional(),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  workspaceId: z.string().min(1).optional(),
  panelType: z.enum(PANEL_TYPES).optional(),
  tag: z.string().trim().max(50).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
