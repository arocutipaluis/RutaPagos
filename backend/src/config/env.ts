import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '../../..');
export const BACKEND_DIR = path.resolve(__dirname, '../..');

const rootEnvPath = path.join(ROOT_DIR, '.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

const boolSchema = z
  .union([z.boolean(), z.string()])
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    return ['true', '1', 'yes', 'si'].includes(val.trim().toLowerCase());
  });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1).default('file:../data/rutapagos.db'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(14).default(10),
  MAX_LOGIN_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  HTTPS_ENABLED: boolSchema.default(false),
  SSL_KEY_PATH: z.string().default('./certs/localhost-key.pem'),
  SSL_CERT_PATH: z.string().default('./certs/localhost-cert.pem'),
  BACKUP_DIR: z.string().default('./backend/backups'),
  BACKUP_CRON: z.string().default('0 23 * * *'),
  BACKUP_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  BACKUP_SCHEDULER_ENABLED: boolSchema.default(true),
  BUSINESS_NAME: z.string().default('Ruta Sur Alquiler de Autos'),
  BUSINESS_CITY: z.string().default('Moquegua, Perú'),
  BUSINESS_ADDRESS: z.string().default('Av. Balta N.° 420, Mariscal Nieto - Moquegua'),
  BUSINESS_PHONE: z.string().default('+51 953 410 820'),
  BUSINESS_RUC: z.string().default('20609481235')
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Error en variables de entorno (.env):', parsed.error.flatten().fieldErrors);
  throw new Error('Configuración de entorno inválida. Revise .env tomando .env.example como base.');
}

export const env = parsed.data;

/**
 * Resuelve la ruta absoluta del archivo SQLite a partir de DATABASE_URL.
 * Prisma interpreta rutas relativas respecto a `backend/prisma/`.
 */
export function resolveDatabaseFilePath(databaseUrl = process.env.DATABASE_URL || env.DATABASE_URL): string {
  const cleanUrl = databaseUrl.split('?')[0];
  if (!cleanUrl.startsWith('file:')) {
    throw new Error('DATABASE_URL debe utilizar el esquema file: para SQLite.');
  }
  const rawPath = cleanUrl.slice('file:'.length);
  if (path.isAbsolute(rawPath)) {
    return rawPath;
  }
  return path.resolve(BACKEND_DIR, 'prisma', rawPath);
}

export function resolveFromRoot(relOrAbsPath: string): string {
  return path.isAbsolute(relOrAbsPath) ? relOrAbsPath : path.resolve(ROOT_DIR, relOrAbsPath);
}
