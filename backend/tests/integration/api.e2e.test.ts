import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rutapagos-test-'));
const testDbPath = path.join(tempDir, 'test_rutapagos.db');
const testBackupDir = path.join(tempDir, 'backups');
fs.mkdirSync(testBackupDir, { recursive: true });

// Configurar entorno aislado ANTES de importar app/prisma
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${testDbPath.replace(/\\/g, '/')}`;
process.env.JWT_SECRET = 'test-secret-rutapagos-integracion-2026-seguro';
process.env.BCRYPT_ROUNDS = '4';
process.env.MAX_LOGIN_ATTEMPTS = '5';
process.env.LOCKOUT_MINUTES = '15';
process.env.BACKUP_DIR = testBackupDir;
process.env.BACKUP_SCHEDULER_ENABLED = 'false';

// Aplicar esquema Prisma sobre la BD temporal de pruebas
const rootDir = path.resolve(process.cwd(), '..');
const prismaEntry = path.join(rootDir, 'node_modules', 'prisma', 'build', 'index.js');
const schemaPath = path.join(rootDir, 'backend', 'prisma', 'schema.prisma');
const pushRes = spawnSync(
  process.execPath,
  [prismaEntry, 'db', 'push', '--skip-generate', '--schema', schemaPath],
  {
    env: process.env,
    stdio: 'pipe'
  }
);
if (pushRes.status !== 0) {
  throw new Error(`No se pudo crear BD de prueba: ${pushRes.stderr?.toString()}`);
}

const { createApp } = await import('../../src/app.js');
const { disconnectPrisma, getPrisma, initDatabasePragmas } = await import('../../src/config/database.js');

const app = createApp();
let adminToken = '';
let operatorToken = '';
let metodoEfectivoId = 0;
let metodoYapeId = 0;
let vehiculoDisponibleId = 0;
let clienteCreadoId = 0;
let contratoCreadoId = 0;
let pagoYapeId = 0;
let garantiaId = 0;

describe('RutaPagos API — Suite de Integración y Auditoría (RF-01 a RF-17, RNF-01 a RNF-10)', () => {
  beforeAll(async () => {
    await initDatabasePragmas();
    const prisma = getPrisma();

    const adminHash = await bcrypt.hash('AdminPass2026!', 4);
    const opHash = await bcrypt.hash('OpPass2026!', 4);

    await prisma.usuario.createMany({
      data: [
        { username: 'admin_test', nombreCompleto: 'Admin Prueba', passwordHash: adminHash, rol: 'ADMINISTRADOR', activo: true },
        { username: 'op_test', nombreCompleto: 'Operador Prueba', passwordHash: opHash, rol: 'OPERADOR', activo: true },
        { username: 'lock_target', nombreCompleto: 'Usuario Bloqueo', passwordHash: opHash, rol: 'OPERADOR', activo: true }
      ]
    });

    const mEf = await prisma.metodoPago.create({
      data: { codigo: 'efectivo', nombre: 'Efectivo', requiereNroOperacion: false, orden: 1 }
    });
    const mYa = await prisma.metodoPago.create({
      data: { codigo: 'billetera_digital', nombre: 'Yape / Plin', requiereNroOperacion: true, orden: 2 }
    });
    metodoEfectivoId = mEf.id;
    metodoYapeId = mYa.id;

    const veh = await prisma.vehiculo.create({
      data: {
        placa: 'T1A-100',
        marca: 'Toyota',
        modelo: 'Yaris',
        anio: 2024,
        tarifaDiaria: 120,
        estado: 'DISPONIBLE'
      }
    });
    vehiculoDisponibleId = veh.id;

    // Obtener tokens
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin_test', password: 'AdminPass2026!' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    const opLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'op_test', password: 'OpPass2026!' });
    expect(opLogin.status).toBe(200);
    operatorToken = opLogin.body.token;
  });

  afterAll(async () => {
    await disconnectPrisma();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('RNF-08: endpoint /api/health responde OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('RF-11 / RNF-01: rechaza contraseña errónea y bloquea cuenta tras 5 intentos fallidos', async () => {
    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'lock_target', password: 'clave_incorrecta' });
      expect(res.status).toBe(401);
      expect(res.body.error.message).toBe('Usuario o contraseña incorrectos');
    }

    // 5to intento fallido -> bloquea (423 Locked)
    const fifth = await request(app)
      .post('/api/auth/login')
      .send({ username: 'lock_target', password: 'clave_incorrecta' });
    expect(fifth.status).toBe(423);
    expect(fifth.body.error.code).toBe('ACCOUNT_LOCKED');

    // Incluso con la contraseña correcta sigue bloqueada
    const afterLock = await request(app)
      .post('/api/auth/login')
      .send({ username: 'lock_target', password: 'OpPass2026!' });
    expect(afterLock.status).toBe(423);
  });

  it('RF-12: Administrador crea Operador, entra activo y pierde acceso inmediato al desactivarlo', async () => {
    const createRes = await request(app)
      .post('/api/usuarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'temp_op',
        nombreCompleto: 'Operador Temporal',
        password: 'TempPassword123',
        rol: 'OPERADOR'
      });
    expect(createRes.status).toBe(201);
    const tempId = createRes.body.data.id;

    const loginOk = await request(app)
      .post('/api/auth/login')
      .send({ username: 'temp_op', password: 'TempPassword123' });
    expect(loginOk.status).toBe(200);
    const tempToken = loginOk.body.token;

    // Desactivar desde Admin
    const deactivate = await request(app)
      .patch(`/api/usuarios/${tempId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ activo: false });
    expect(deactivate.status).toBe(200);

    // Token previamente emitido pierde acceso de inmediato
    const blockedReq = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(blockedReq.status).toBe(403);

    // Nuevo intento de login también rechazado
    const loginBlocked = await request(app)
      .post('/api/auth/login')
      .send({ username: 'temp_op', password: 'TempPassword123' });
    expect(loginBlocked.status).toBe(403);
  });

  it('RF-05 / RNF-09: exige consentimiento Ley 29733 y alerta DNI duplicado sin crear duplicado', async () => {
    // Sin consentimiento -> 400
    const noConsent = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        tipoDocumento: 'DNI',
        nroDocumento: '40112233',
        nombresCompletos: 'Pedro Quispe',
        telefono: '953000111',
        licenciaConducir: 'Q40112233',
        consentimientoDatos: false
      });
    expect(noConsent.status).toBe(400);
    expect(noConsent.body.error.code).toBe('CONSENT_REQUIRED');

    // Con consentimiento -> 201
    const ok = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        tipoDocumento: 'DNI',
        nroDocumento: '40112233',
        nombresCompletos: 'Pedro Quispe',
        telefono: '953000111',
        licenciaConducir: 'Q40112233',
        consentimientoDatos: true
      });
    expect(ok.status).toBe(201);
    clienteCreadoId = ok.body.data.id;

    // Intento duplicado sin confirmación -> 409 DUPLICATE_DOCUMENT
    const dup = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        tipoDocumento: 'DNI',
        nroDocumento: '40112233',
        nombresCompletos: 'Pedro Quispe Duplicado',
        telefono: '953000111',
        licenciaConducir: 'Q40112233',
        consentimientoDatos: true
      });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('DUPLICATE_DOCUMENT');
  });

  it('RF-06 / RF-07: crea contrato de 3 días × S/ 120 = S/ 360 Vigente y bloquea fechas inválidas', async () => {
    // Corner case: fechaFin < fechaInicio
    const badDates = await request(app)
      .post('/api/contratos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        clienteId: clienteCreadoId,
        vehiculoId: vehiculoDisponibleId,
        fechaInicio: '2026-11-28T09:00:00-05:00',
        fechaFin: '2026-11-25T09:00:00-05:00'
      });
    expect(badDates.status).toBe(400);

    // Caso válido UAT RF-07
    const ok = await request(app)
      .post('/api/contratos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        clienteId: clienteCreadoId,
        vehiculoId: vehiculoDisponibleId,
        fechaInicio: '2026-11-26T09:00:00-05:00',
        fechaFin: '2026-11-29T09:00:00-05:00'
      });
    expect(ok.status).toBe(201);
    expect(ok.body.data.dias).toBe(3);
    expect(ok.body.data.montoAlquiler).toBe(360);
    expect(ok.body.data.estado).toBe('VIGENTE');
    expect(ok.body.data.resumenFinanciero.saldoPendiente).toBe(360);
    contratoCreadoId = ok.body.data.id;

    // El vehículo ahora figura ALQUILADO
    const vehRes = await request(app)
      .get(`/api/vehiculos/${vehiculoDisponibleId}`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(vehRes.body.data.estado).toBe('ALQUILADO');
  });

  it('RF-01 / RF-02 / RF-14 / Corner cases: rechaza montos negativos, registra pago Yape, recalcula saldo y alerta N.° operación repetido', async () => {
    // Corner case: monto negativo
    const neg = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoEfectivoId,
        tipo: 'adelanto',
        monto: -50
      });
    expect(neg.status).toBe(400);

    // Corner case: Yape sin N.° de operación
    const noOp = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoYapeId,
        tipo: 'adelanto',
        monto: 100
      });
    expect(noOp.status).toBe(400);
    expect(noOp.body.error.code).toBe('OPERATION_NUMBER_REQUIRED');

    // Pago válido Yape S/ 100 (UAT RF-01 + RF-02 + RNF-05 < 3s)
    const t0 = Date.now();
    const ok = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoYapeId,
        tipo: 'adelanto',
        monto: 100,
        nroOperacion: 'YP-UNICO-900'
      });
    const elapsed = Date.now() - t0;
    expect(ok.status).toBe(201);
    expect(elapsed).toBeLessThan(3000);
    expect(ok.body.data.resumenFinanciero.saldoPendiente).toBe(260);
    pagoYapeId = ok.body.data.pago.id;

    // RF-14: N.° operación repetido bloqueado por defecto (409)
    const dupOp = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoYapeId,
        tipo: 'saldo',
        monto: 50,
        nroOperacion: 'YP-UNICO-900'
      });
    expect(dupOp.status).toBe(409);
    expect(dupOp.body.error.code).toBe('DUPLICATE_OPERATION_NUMBER');
  });

  it('RF-03: genera constancia de pago en PDF válida', async () => {
    const res = await request(app)
      .get(`/api/pagos/${pagoYapeId}/constancia`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(res.body).subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('RF-08: registra garantía retenida sin descontar saldo y luego la marca devuelta; agrega penalidad al saldo', async () => {
    const garPago = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoEfectivoId,
        tipo: 'garantia',
        monto: 200
      });
    expect(garPago.status).toBe(201);
    // Saldo de alquiler sigue en 260 (garantía en custodia separada)
    expect(garPago.body.data.resumenFinanciero.saldoPendiente).toBe(260);
    expect(garPago.body.data.resumenFinanciero.garantiaRetenida).toBe(200);

    const contratoRes = await request(app)
      .get(`/api/contratos/${contratoCreadoId}`)
      .set('Authorization', `Bearer ${operatorToken}`);
    garantiaId = contratoRes.body.data.garantias[0].id;
    expect(contratoRes.body.data.garantias[0].estado).toBe('RETENIDA');

    // Devolver garantía
    const devRes = await request(app)
      .patch(`/api/pagos/garantias/${garantiaId}/devolver`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ observacionDevolucion: 'Entregado sin rayaduras' });
    expect(devRes.status).toBe(200);
    expect(devRes.body.data.estado).toBe('DEVUELTA');
    expect(devRes.body.data.fechaDevolucion).toBeTruthy();

    // Agregar penalidad de S/ 40 -> saldo sube de S/ 260 a S/ 300
    const penRes = await request(app)
      .post(`/api/pagos/contratos/${contratoCreadoId}/penalidades`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ concepto: 'Retraso 2 horas', monto: 40 });
    expect(penRes.status).toBe(201);
    expect(penRes.body.data.resumenFinanciero.saldoPendiente).toBe(300);
  });

  it('RF-10 / RNF-03 / RF-13 / RBAC: Operador recibe 403 al intentar anular; Admin anula lógicamente con motivo, recalcula saldo y deja rastro en bitácora', async () => {
    // Operador bloqueado (403 Forbidden)
    const opAttempt = await request(app)
      .patch(`/api/pagos/${pagoYapeId}/anular`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ motivo: 'Intento sin permiso' });
    expect(opAttempt.status).toBe(403);

    // Admin sin motivo válido -> 400
    const noReason = await request(app)
      .patch(`/api/pagos/${pagoYapeId}/anular`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo: 'no' });
    expect(noReason.status).toBe(400);

    // Admin anula correctamente -> saldo sube de S/ 300 a S/ 400 (360 alquiler + 40 penalidad)
    const adminVoid = await request(app)
      .patch(`/api/pagos/${pagoYapeId}/anular`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo: 'Error en importe reportado por Yape' });
    expect(adminVoid.status).toBe(200);
    expect(adminVoid.body.data.pago.anulado).toBe(true);
    expect(adminVoid.body.data.resumenFinanciero.saldoPendiente).toBe(400);

    // El registro sigue existiendo físicamente en BD (RNF-03)
    const pagoDb = await getPrisma().pago.findUnique({ where: { id: pagoYapeId } });
    expect(pagoDb).not.toBeNull();
    expect(pagoDb!.anulado).toBe(true);

    // Bitácora (RF-13) accesible solo a Admin, contiene REGISTRO_PAGO y ANULACION_PAGO
    const opBit = await request(app)
      .get('/api/bitacora')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opBit.status).toBe(403);

    const adminBit = await request(app)
      .get('/api/bitacora')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminBit.status).toBe(200);
    const acciones = (adminBit.body.data as Array<{ accion: string }>).map((b) => b.accion);
    expect(acciones).toContain('REGISTRO_PAGO');
    expect(acciones).toContain('ANULACION_PAGO');
  });

  it('RF-04: cierre de caja diario consolida métodos y señala diferencia != 0', async () => {
    const res = await request(app)
      .post('/api/cierre-caja')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        efectivoContado: 180, // Esperado en efectivo es 200 (la garantía recibida hoy) -> diff -20
        observaciones: 'Faltante detectado para revisión'
      });
    expect(res.status).toBe(201);
    expect(res.body.data.alertaDiferencia).toBe(true);
    expect(res.body.data.cierre.totalDiferencia).toBe(-20);
  });

  it('RF-09 / RF-15 / RF-16 / RBAC: reportes, saldos pendientes y exportación Excel/PDF solo para Admin', async () => {
    const opRep = await request(app)
      .get('/api/reportes/ingresos')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opRep.status).toBe(403);

    const ingRes = await request(app)
      .get('/api/reportes/ingresos')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ingRes.status).toBe(200);
    // Solo debe sumar el pago vigente de S/ 200 (excluye el anulado de S/ 100)
    expect(ingRes.body.data.totalIngresos).toBe(200);

    const saldosRes = await request(app)
      .get('/api/reportes/saldos-pendientes')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(saldosRes.status).toBe(200);
    expect(saldosRes.body.data.totalPorCobrar).toBe(400);

    const binaryParser = (
      res: NodeJS.ReadableStream,
      cb: (err: Error | null, body: Buffer) => void
    ) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
      res.on('error', (err: Error) => cb(err, Buffer.alloc(0)));
    };

    const xlsxRes = await request(app)
      .get('/api/reportes/export/excel')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse(binaryParser);
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(Buffer.from(xlsxRes.body).subarray(0, 2).toString('utf8')).toBe('PK');

    const pdfRes = await request(app)
      .get('/api/reportes/export/pdf')
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse(binaryParser);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('RF-17 / RNF-04: genera respaldo, verifica integridad y restaura exactamente registros y totales', async () => {
    // Operador bloqueado
    const opBackup = await request(app)
      .post('/api/respaldos/generar')
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(opBackup.status).toBe(403);

    // 1. Generar respaldo
    const genRes = await request(app)
      .post('/api/respaldos/generar')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(genRes.status).toBe(201);
    const backupFile = genRes.body.data.respaldo.nombreArchivo as string;
    const expectedTotals = genRes.body.data.respaldo.resumenRegistros;

    // 2. Verificar integridad (prueba mensual)
    const verRes = await request(app)
      .post('/api/respaldos/verificar')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombreArchivo: backupFile });
    expect(verRes.status).toBe(200);
    expect(verRes.body.data.integridad).toBe('ok');

    // 3. Mutar la BD agregando un pago adicional después del respaldo
    const extraPay = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoEfectivoId,
        tipo: 'saldo',
        monto: 150
      });
    expect(extraPay.status).toBe(201);

    // 4. Restaurar el respaldo -> totales y registros deben volver exactamente al snapshot
    const restoreRes = await request(app)
      .post('/api/respaldos/restaurar')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombreArchivo: backupFile });
    expect(restoreRes.status).toBe(200);
    expect(restoreRes.body.data.integridad).toBe('ok');
    expect(restoreRes.body.data.metricasRestauradas.pagosVigentes).toBe(expectedTotals.pagosVigentes);
    expect(restoreRes.body.data.metricasRestauradas.totalPagosVigentes).toBe(
      expectedTotals.totalPagosVigentes
    );
  });

  // =========================================================================
  // Pruebas de regresión de auditoría (AUD-01 .. AUD-15)
  // =========================================================================

  it('AUD-01: cuenta con bloqueo temporal expirado reinicia contador y da 5 intentos nuevos', async () => {
    const expiredHash = await bcrypt.hash('ExpiredPass2026!', 4);
    await getPrisma().usuario.create({
      data: {
        username: 'expired_lock_test',
        nombreCompleto: 'Bloqueo Expirado',
        passwordHash: expiredHash,
        rol: 'OPERADOR',
        activo: true,
        intentosFallidos: 5,
        bloqueado: true,
        bloqueadoHasta: new Date(Date.now() - 60_000)
      }
    });

    const firstFail = await request(app)
      .post('/api/auth/login')
      .send({ username: 'expired_lock_test', password: 'incorrecta' });
    expect(firstFail.status).toBe(401);
    expect(firstFail.body.error.details.intentosRestantes).toBe(4);
  });

  it('AUD-02: anular pago de garantía retenida marca la garantía como ANULADA y devuelve garantiaRetenida=0', async () => {
    const garPay = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoEfectivoId,
        tipo: 'garantia',
        monto: 180
      });
    expect(garPay.status).toBe(201);
    expect(garPay.body.data.resumenFinanciero.garantiaRetenida).toBe(180);

    const voidRes = await request(app)
      .patch(`/api/pagos/${garPay.body.data.pago.id}/anular`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ motivo: 'Garantia registrada por equivocacion' });
    expect(voidRes.status).toBe(200);
    expect(voidRes.body.data.resumenFinanciero.garantiaRetenida).toBe(0);
  });

  it('AUD-03: reactivar contrato de FINALIZADO a VIGENTE devuelve el vehículo a ALQUILADO', async () => {
    const finRes = await request(app)
      .patch(`/api/contratos/${contratoCreadoId}/estado`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ estado: 'FINALIZADO' });
    expect(finRes.status).toBe(200);

    const reactRes = await request(app)
      .patch(`/api/contratos/${contratoCreadoId}/estado`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ estado: 'VIGENTE' });
    expect(reactRes.status).toBe(200);

    const vehCheck = await request(app)
      .get(`/api/vehiculos/${vehiculoDisponibleId}`)
      .set('Authorization', `Bearer ${operatorToken}`);
    expect(vehCheck.body.data.estado).toBe('ALQUILADO');
  });

  it('AUD-05: detección de N.° de operación duplicado es insensible a mayúsculas y espacios', async () => {
    const first = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoYapeId,
        tipo: 'adelanto',
        monto: 25,
        nroOperacion: 'YP-CASE-777'
      });
    expect(first.status).toBe(201);

    const dupLower = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        contratoId: contratoCreadoId,
        metodoPagoId: metodoYapeId,
        tipo: 'saldo',
        monto: 25,
        nroOperacion: '  yp-case-777  '
      });
    expect(dupLower.status).toBe(409);
    expect(dupLower.body.error.code).toBe('DUPLICATE_OPERATION_NUMBER');
  });

  it('AUD-06: fechas inválidas o rango invertido en reportes y bitácora devuelven 400 (nunca 500)', async () => {
    const badRep = await request(app)
      .get('/api/reportes/ingresos?desde=invalida&hasta=2026-11-30')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badRep.status).toBe(400);
    expect(badRep.body.error.code).toBe('INVALID_DATE');

    const invertedRange = await request(app)
      .get('/api/bitacora?desde=2026-12-10&hasta=2026-12-01')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invertedRange.status).toBe(400);
    expect(invertedRange.body.error.code).toBe('INVALID_DATE_RANGE');
  });

  it('AUD-09: editar DNI de un cliente a uno existente de otro cliente devuelve 409 DUPLICATE_DOCUMENT', async () => {
    const otherCli = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({
        tipoDocumento: 'DNI',
        nroDocumento: '40998877',
        nombresCompletos: 'Segundo Cliente',
        telefono: '953111222',
        licenciaConducir: 'Q40998877',
        consentimientoDatos: true
      });
    expect(otherCli.status).toBe(201);

    const dupUpdate = await request(app)
      .patch(`/api/clientes/${otherCli.body.data.id}`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ nroDocumento: '40112233' });
    expect(dupUpdate.status).toBe(409);
    expect(dupUpdate.body.error.code).toBe('DUPLICATE_DOCUMENT');
  });

  it('AUD-04: restaurar respaldo desde un Administrador creado posteriormente no falla por FK ni filtra rutas internas', async () => {
    const bkpRes = await request(app)
      .post('/api/respaldos/generar')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bkpRes.status).toBe(201);
    const bkpName = bkpRes.body.data.respaldo.nombreArchivo as string;

    const newAdm = await request(app)
      .post('/api/usuarios')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'admin_posterior',
        nombreCompleto: 'Admin Nuevo',
        password: 'PosteriorPassword1!',
        rol: 'ADMINISTRADOR'
      });
    expect(newAdm.status).toBe(201);

    const newAdmLogin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin_posterior', password: 'PosteriorPassword1!' });
    expect(newAdmLogin.status).toBe(200);

    const restoreOk = await request(app)
      .post('/api/respaldos/restaurar')
      .set('Authorization', `Bearer ${newAdmLogin.body.token}`)
      .send({ nombreArchivo: bkpName });
    expect(restoreOk.status).toBe(200);
    expect(restoreOk.body.data.integridad).toBe('ok');
  });
});
