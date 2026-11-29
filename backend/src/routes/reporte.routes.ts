import { Router } from 'express';
import { reporteController } from '../controllers/reporte.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';

const router = Router();
router.use(authenticate);

// Indicadores operativos disponibles para Operador y Administrador
router.get('/resumen-operativo', (req, res, next) => reporteController.resumenOperativo(req, res, next));

// Reportes gerenciales y exportaciones: estrictamente solo Administrador (CU12, CU13, RF-09, RF-15, RF-16)
router.get('/ingresos', authorizeRoles('ADMINISTRADOR'), (req, res, next) =>
  reporteController.ingresos(req, res, next)
);
router.get('/saldos-pendientes', authorizeRoles('ADMINISTRADOR'), (req, res, next) =>
  reporteController.saldosPendientes(req, res, next)
);
router.get('/export/excel', authorizeRoles('ADMINISTRADOR'), (req, res, next) =>
  reporteController.exportarExcel(req, res, next)
);
router.get('/export/pdf', authorizeRoles('ADMINISTRADOR'), (req, res, next) =>
  reporteController.exportarPdf(req, res, next)
);

export default router;
