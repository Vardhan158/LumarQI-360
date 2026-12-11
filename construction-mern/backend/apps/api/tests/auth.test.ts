import { beforeAll, describe, it, expect } from 'vitest';
import request from 'supertest';

let app: typeof import('../src/app.js').app;

beforeAll(async () => {
  Object.assign(process.env, {
    MONGO_URI: 'mongodb://localhost/test',
    WEB_ORIGIN: 'http://localhost:5173',
    JWT_SECRET: 'test-secret-key-1234567890',
  });
  app = (await import('../src/app.js')).app;
});

describe('Auth routes API unit tests', () => {
  it('rejects register request with invalid payload', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'invalid-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  it('rejects login request with missing fields', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'test@example.com',
    });
    expect(res.status).toBe(400);
  });

  it('rejects /me request without bearer token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
});
