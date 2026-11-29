import { Router } from 'express';
import { z } from 'zod';
import { contratoController } from '../controllers/contrato.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const createContratoSchema = z.object({
  clienteId: z.coerce.number().int().positive('Selecciona un cliente'),
  vehiculoId: z.coerce.number().int().positive('Selecciona un vehículo'),
  fechaInicio: z.string().min(8, 'Ingresa la fecha de inicio'),
  fechaFin: z.string().min(8, 'Ingresa la fecha de fin'),
  tarifaDiaria: z.coerce.number().positive('La tarifa diaria debe ser mayor a cero').optional(),
  observaciones: z.string().trim().max(400).optional().nullable()
});

const updateEstadoSchema = z.object({
  estado: z.enum(['VIGENTE', 'FINALIZADO', 'CANCELADO'])
});

const router = Router();
router.use(authenticate);

router.get('/', (req, res, next) => contratoController.listar(req, res, next));
router.get('/:id', (req, res, next) => contratoController.obtener(req, res, next));
router.post('/', validateBody(createContratoSchema), (req, res, next) => contratoController.crear(req, res, next));
router.patch('/:id/estado', validateBody(updateEstadoSchema), (req, res, next) =>
  contratoController.cambiarEstado(req, res, next)
);

export default router;
