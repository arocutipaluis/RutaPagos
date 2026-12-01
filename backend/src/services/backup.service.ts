import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cron, { type ScheduledTask } from 'node-cron';
import { disconnectPrisma, getPrisma, reconnectPrisma } from '../config/database.js';
import { env, resolveDatabaseFilePath, resolveFromRoot } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import { round2 } from '../utils/money.js';
import { bitacoraService } from './bitacora.service.js';

const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'utf8');
const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+\.db$/;

export interface SnapshotResumen {
  usuarios: number;
  clientes: number;
  vehiculos: number;
  contratos: number;
  pagos: number;
  pagosVigentes: number;
  totalPagosVigentes: number;
  cierresCaja: number;
}

export class BackupService {
  private scheduledTask: ScheduledTask | null = null;

  private getBackupDir(): string {
    const configured = process.env.BACKUP_DIR || env.BACKUP_DIR;
    const dir = resolveFromRoot(configured);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  private assertSafeFilename(filename: string): string {
    const clean = path.basename(filename);
    if (clean !== filename || !SAFE_FILENAME_REGEX.test(clean)) {
      throw new AppError('Nombre de archivo de respaldo inválido.', 400, 'INVALID_BACKUP_FILENAME');
    }
    return clean;
  }

  private computeSha256(filePath: string): string {
    const hash = crypto.createHash('sha256');
    const data = fs.readFileSync(filePath);
    hash.update(data);
    return hash.digest('hex');
  }

  private verifySqliteHeader(filePath: string): void {
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(16);
      const bytesRead = fs.readSync(fd, header, 0, 16, 0);
      if (bytesRead < 16 || !header.equals(SQLITE_HEADER)) {
        throw new AppError(
          'El archivo seleccionado no es un respaldo SQLite válido.',
          400,
          'INVALID_SQLITE_FILE'
        );
      }
    } finally {
      fs.closeSync(fd);
    }
  }

  async obtenerMetricasActuales(): Promise<SnapshotResumen> {
    const prisma = getPrisma();
    const [usuarios, clientes, vehiculos, contratos, pagos, pagosVigentesList, cierresCaja] =
      await Promise.all([
        prisma.usuario.count(),
        prisma.cliente.count(),
        prisma.vehiculo.count(),
        prisma.contrato.count(),
        prisma.pago.count(),
        prisma.pago.findMany({ where: { anulado: false }, select: { monto: true } }),
        prisma.cierreCaja.count()
      ]);

    const totalPagosVigentes = round2(
      pagosVigentesList.reduce((acc, p) => acc + p.monto, 0)
    );

    return {
      usuarios,
      clientes,
      vehiculos,
      contratos,
      pagos,
      pagosVigentes: pagosVigentesList.length,
      totalPagosVigentes,
      cierresCaja
    };
  }

  async listarRespaldos() {
    const backupDir = this.getBackupDir();
    const prisma = getPrisma();
    const registros = await prisma.respaldo.findMany({
      orderBy: { fechaCreacion: 'desc' },
      include: {
        usuario: { select: { id: true, username: true, nombreCompleto: true } }
      }
    });

    const enriched = registros.map((r) => {
      const fullPath = path.join(backupDir, r.nombreArchivo);
      const existeEnDisco = fs.existsSync(fullPath);
      let resumen: SnapshotResumen | null = null;
      try {
        resumen = JSON.parse(r.resumenRegistros) as SnapshotResumen;
      } catch {
        resumen = null;
      }
      return {
        id: r.id,
        nombreArchivo: r.nombreArchivo,
        tipo: r.tipo,
        tamanoBytes: r.tamanoBytes,
        sha256: r.sha256,
        resumenRegistros: resumen,
        usuario: r.usuario,
        fechaCreacion: r.fechaCreacion,
        ultimaVerificacion: r.ultimaVerificacion,
        existeEnDisco
      };
    });

    // Incluir tambien archivos .db en disco que no esten en la tabla actual (ej. tras una restauracion previa)
    const knownNames = new Set(enriched.map((e) => e.nombreArchivo));
    const diskFiles = fs
      .readdirSync(backupDir)
      .filter((f) => SAFE_FILENAME_REGEX.test(f) && !f.startsWith('pre_restore_') && !knownNames.has(f));

    for (const file of diskFiles) {
      const fullPath = path.join(backupDir, file);
      const stat = fs.statSync(fullPath);
      enriched.push({
        id: 0,
        nombreArchivo: file,
        tipo: file.includes('_automatico_') ? 'AUTOMATICO' : 'MANUAL',
        tamanoBytes: stat.size,
        sha256: this.computeSha256(fullPath),
        resumenRegistros: null,
        usuario: null,
        fechaCreacion: stat.mtime,
        ultimaVerificacion: null,
        existeEnDisco: true
      });
    }

    return {
      politica: {
        programacionCron: env.BACKUP_CRON,
        retencionDias: env.BACKUP_RETENTION_DAYS,
        programadorActivo: env.BACKUP_SCHEDULER_ENABLED
      },
      metricasActuales: await this.obtenerMetricasActuales(),
      respaldos: enriched.sort(
        (a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime()
      )
    };
  }

  /**
   * RF-17 / RNF-04: Genera un respaldo atómico consistente de SQLite usando VACUUM INTO.
   */
  async generarRespaldo(
    tipo: 'MANUAL' | 'AUTOMATICO',
    actorId: number | null,
    ip = '127.0.0.1'
  ) {
    const backupDir = this.getBackupDir();
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const nombreArchivo = `rutapagos_${tipo.toLowerCase()}_${stamp}.db`;
    const targetPath = path.join(backupDir, nombreArchivo);

    const resumen = await this.obtenerMetricasActuales();
    const prisma = getPrisma();
    const escapedPath = targetPath.replace(/'/g, "''");

    await prisma.$executeRawUnsafe(`VACUUM INTO '${escapedPath}';`);

    const stat = fs.statSync(targetPath);
    const sha256 = this.computeSha256(targetPath);

    const record = await prisma.respaldo.create({
      data: {
        nombreArchivo,
        tipo,
        tamanoBytes: stat.size,
        sha256,
        resumenRegistros: JSON.stringify(resumen),
        usuarioId: actorId
      },
      include: {
        usuario: { select: { id: true, username: true, nombreCompleto: true } }
      }
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'GENERAR_RESPALDO',
      entidad: 'Respaldo',
      entidadId: nombreArchivo,
      detalle: { tipo, tamanoBytes: stat.size, sha256, resumen },
      ip
    });

    const eliminadosPorRetencion = await this.aplicarRetencion();

    return {
      respaldo: {
        ...record,
        resumenRegistros: resumen,
        existeEnDisco: true
      },
      eliminadosPorRetencion
    };
  }

  /**
   * RNF-04: Retención automática de 30 días para respaldos automáticos antiguos.
   */
  async aplicarRetencion(): Promise<number> {
    const backupDir = this.getBackupDir();
    const cutoff = Date.now() - env.BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;
    let removed = 0;

    const files = fs.readdirSync(backupDir);
    for (const file of files) {
      if (!file.startsWith('rutapagos_automatico_') || !file.endsWith('.db')) continue;
      const fullPath = path.join(backupDir, file);
      const stat = fs.statSync(fullPath);
      if (stat.mtimeMs < cutoff) {
        fs.unlinkSync(fullPath);
        removed += 1;
      }
    }

    return removed;
  }

  /**
   * RF-17: Restaura un respaldo existente en disco, verificando integridad y reconectando Prisma limpiamente.
   */
  async restaurarRespaldo(nombreArchivo: string, actorId: number, ip: string) {
    const safeName = this.assertSafeFilename(nombreArchivo);
    const backupDir = this.getBackupDir();
    const backupFilePath = path.join(backupDir, safeName);

    if (!fs.existsSync(backupFilePath)) {
      throw new AppError('El archivo de respaldo indicado no existe en el servidor.', 404, 'BACKUP_NOT_FOUND');
    }

    this.verifySqliteHeader(backupFilePath);

    const liveDbPath = resolveDatabaseFilePath();
    const preRestoreName = `pre_restore_${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
    const preRestorePath = path.join(backupDir, preRestoreName);

    // Respaldo preventivo antes de sobrescribir
    const prismaBefore = getPrisma();
    try {
      await prismaBefore.$executeRawUnsafe(`VACUUM INTO '${preRestorePath.replace(/'/g, "''")}';`);
    } catch {
      if (fs.existsSync(liveDbPath)) {
        fs.copyFileSync(liveDbPath, preRestorePath);
      }
    }

    // Desconectar Prisma, reemplazar archivo SQLite y limpiar WAL/SHM residuales
    await disconnectPrisma();
    try {
      for (const suffix of ['-wal', '-shm', '-journal']) {
        const auxPath = `${liveDbPath}${suffix}`;
        if (fs.existsSync(auxPath)) {
          fs.unlinkSync(auxPath);
        }
      }

      fs.copyFileSync(backupFilePath, liveDbPath);
      await reconnectPrisma();

      const prismaAfter = getPrisma();
      const integrity = await prismaAfter.$queryRawUnsafe<Array<{ integrity_check: string }>>(
        'PRAGMA integrity_check;'
      );
      if (!integrity[0] || integrity[0].integrity_check !== 'ok') {
        throw new Error('La verificación de integridad SQLite falló tras restaurar.');
      }

      const metricasRestauradas = await this.obtenerMetricasActuales();

      // AUD-04: Verificar si actorId existe en la BD restaurada antes de insertar en bitácora (evita violación FK)
      const actorExiste = await prismaAfter.usuario.findUnique({
        where: { id: actorId },
        select: { id: true }
      });

      await bitacoraService.registrar({
        usuarioId: actorExiste ? actorId : null,
        accion: 'RESTAURAR_RESPALDO',
        entidad: 'Respaldo',
        entidadId: safeName,
        detalle: {
          archivoRestaurado: safeName,
          respaldoPreventivo: preRestoreName,
          actorIdSolicitante: actorId,
          actorPresenteEnRespaldo: Boolean(actorExiste),
          metricasRestauradas
        },
        ip
      });

      return {
        archivoRestaurado: safeName,
        respaldoPreventivo: preRestoreName,
        integridad: 'ok',
        metricasRestauradas
      };
    } catch (err) {
      // Revertir al respaldo preventivo si ocurre cualquier fallo
      await disconnectPrisma();
      if (fs.existsSync(preRestorePath)) {
        fs.copyFileSync(preRestorePath, liveDbPath);
      }
      await reconnectPrisma();
      if (env.NODE_ENV !== 'test') {
        console.error('[BackupService.restaurarRespaldo]', err);
      }
      // AUD-04: Nunca filtrar detalles internos de Prisma ni rutas locales al cliente
      throw new AppError(
        'No se pudo completar la restauración del respaldo. Se conservó la base de datos previa intacta.',
        500,
        'RESTORE_FAILED'
      );
    }
  }

  /**
   * RNF-04: Verificación no destructiva de un respaldo (prueba de restauración mensual).
   */
  async verificarRespaldo(nombreArchivo: string, actorId: number, ip: string) {
    const safeName = this.assertSafeFilename(nombreArchivo);
    const backupDir = this.getBackupDir();
    const backupFilePath = path.join(backupDir, safeName);

    if (!fs.existsSync(backupFilePath)) {
      throw new AppError('El archivo de respaldo no existe en disco.', 404, 'BACKUP_NOT_FOUND');
    }

    this.verifySqliteHeader(backupFilePath);
    const sha256Actual = this.computeSha256(backupFilePath);
    const stat = fs.statSync(backupFilePath);

    const prisma = getPrisma();
    const record = await prisma.respaldo.findUnique({ where: { nombreArchivo: safeName } });

    if (record && record.sha256 !== sha256Actual) {
      throw new AppError(
        'La suma de verificación SHA-256 del respaldo no coincide. El archivo podría estar corrupto.',
        422,
        'CHECKSUM_MISMATCH'
      );
    }

    const ahora = new Date();
    if (record) {
      await prisma.respaldo.update({
        where: { id: record.id },
        data: { ultimaVerificacion: ahora }
      });
    }

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'VERIFICAR_RESPALDO',
      entidad: 'Respaldo',
      entidadId: safeName,
      detalle: { sha256: sha256Actual, tamanoBytes: stat.size, resultado: 'INTEGRIDAD_OK' },
      ip
    });

    return {
      nombreArchivo: safeName,
      integridad: 'ok',
      sha256: sha256Actual,
      tamanoBytes: stat.size,
      fechaVerificacion: ahora
    };
  }

  obtenerRutaDescarga(nombreArchivo: string): string {
    const safeName = this.assertSafeFilename(nombreArchivo);
    const fullPath = path.join(this.getBackupDir(), safeName);
    if (!fs.existsSync(fullPath)) {
      throw new AppError('Archivo de respaldo no encontrado.', 404, 'BACKUP_NOT_FOUND');
    }
    return fullPath;
  }

  iniciarProgramadorDiario(): void {
    if (!env.BACKUP_SCHEDULER_ENABLED || env.NODE_ENV === 'test') {
      return;
    }
    if (!cron.validate(env.BACKUP_CRON)) {
      console.warn(`[Respaldos] Expresión cron inválida (${env.BACKUP_CRON}); programador desactivado.`);
      return;
    }

    this.scheduledTask = cron.schedule(
      env.BACKUP_CRON,
      async () => {
        try {
          const result = await this.generarRespaldo('AUTOMATICO', null, 'scheduler');
          console.log(
            `[Respaldos] Respaldo diario generado: ${result.respaldo.nombreArchivo} (purgados > ${env.BACKUP_RETENTION_DAYS}d: ${result.eliminadosPorRetencion})`
          );
        } catch (err) {
          console.error('[Respaldos] Error en respaldo automático diario:', err);
        }
      },
      { timezone: 'America/Lima' }
    );
  }

  detenerProgramador(): void {
    if (this.scheduledTask) {
      this.scheduledTask.stop();
      this.scheduledTask = null;
    }
  }
}

export const backupService = new BackupService();
