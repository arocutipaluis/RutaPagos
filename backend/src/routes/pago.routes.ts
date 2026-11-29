import { Router } from 'express';
import { z } from 'zod';
import { pagoController } from '../controllers/pago.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const registrarPagoSchema = z.object({
  contratoId: z.coerce.number().int().positive('Selecciona un contrato válido'),
  metodoPagoId: z.coerce.number().int().positive('Selecciona un método de pago'),
  tipo: z.enum(['adelanto', 'saldo', 'garantia', 'penalidad']),
  monto: z.coerce.number().positive('El monto debe ser mayor a cero'),
  fechaPago: z.string().optional(),
  nroOperacion: z.string().trim().max(80).optional().nullable(),
  observacion: z.string().trim().max(300).optional().nullable(),
  confirmarOperacionRepetida: z.boolean().optional()
});

const anularPagoSchema = z.object({
  motivo: z.string().trim().min(5, 'Indica un motivo de anulación de al menos 5 caracteres').max(300)
});

const devolverGarantiaSchema = z.object({
  observacionDevolucion: z.string().trim().max(300).optional()
});

const crearPenalidadSchema = z.object({
  concepto: z.string().trim().min(3, 'Describe el concepto de la penalidad').max(150),
  monto: z.coerce.number().positive('El monto debe ser mayor a cero'),
  observacion: z.string().trim().max(300).optional().nullable()
});

const crearMetodoSchema = z.object({
  codigo: z.string().trim().min(2).max(40),
  nombre: z.string().trim().min(2).max(60),
  requiereNroOperacion: z.boolean().default(true)
});

const router = Router();
router.use(authenticate);

// Métodos de pago configurables
router.get('/metodos', (req, res, next) => pagoController.listarMetodos(req, res, next));
router.post('/metodos', authorizeRoles('ADMINISTRADOR'), validateBody(crearMetodoSchema), (req, res, next) =>
  pagoController.crearMetodo(req, res, next)
);

// Pagos (RF-01, RF-02, RF-03, RF-10, RF-14)
router.get('/', (req, res, next) => pagoController.listar(req, res, next));
router.get('/verificar-operacion', (req, res, next) => pagoController.verificarOperacion(req, res, next));
router.post('/', validateBody(registrarPagoSchema), (req, res, next) => pagoController.registrar(req, res, next));
router.get('/:id/constancia', (req, res, next) => pagoController.emitirConstanciaPdf(req, res, next));
router.patch('/:id/anular', authorizeRoles('ADMINISTRADOR'), validateBody(anularPagoSchema), (req, res, next) =>
  pagoController.anular(req, res, next)
);

// Garantías y Penalidades (RF-08)
router.patch('/garantias/:id/devolver', validateBody(devolverGarantiaSchema), (req, res, next) =>
  pagoController.devolverGarantia(req, res, next)
);
router.post('/contratos/:contratoId/penalidades', validateBody(crearPenalidadSchema), (req, res, next) =>
  pagoController.registrarPenalidad(req, res, next)
);
router.patch('/penalidades/:id/anular', authorizeRoles('ADMINISTRADOR'), (req, res, next) =>
  pagoController.anularPenalidad(req, res, next)
);

export default router;
