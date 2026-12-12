import { connectDB } from '../server/src/config/db.js';
import { createApp } from '../server/src/app.js';

const app = createApp({
  clientOrigin: process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.trim() : true,
});

let connectionPromise = null;

async function ensureDB() {
  if (!connectionPromise) {
    connectionPromise = connectDB(process.env.MONGODB_URI).catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }
  await connectionPromise;
}

export default async function handler(req, res) {
  await ensureDB();
  return app(req, res);
}
