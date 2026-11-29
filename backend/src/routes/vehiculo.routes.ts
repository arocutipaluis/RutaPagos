import { Router } from 'express';
import { z } from 'zod';
import { vehiculoController } from '../controllers/vehiculo.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const createVehiculoSchema = z.object({
  placa: z.string().trim().min(5, 'Ingresa una placa válida (ej. V4A-218)').max(15),
  marca: z.string().trim().min(2, 'Ingresa la marca').max(50),
  modelo: z.string().trim().min(2, 'Ingresa el modelo').max(80),
  anio: z.coerce.number().int().min(1990).max(2035),
  color: z.string().trim().max(40).optional().nullable(),
  tarifaDiaria: z.coerce.number().positive('La tarifa diaria debe ser mayor a cero'),
  estado: z.enum(['DISPONIBLE', 'ALQUILADO', 'MANTENIMIENTO']).optional()
});

const updateVehiculoSchema = createVehiculoSchema.partial();

const router = Router();
router.use(authenticate);

router.get('/', (req, res, next) => vehiculoController.listar(req, res, next));
router.get('/:id', (req, res, next) => vehiculoController.obtener(req, res, next));
router.post('/', authorizeRoles('ADMINISTRADOR'), validateBody(createVehiculoSchema), (req, res, next) =>
  vehiculoController.crear(req, res, next)
);
router.patch('/:id', authorizeRoles('ADMINISTRADOR'), validateBody(updateVehiculoSchema), (req, res, next) =>
  vehiculoController.actualizar(req, res, next)
);

export default router;
