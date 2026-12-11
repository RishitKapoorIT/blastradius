import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectTestDB, clearTestDB, closeTestDB } from './db.js';

const app = createApp();

let token;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
  const res = await request(app).post('/api/auth/register').send({
    name: 'Test Dev',
    email: 'dev@blastradius.test',
    password: 'password123',
  });
  token = res.body.token;
});

afterAll(async () => {
  await closeTestDB();
});

describe('Services & Impact API', () => {
  test('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBeDefined();
  });

  test('creates, lists, filters, and updates services', async () => {
    const authRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Auth',
        description: 'Core authentication service',
        owner: 'Platform Team',
        tier: 'critical',
      });

    expect(authRes.status).toBe(201);
    expect(authRes.body.service.name).toBe('Auth');

    const dupRes = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Auth',
        owner: 'Platform Team',
        tier: 'critical',
      });
    expect(dupRes.status).toBe(409);

    const listRes = await request(app)
      .get('/api/services?tier=critical&search=auth')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.services).toHaveLength(1);

    const patchRes = await request(app)
      .patch(`/api/services/${authRes.body.service._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'Updated auth description' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.service.description).toBe('Updated auth description');
  });

  test('computes reverse-BFS direct/indirect impact and risk score 17 (high) for Auth', async () => {
    const auth = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Auth', owner: 'Core', tier: 'critical' });

    const payments = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Payments',
        owner: 'Billing',
        tier: 'critical',
        dependsOn: [auth.body.service._id],
      });

    await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Profile',
        owner: 'Identity',
        tier: 'standard',
        dependsOn: [auth.body.service._id],
      });

    await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Checkout',
        owner: 'Commerce',
        tier: 'critical',
        dependsOn: [payments.body.service._id],
      });

    const impactRes = await request(app)
      .get(`/api/services/${auth.body.service._id}/impact`)
      .set('Authorization', `Bearer ${token}`);

    expect(impactRes.status).toBe(200);
    expect(impactRes.body.impact.score).toBe(17);
    expect(impactRes.body.impact.level).toBe('high');
    expect(impactRes.body.impact.direct.map((s) => s.name).sort()).toEqual([
      'Payments',
      'Profile',
    ]);
    expect(impactRes.body.impact.indirect.map((s) => s.name)).toEqual(['Checkout']);
  });
});
