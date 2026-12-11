import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

try {
  await connectDB(env.mongoUri);
  createApp(env).listen(env.port, () => console.log(`API on http://localhost:${env.port}`));
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exit(1);
}
