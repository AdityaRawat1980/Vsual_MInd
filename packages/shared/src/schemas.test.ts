import { describe, expect, it } from 'vitest';
import {
  createConnectionSchema,
  createNoteSchema,
  createWorkspaceSchema,
  safeHttpUrlSchema,
} from './schemas.js';

describe('@visual-mind/shared schemas', () => {
  it('validates workspace creation with default color', () => {
    const parsed = createWorkspaceSchema.parse({ name: 'Research' });
    expect(parsed.name).toBe('Research');
    expect(parsed.color).toBe('#6366f1');
  });

  it('rejects self-referencing connections', () => {
    const result = createConnectionSchema.safeParse({
      sourceNoteId: 'note-1',
      targetNoteId: 'note-1',
    });
    expect(result.success).toBe(false);
  });

  it('validates note panel creation geometry and defaults', () => {
    const parsed = createNoteSchema.parse({
      panelType: 'rich_text',
      geometry: { x: 100, y: 200, width: 360, height: 280 },
    });
    expect(parsed.title).toBe('Untitled Note');
    expect(parsed.style.backgroundColor).toBe('#ffffff');
  });

  it('rejects javascript: URLs in safeHttpUrlSchema', () => {
    expect(safeHttpUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(safeHttpUrlSchema.safeParse('https://visualmind.app/docs').success).toBe(true);
  });
});
