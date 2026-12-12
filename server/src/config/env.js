import 'dotenv/config';

// Fail at startup, not on the first request, if a required setting is missing
for (const key of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[key]) throw new Error(`Missing environment variable: ${key}`);
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI.trim(),
  jwtSecret: process.env.JWT_SECRET.trim(),
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').trim(),
};
