import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { resolveDatabaseFilePath } from './env.js';

let prismaInstance: PrismaClient | null = null;

function ensureDbDirectory(): void {
  const dbPath = resolveDatabaseFilePath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

function createPrismaClient(): PrismaClient {
  ensureDbDirectory();
  return new PrismaClient({
    datasources: {
      db: {
        url: process.env.DATABASE_URL
      }
    }
  });
}

export function getPrisma(): PrismaClient {
  if (!prismaInstance) {
    prismaInstance = createPrismaClient();
  }
  return prismaInstance;
}

export async function initDatabasePragmas(): Promise<void> {
  const client = getPrisma();
  await client.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  await client.$queryRawUnsafe('PRAGMA foreign_keys = ON;');
  await client.$queryRawUnsafe('PRAGMA busy_timeout = 5000;');
}

export async function disconnectPrisma(): Promise<void> {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}

export async function reconnectPrisma(): Promise<PrismaClient> {
  await disconnectPrisma();
  const client = getPrisma();
  await client.$connect();
  await initDatabasePragmas();
  return client;
}
