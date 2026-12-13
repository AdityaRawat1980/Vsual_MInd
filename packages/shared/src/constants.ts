export const PANEL_TYPES = [
  'text',
  'rich_text',
  'image',
  'code',
  'checklist',
  'pdf',
  'link',
  'video',
  'table',
  'drawing',
] as const;

export type PanelType = (typeof PANEL_TYPES)[number];

export const RELATIONSHIP_TYPES = [
  'related_to',
  'depends_on',
  'parent_of',
  'child_of',
  'reference',
  'further_explanation',
  'implementation_of',
  'custom',
] as const;

export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

export const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
  related_to: 'Related to',
  depends_on: 'Depends on',
  parent_of: 'Parent of',
  child_of: 'Child of',
  reference: 'Reference',
  further_explanation: 'Further explanation',
  implementation_of: 'Implementation of',
  custom: 'Custom',
};

export const CONNECTION_DIRECTIONS = ['directed', 'bidirectional', 'undirected'] as const;
export type ConnectionDirection = (typeof CONNECTION_DIRECTIONS)[number];

export const CURVE_TYPES = ['curved', 'straight', 'orthogonal'] as const;
export type CurveType = (typeof CURVE_TYPES)[number];

export const STROKE_STYLES = ['solid', 'dashed', 'dotted'] as const;
export type StrokeStyle = (typeof STROKE_STYLES)[number];

export const BOARD_BACKGROUND_STYLES = ['dots', 'grid', 'plain'] as const;
export type BoardBackgroundStyle = (typeof BOARD_BACKGROUND_STYLES)[number];

export const THEME_MODES = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const PANEL_COLOR_PALETTE = [
  { name: 'Default', value: '#ffffff', darkValue: '#18181b' },
  { name: 'Slate', value: '#f8fafc', darkValue: '#1e293b' },
  { name: 'Amber', value: '#fffbeb', darkValue: '#2d2310' },
  { name: 'Emerald', value: '#ecfdf5', darkValue: '#0f2922' },
  { name: 'Sky', value: '#f0f9ff', darkValue: '#0f2438' },
  { name: 'Violet', value: '#f5f3ff', darkValue: '#22183b' },
  { name: 'Rose', value: '#fff1f2', darkValue: '#33151e' },
] as const;

export const ALLOWED_UPLOAD_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'video/mp4',
  'video/webm',
] as const;

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

export const DEFAULT_PANEL_DIMENSIONS: Record<PanelType, { width: number; height: number }> = {
  text: { width: 300, height: 200 },
  rich_text: { width: 380, height: 320 },
  image: { width: 340, height: 280 },
  code: { width: 420, height: 300 },
  checklist: { width: 320, height: 260 },
  pdf: { width: 380, height: 420 },
  link: { width: 320, height: 180 },
  video: { width: 400, height: 280 },
  table: { width: 460, height: 300 },
  drawing: { width: 420, height: 340 },
};
