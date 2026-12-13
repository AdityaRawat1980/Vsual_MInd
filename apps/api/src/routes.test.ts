import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { sanitizeFileName, validateUploadFile } from './services/storageService.js';

vi.mock('./config/firebase.js', () => ({
  verifyFirebaseIdToken: vi.fn(async (token: string) => {
    if (token === 'valid-test-token') {
      return {
        uid: '507f1f77bcf86cd799439011',
        email: 'alex@visualmind.dev',
        name: 'Alex',
      };
    }
    throw new Error('Invalid token');
  }),
}));

describe('API route guards, validation, and upload security', () => {
  it('blocks unauthenticated access to protected resource endpoints', async () => {
    const app = createApp();
    const endpoints = [
      ['get', '/api/v1/workspaces'],
      ['post', '/api/v1/workspaces'],
      ['get', '/api/v1/boards/507f1f77bcf86cd799439011'],
      ['post', '/api/v1/boards/507f1f77bcf86cd799439011/notes'],
      ['get', '/api/v1/search?q=test'],
      ['post', '/api/v1/attachments/upload'],
    ] as const;

    for (const [method, path] of endpoints) {
      const res = await request(app)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects malformed ObjectId path parameters with 400 VALIDATION_ERROR', async () => {
    const app = createApp();
    const res = await request(app)
      .get('/api/v1/boards/not-an-object-id')
      .set('Authorization', 'Bearer valid-test-token');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects self-referencing connection payloads via Zod validation', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/v1/boards/507f1f77bcf86cd799439011/connections')
      .set('Authorization', 'Bearer valid-test-token')
      .send({
        sourceNoteId: '507f1f77bcf86cd799439012',
        targetNoteId: '507f1f77bcf86cd799439012',
      });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('sanitizes filenames and blocks disallowed MIME uploads', () => {
    expect(sanitizeFileName('../../evil<script>.png')).toBe('evil_script_.png');

    expect(() =>
      validateUploadFile({
        originalname: 'payload.exe',
        mimetype: 'application/x-msdownload',
        size: 1024,
        buffer: Buffer.from('test'),
      } as Express.Multer.File)
    ).toThrow(/Unsupported file type/);

    const validFile = validateUploadFile({
      originalname: 'diagram.png',
      mimetype: 'image/png',
      size: 2048,
      buffer: Buffer.from('png'),
    } as Express.Multer.File);
    expect(validFile.originalname).toBe('diagram.png');
  });
});
