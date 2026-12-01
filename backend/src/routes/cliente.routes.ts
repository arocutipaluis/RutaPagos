import { Router } from 'express';
import { z } from 'zod';
import { clienteController } from '../controllers/cliente.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const createClienteSchema = z.object({
  tipoDocumento: z.enum(['DNI', 'RUC']),
  nroDocumento: z.string().trim().min(8, 'Ingresa un DNI (8 dígitos) o RUC (11 dígitos)').max(11),
  nombresCompletos: z.string().trim().min(3, 'Ingresa los nombres completos o razón social').max(150),
  telefono: z.string().trim().min(6, 'Ingresa un número de teléfono válido').max(25),
  licenciaConducir: z.string().trim().min(5, 'Ingresa el número de licencia de conducir').max(30),
  correo: z.string().trim().email('Correo electrónico inválido').optional().or(z.literal('')).nullable(),
  consentimientoDatos: z.boolean(),
  confirmarDuplicado: z.boolean().optional()
});

const updateClienteSchema = z.object({
  tipoDocumento: z.enum(['DNI', 'RUC']).optional(),
  nroDocumento: z.string().trim().min(8).max(11).optional(),
  nombresCompletos: z.string().trim().min(3).max(150).optional(),
  telefono: z.string().trim().min(6).max(25).optional(),
  licenciaConducir: z.string().trim().min(5).max(30).optional(),
  correo: z.string().trim().email('Correo electrónico inválido').optional().or(z.literal('')).nullable(),
  confirmarDuplicado: z.boolean().optional()
});

const router = Router();
router.use(authenticate);

router.get('/', (req, res, next) => clienteController.listar(req, res, next));
router.get('/verificar-documento', (req, res, next) => clienteController.verificarDocumento(req, res, next));
router.get('/:id', (req, res, next) => clienteController.obtener(req, res, next));
router.post('/', validateBody(createClienteSchema), (req, res, next) => clienteController.crear(req, res, next));
router.patch('/:id', validateBody(updateClienteSchema), (req, res, next) =>
  clienteController.actualizar(req, res, next)
);

export default router;
