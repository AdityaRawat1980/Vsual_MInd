import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';

vi.mock('./config/firebase.js', () => ({
  verifyFirebaseIdToken: vi.fn(async (token: string) => {
    if (token === 'valid-test-token') {
      return {
        uid: 'firebase-user-123',
        email: 'alex@visualmind.dev',
        name: 'Alex',
      };
    }
    throw new Error('Invalid token');
  }),
}));

describe('Visual Mind API foundation', () => {
  it('GET /api/v1/health returns ok status', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('visual-mind-api');
  });

  it('GET /api/v1/auth/me rejects missing bearer token with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/v1/auth/me returns verified user for valid bearer token', async () => {
    const app = createApp();
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer valid-test-token');
    expect(res.status).toBe(200);
    expect(res.body.user.firebaseUid).toBe('firebase-user-123');
    expect(res.body.user.email).toBe('alex@visualmind.dev');
  });

  it('returns 404 JSON error on unknown route', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
