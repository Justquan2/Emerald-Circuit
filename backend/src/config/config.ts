import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'fallback-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  eloKFactor: parseInt(process.env.ELO_K_FACTOR || '32', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
};
