import 'dotenv/config';
export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  clientOrigin: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(','),
  mongoUri: process.env.MONGODB_URI || '',
  cloudinary: !!process.env.CLOUDINARY_URL,
  publicUrl: process.env.PUBLIC_URL ?? `http://localhost:${process.env.PORT ?? 4000}`,
  production: process.env.NODE_ENV === 'production',
};
if (config.production && config.jwtSecret === 'dev-only-secret-change-me') throw new Error('Set JWT_SECRET in production');
