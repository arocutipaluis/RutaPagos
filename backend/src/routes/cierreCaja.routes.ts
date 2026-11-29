import { Router } from 'express';
import { z } from 'zod';
import { cierreCajaController } from '../controllers/cierreCaja.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const registrarCierreSchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)')
    .optional(),
  efectivoContado: z.coerce.number().min(0, 'El efectivo contado no puede ser negativo'),
  contadosPorMetodo: z.record(z.string(), z.coerce.number().min(0)).optional(),
  observaciones: z.string().trim().max(500).optional().nullable()
});

const router = Router();
router.use(authenticate);

router.get('/resumen', (req, res, next) => cierreCajaController.resumenDia(req, res, next));
router.get('/historial', (req, res, next) => cierreCajaController.historial(req, res, next));
router.post('/', validateBody(registrarCierreSchema), (req, res, next) =>
  cierreCajaController.registrar(req, res, next)
);

export default router;
