import { Router } from 'express';
import { z } from 'zod';
import { backupController } from '../controllers/backup.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const archivoSchema = z.object({
  nombreArchivo: z.string().trim().min(5, 'Selecciona un archivo de respaldo válido')
});

const router = Router();
router.use(authenticate, authorizeRoles('ADMINISTRADOR'));

router.get('/', (req, res, next) => backupController.listar(req, res, next));
router.post('/generar', (req, res, next) => backupController.generar(req, res, next));
router.post('/restaurar', validateBody(archivoSchema), (req, res, next) =>
  backupController.restaurar(req, res, next)
);
router.post('/verificar', validateBody(archivoSchema), (req, res, next) =>
  backupController.verificar(req, res, next)
);
router.get('/:nombreArchivo/descargar', (req, res, next) => backupController.descargar(req, res, next));

export default router;
