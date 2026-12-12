import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { connectTestDB, clearTestDB, closeTestDB } from './db.js';

const app = createApp();

let devToken;
let approverToken;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(async () => {
  await clearTestDB();

  const devRes = await request(app).post('/api/auth/register').send({
    name: 'Dev User',
    email: 'dev@blastradius.test',
    password: 'password123',
  });
  devToken = devRes.body.token;

  const passwordHash = await bcrypt.hash('password123', 10);
  await User.create({
    name: 'Approver User',
    email: 'approver@blastradius.test',
    passwordHash,
    role: 'approver',
  });

  const approverLogin = await request(app).post('/api/auth/login').send({
    email: 'approver@blastradius.test',
    password: 'password123',
  });
  approverToken = approverLogin.body.token;
});

afterAll(async () => {
  await closeTestDB();
});

describe('Deployments & Approval Gates API', () => {
  test('reviewMode peer_first: starts in peer_review, blocks requester and approver, allows another developer to forward it', async () => {
    // Create a critical-tier service so the deployment is not auto-approved
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'Payments', owner: 'Billing', tier: 'critical' });

    // Create a second developer (peer) to forward the review
    const dev2Res = await request(app).post('/api/auth/register').send({
      name: 'Dev Two',
      email: 'dev2@blastradius.test',
      password: 'password123',
    });
    expect(dev2Res.status).toBe(201);
    const dev2Token = dev2Res.body.token;

    // Create deployment with reviewMode 'peer_first'
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        serviceId: svc.body.service._id,
        version: 'v1.0.0',
        summary: 'Peer-first deployment',
        reviewMode: 'peer_first',
      });

    expect(created.status).toBe(201);
    expect(created.body.deployment.status).toBe('peer_review');
    expect(created.body.deployment.peerReviewedBy).toBeNull();

    const depId = created.body.deployment._id;

    // Requester (the deploying developer) cannot peer-review their own deployment
    const selfReview = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'pending' });
    expect(selfReview.status).toBe(403);
    expect(selfReview.body.error.message).toBe(
      'Requesters cannot peer-review their own deployment'
    );

    // Approver cannot peer-review (only peer developers can)
    const approverReview = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ status: 'pending' });
    expect(approverReview.status).toBe(403);
    expect(approverReview.body.error.message).toBe(
      'Only peer developers can review this deployment'
    );

    // Second developer forwards the review (peer_review -> pending)
    const forward = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${dev2Token}`)
      .send({ status: 'pending' });
    expect(forward.status).toBe(200);
    expect(forward.body.deployment.status).toBe('pending');
    expect(forward.body.deployment.peerReviewedBy).toBeDefined();
    expect(forward.body.deployment.peerReviewedBy.name).toBe('Dev Two');
    expect(forward.body.deployment.peerReviewedBy.email).toBeUndefined();

    // Approver can then approve the deployment
    const approved = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);
    expect(approved.body.deployment.status).toBe('approved');
    expect(approved.body.deployment.approvedBy.name).toBe('Approver User');
    expect(approved.body.deployment.approvedBy.email).toBeUndefined();
  });

  test('blocks approver from approving their own deployment request', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ name: 'Billing', owner: 'Payments', tier: 'critical' });

    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${approverToken}`)
      .send({
        serviceId: svc.body.service._id,
        version: 'v3.1.0',
      });

    expect(created.status).toBe(201);
    expect(created.body.deployment.status).toBe('pending');

    const selfApprove = await request(app)
      .patch(`/api/deployments/${created.body.deployment._id}/status`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ status: 'approved' });

    expect(selfApprove.status).toBe(403);
  });

  test('auto-approves low-risk service deployments', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'Docs', owner: 'DX', tier: 'low' });

    const dep = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        serviceId: svc.body.service._id,
        version: 'v1.0.1',
        summary: 'Fix typo in docs',
      });

    expect(dep.status).toBe(201);
    expect(dep.body.deployment.status).toBe('approved');
    expect(dep.body.deployment.impact.level).toBe('low');
    expect(dep.body.deployment.impact.score).toBe(1);
  });

  test('enforces approval role, self-approval guard, and full state machine', async () => {
    const svc = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'Auth', owner: 'Platform', tier: 'critical' });

    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${devToken}`)
      .send({
        serviceId: svc.body.service._id,
        version: 'v2.0.0',
        summary: 'Rotate signing keys',
      });

    expect(created.status).toBe(201);
    expect(created.body.deployment.status).toBe('pending');
    expect(created.body.deployment.impact.level).toBe('medium');

    const depId = created.body.deployment._id;

    // Developer cannot approve
    const devApprove = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'approved' });
    expect(devApprove.status).toBe(403);

    // Invalid jump: pending -> deployed
    const invalidJump = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ status: 'deployed' });
    expect(invalidJump.status).toBe(409);

    // Approver approves developer's deployment
    const approved = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${approverToken}`)
      .send({ status: 'approved' });
    expect(approved.status).toBe(200);
    expect(approved.body.deployment.status).toBe('approved');
    expect(approved.body.deployment.approvedBy.name).toBe('Approver User');
    expect(approved.body.deployment.approvedBy.email).toBeUndefined();

    // Deploy and roll back
    const deployed = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'deployed' });
    expect(deployed.status).toBe(200);
    expect(deployed.body.deployment.status).toBe('deployed');
    expect(deployed.body.deployment.deployedAt).toBeTruthy();

    const rolledBack = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ status: 'rolled_back' });
    expect(rolledBack.status).toBe(200);
    expect(rolledBack.body.deployment.status).toBe('rolled_back');
    expect(rolledBack.body.deployment.rolledBackAt).toBeTruthy();

    // Service with existing deployments cannot be deleted
    const deleteBlocked = await request(app)
      .delete(`/api/services/${svc.body.service._id}`)
      .set('Authorization', `Bearer ${devToken}`);
    expect(deleteBlocked.status).toBe(409);
  });
});