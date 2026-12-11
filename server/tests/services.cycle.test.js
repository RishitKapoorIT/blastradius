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

describe('Service dependency cycles', () => {
  test('PATCH self-dependency returns 409', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Alpha', owner: 'Team', tier: 'critical' });

    const res = await request(app)
      .patch(`/api/services/${svc.body.service._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dependsOn: [svc.body.service._id] });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('cycle');
  });

  test('PATCH indirect cycle (A -> B -> C, then A depending on C) returns 409', async () => {
    const a = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'A', owner: 'Team', tier: 'critical' });

    const b = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'B', owner: 'Team', tier: 'critical', dependsOn: [a.body.service._id] });

    const c = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'C', owner: 'Team', tier: 'critical', dependsOn: [b.body.service._id] });

    // Trying to make A depend on C creates A -> B -> C -> A cycle
    const res = await request(app)
      .patch(`/api/services/${a.body.service._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ dependsOn: [c.body.service._id] });

    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('cycle');
  });

  test('DELETE returns 409 when another service depends on it', async () => {
    const dep = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Depended', owner: 'Team', tier: 'critical' });

    const parent = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Parent', owner: 'Team', tier: 'critical', dependsOn: [dep.body.service._id] });

    const res = await request(app)
      .delete(`/api/services/${dep.body.service._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toContain('depend on');
  });

  test('DELETE succeeds (200) once the dependent is removed', async () => {
    const dep = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Depended', owner: 'Team', tier: 'critical' });

    const parent = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Parent', owner: 'Team', tier: 'critical', dependsOn: [dep.body.service._id] });

    // Remove the dependent first
    await request(app)
      .delete(`/api/services/${parent.body.service._id}`)
      .set('Authorization', `Bearer ${token}`);

    // Now the dependency service can be deleted
    const res = await request(app)
      .delete(`/api/services/${dep.body.service._id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Service deleted');
  });
});
