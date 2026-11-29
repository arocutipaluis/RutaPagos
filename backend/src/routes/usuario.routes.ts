import { Router } from 'express';
import { z } from 'zod';
import { usuarioController } from '../controllers/usuario.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const createUsuarioSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'El usuario debe tener al menos 3 caracteres')
    .max(30, 'El usuario no debe exceder 30 caracteres')
    .regex(/^[a-zA-Z0-9._-]+$/, 'El usuario solo puede contener letras, números, punto, guion y guion bajo'),
  nombreCompleto: z.string().trim().min(3, 'Ingresa el nombre completo').max(120),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(100),
  rol: z.enum(['ADMINISTRADOR', 'OPERADOR'])
});

const updateUsuarioSchema = z.object({
  nombreCompleto: z.string().trim().min(3).max(120).optional(),
  rol: z.enum(['ADMINISTRADOR', 'OPERADOR']).optional(),
  activo: z.boolean().optional(),
  password: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres').max(100).optional(),
  desbloquear: z.boolean().optional()
});

const router = Router();

router.use(authenticate, authorizeRoles('ADMINISTRADOR'));

router.get('/', (req, res, next) => usuarioController.listar(req, res, next));
router.post('/', validateBody(createUsuarioSchema), (req, res, next) => usuarioController.crear(req, res, next));
router.patch('/:id', validateBody(updateUsuarioSchema), (req, res, next) =>
  usuarioController.actualizar(req, res, next)
);

export default router;
