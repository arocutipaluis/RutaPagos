import { Router } from 'express';
import { z } from 'zod';
import { authController } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';

const loginSchema = z.object({
  username: z.string().trim().min(2, 'Ingresa tu usuario'),
  password: z.string().min(1, 'Ingresa tu contraseña')
});

const router = Router();

router.post('/login', validateBody(loginSchema), (req, res, next) => authController.login(req, res, next));
router.post('/logout', authenticate, (req, res, next) => authController.logout(req, res, next));
router.get('/me', authenticate, (req, res) => authController.me(req, res));

export default router;
