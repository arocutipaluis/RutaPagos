import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import selfsigned from 'selfsigned';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const certsDir = path.join(rootDir, 'certs');

fs.mkdirSync(certsDir, { recursive: true });

const attrs = [
  { name: 'commonName', value: 'localhost' },
  { name: 'organizationName', value: 'Ruta Sur Alquiler de Autos - Moquegua' },
  { name: 'countryName', value: 'PE' }
];

const pems = await selfsigned.generate(attrs, {
  keySize: 2048,
  days: 365,
  algorithm: 'sha256',
  extensions: [
    {
      name: 'subjectAltName',
      altNames: [
        { type: 2, value: 'localhost' },
        { type: 7, ip: '127.0.0.1' }
      ]
    }
  ]
});

const keyPath = path.join(certsDir, 'localhost-key.pem');
const certPath = path.join(certsDir, 'localhost-cert.pem');

fs.writeFileSync(keyPath, pems.private, 'utf8');
fs.writeFileSync(certPath, pems.cert, 'utf8');

console.log('Certificados TLS locales generados correctamente (RNF-02):');
console.log(`  Clave privada: ${keyPath}`);
console.log(`  Certificado:   ${certPath}`);
console.log('Para habilitar HTTPS local, configure HTTPS_ENABLED=true en .env.');
