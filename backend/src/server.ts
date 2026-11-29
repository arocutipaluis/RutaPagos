import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createApp } from './app.js';
import { disconnectPrisma, initDatabasePragmas } from './config/database.js';
import { env, resolveFromRoot } from './config/env.js';
import { backupService } from './services/backup.service.js';

async function startServer() {
  await initDatabasePragmas();
  const app = createApp();

  let server: http.Server | https.Server;
  let protocol: 'http' | 'https' = 'http';

  if (env.HTTPS_ENABLED) {
    const keyPath = resolveFromRoot(env.SSL_KEY_PATH);
    const certPath = resolveFromRoot(env.SSL_CERT_PATH);

    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
      throw new Error(
        `HTTPS_ENABLED=true pero no se encontraron los certificados TLS (${keyPath}, ${certPath}). Ejecuta "npm run cert:gen" para generar certificados locales.`
      );
    }

    // RNF-02: TLS 1.2 o superior obligatorio
    server = https.createServer(
      {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
        minVersion: 'TLSv1.2'
      },
      app
    );
    protocol = 'https';
  } else {
    server = http.createServer(app);
  }

  server.listen(env.PORT, () => {
    console.log(`RutaPagos API escuchando en ${protocol}://localhost:${env.PORT}`);
    console.log(`  Negocio: ${env.BUSINESS_NAME} (${env.BUSINESS_CITY})`);
    console.log(`  TLS 1.2+: ${env.HTTPS_ENABLED ? 'ACTIVO' : 'Desactivado (activar HTTPS_ENABLED=true)'}`);
  });

  backupService.iniciarProgramadorDiario();

  const shutdown = async () => {
    console.log('Cerrando servidor RutaPagos...');
    backupService.detenerProgramador();
    server.close(async () => {
      await disconnectPrisma();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Error fatal al iniciar el servidor RutaPagos:', err);
  process.exit(1);
});
