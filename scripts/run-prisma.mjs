import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const dataDir = path.join(backendDir, 'data');

fs.mkdirSync(dataDir, { recursive: true });

// Cargar variables desde .env en la raiz si existe (sin sobrescribir env explicito)
const envPath = path.join(rootDir, '.env');
const env = { ...process.env };
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in env)) {
      env[key] = val;
    }
  }
}

if (!env.DATABASE_URL) {
  env.DATABASE_URL = 'file:../data/rutapagos.db';
}

const prismaEntry = path.join(rootDir, 'node_modules', 'prisma', 'build', 'index.js');
const schemaPath = path.join(backendDir, 'prisma', 'schema.prisma');
const args = process.argv.slice(2);

const result = spawnSync(process.execPath, [prismaEntry, ...args, '--schema', schemaPath], {
  cwd: backendDir,
  env,
  stdio: 'inherit',
  shell: false
});

process.exit(result.status ?? 1);
