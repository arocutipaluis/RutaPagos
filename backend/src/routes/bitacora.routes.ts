import { Router } from 'express';
import { bitacoraController } from '../controllers/bitacora.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';

const router = Router();
router.use(authenticate, authorizeRoles('ADMINISTRADOR'));

// Solo lectura: la bitácora es inmutable (RF-13)
router.get('/', (req, res, next) => bitacoraController.listar(req, res, next));

export default router;
