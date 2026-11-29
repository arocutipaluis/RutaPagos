import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { getPrisma } from './config/database.js';
import { env, ROOT_DIR } from './config/env.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import authRoutes from './routes/auth.routes.js';
import backupRoutes from './routes/backup.routes.js';
import bitacoraRoutes from './routes/bitacora.routes.js';
import cierreCajaRoutes from './routes/cierreCaja.routes.js';
import clienteRoutes from './routes/cliente.routes.js';
import contratoRoutes from './routes/contrato.routes.js';
import pagoRoutes from './routes/pago.routes.js';
import reporteRoutes from './routes/reporte.routes.js';
import usuarioRoutes from './routes/usuario.routes.js';
import vehiculoRoutes from './routes/vehiculo.routes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false // Permite fuentes Google Fonts y PDF/Excel downloads en SPA
    })
  );

  app.use(
    cors({
      origin: env.FRONTEND_URL.split(',').map((o) => o.trim()),
      credentials: true
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  // Limitador de tasa contra abuso de red (complementario al bloqueo por 5 intentos RNF-01)
  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth/login',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 100,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          error: {
            code: 'RATE_LIMITED',
            message: 'Demasiadas solicitudes de inicio de sesión. Intente nuevamente más tarde.'
          }
        }
      })
    );
  }

  // Healthcheck (RNF-08)
  app.get('/api/health', async (_req, res) => {
    try {
      await getPrisma().$queryRawUnsafe('SELECT 1');
      res.json({
        status: 'ok',
        service: 'RutaPagos API',
        business: env.BUSINESS_NAME,
        httpsEnabled: env.HTTPS_ENABLED,
        timestamp: new Date().toISOString()
      });
    } catch {
      res.status(503).json({ status: 'degraded', service: 'RutaPagos API' });
    }
  });

  // Rutas de dominio
  app.use('/api/auth', authRoutes);
  app.use('/api/usuarios', usuarioRoutes);
  app.use('/api/clientes', clienteRoutes);
  app.use('/api/vehiculos', vehiculoRoutes);
  app.use('/api/contratos', contratoRoutes);
  app.use('/api/pagos', pagoRoutes);
  app.use('/api/cierre-caja', cierreCajaRoutes);
  app.use('/api/reportes', reporteRoutes);
  app.use('/api/bitacora', bitacoraRoutes);
  app.use('/api/respaldos', backupRoutes);

  // Servir frontend compilado en modo produccion / ejecucion unificada
  const frontendDist = path.join(ROOT_DIR, 'frontend', 'dist');
  if (fs.existsSync(frontendDist)) {
    app.use(express.static(frontendDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDist, 'index.html'));
    });
  }

  // Ruta API no encontrada
  app.use('/api/*', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'El recurso solicitado no existe.'
      }
    });
  });

  app.use(errorMiddleware);

  return app;
}
