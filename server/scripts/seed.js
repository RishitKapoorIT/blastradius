import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Service } from '../src/models/Service.js';
import { Deployment } from '../src/models/Deployment.js';
import { calculateImpact } from '../src/services/impact.js';

function toImpactSnapshot(impact) {
  return {
    direct: impact.direct.map((s) => ({ _id: s._id, name: s.name, tier: s.tier })),
    indirect: impact.indirect.map((s) => ({ _id: s._id, name: s.name, tier: s.tier })),
    score: impact.score,
    level: impact.level,
  };
}

async function seed() {
  await connectDB(env.mongoUri);

  await Promise.all([
    Deployment.deleteMany({}),
    Service.deleteMany({}),
    User.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('password123', 10);

  const [dev, approver] = await User.create([
    {
      name: 'Rishit Kapoor',
      email: 'dev@blastradius.dev',
      passwordHash,
      role: 'developer',
    },
    {
      name: 'Alex Morgan',
      email: 'approver@blastradius.dev',
      passwordHash,
      role: 'approver',
    },
  ]);

  const auth = await Service.create({
    name: 'Auth',
    description: 'Core JWT authentication and session validation service',
    owner: 'Platform Team',
    tier: 'critical',
    dependsOn: [],
  });

  const payments = await Service.create({
    name: 'Payments',
    description: 'Card processing and billing ledger',
    owner: 'Billing Team',
    tier: 'critical',
    dependsOn: [auth._id],
  });

  const profile = await Service.create({
    name: 'Profile',
    description: 'User profile and preferences API',
    owner: 'Identity Team',
    tier: 'standard',
    dependsOn: [auth._id],
  });

  const checkout = await Service.create({
    name: 'Checkout',
    description: 'Order checkout orchestrator',
    owner: 'Commerce Team',
    tier: 'critical',
    dependsOn: [payments._id],
  });

  const notifications = await Service.create({
    name: 'Notifications',
    description: 'Email and webhook delivery worker',
    owner: 'Messaging Team',
    tier: 'standard',
    dependsOn: [auth._id],
  });

  const docs = await Service.create({
    name: 'Docs',
    description: 'Public developer documentation portal',
    owner: 'DX Team',
    tier: 'low',
    dependsOn: [],
  });

  const allServices = await Service.find().select('_id name tier owner dependsOn').lean();

  const authImpact = calculateImpact(auth._id, allServices);
  const docsImpact = calculateImpact(docs._id, allServices);
  const notifImpact = calculateImpact(notifications._id, allServices);

  const now = Date.now();

  await Deployment.create([
    {
      service: auth._id,
      version: 'v2.4.0',
      summary: 'Rotate JWT signing key and shorten access token TTL',
      requestedBy: dev._id,
      status: 'pending',
      impact: toImpactSnapshot(authImpact),
    },
    {
      service: docs._id,
      version: 'v1.0.2',
      summary: 'Fix API quickstart typo',
      requestedBy: dev._id,
      approvedAt: new Date(now - 3600 * 1000),
      status: 'approved',
      impact: toImpactSnapshot(docsImpact),
    },
    {
      service: notifications._id,
      version: 'v1.3.0',
      summary: 'Add retry backoff for webhook delivery',
      requestedBy: dev._id,
      approvedBy: approver._id,
      approvedAt: new Date(now - 7200 * 1000),
      deployedAt: new Date(now - 5400 * 1000),
      status: 'deployed',
      impact: toImpactSnapshot(notifImpact),
    },
  ]);

  console.log('Seeded BlastRadius database:');
  console.log('  Developer: dev@blastradius.dev / password123');
  console.log('  Approver:  approver@blastradius.dev / password123');
  console.log(`  Services:  6 (${[auth.name, payments.name, profile.name, checkout.name, notifications.name, docs.name].join(', ')})`);
  console.log('  Deployments: 3 (pending, approved, deployed)');

  await mongoose.connection.close();
}

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});
