import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import { usuarioRepository } from '../repositories/usuario.repository.js';
import { bitacoraService } from './bitacora.service.js';
import type { AuthUser, RolUsuario } from '../types/auth.types.js';

export interface JwtPayload {
  sub: number;
  username: string;
  rol: RolUsuario;
}

export class AuthService {
  async login(usernameRaw: string, password: string, ip: string): Promise<{ user: AuthUser; token: string }> {
    const username = usernameRaw.trim().toLowerCase();
    const user = await usuarioRepository.findByUsername(username);

    if (!user) {
      throw new AppError('Usuario o contraseña incorrectos', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.activo) {
      await bitacoraService.registrar({
        usuarioId: user.id,
        accion: 'LOGIN_RECHAZADO_INACTIVO',
        entidad: 'Usuario',
        entidadId: user.id,
        detalle: { username: user.username, motivo: 'Cuenta desactivada' },
        ip
      });
      throw new AppError(
        'Tu cuenta se encuentra desactivada. Comunícate con el Administrador.',
        403,
        'ACCOUNT_INACTIVE'
      );
    }

    const now = new Date();
    let intentosActuales = user.intentosFallidos;
    let estabaBloqueado = user.bloqueado;

    if (user.bloqueado) {
      if (user.bloqueadoHasta && user.bloqueadoHasta <= now) {
        // Expiró el bloqueo temporal: restablecer en BD y en memoria antes de validar (AUD-01)
        await usuarioRepository.updateLoginSecurity(user.id, {
          intentosFallidos: 0,
          bloqueado: false,
          bloqueadoHasta: null
        });
        intentosActuales = 0;
        estabaBloqueado = false;
      } else {
        await bitacoraService.registrar({
          usuarioId: user.id,
          accion: 'LOGIN_RECHAZADO_BLOQUEADO',
          entidad: 'Usuario',
          entidadId: user.id,
          detalle: { username: user.username, intentosFallidos: user.intentosFallidos },
          ip
        });
        throw new AppError(
          `Cuenta bloqueada tras ${env.MAX_LOGIN_ATTEMPTS} intentos fallidos. Espera ${env.LOCKOUT_MINUTES} minutos o solicita desbloqueo al Administrador.`,
          423,
          'ACCOUNT_LOCKED',
          { bloqueadoHasta: user.bloqueadoHasta }
        );
      }
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      const nuevosIntentos = intentosActuales + 1;
      const excedioLimite = nuevosIntentos >= env.MAX_LOGIN_ATTEMPTS;
      const bloqueadoHasta = excedioLimite
        ? new Date(now.getTime() + env.LOCKOUT_MINUTES * 60 * 1000)
        : null;

      await usuarioRepository.updateLoginSecurity(user.id, {
        intentosFallidos: nuevosIntentos,
        bloqueado: excedioLimite,
        bloqueadoHasta
      });

      await bitacoraService.registrar({
        usuarioId: user.id,
        accion: excedioLimite ? 'CUENTA_BLOQUEADA' : 'LOGIN_FALLIDO',
        entidad: 'Usuario',
        entidadId: user.id,
        detalle: {
          username: user.username,
          intentosFallidos: nuevosIntentos,
          bloqueado: excedioLimite
        },
        ip
      });

      if (excedioLimite) {
        throw new AppError(
          `Cuenta bloqueada tras ${env.MAX_LOGIN_ATTEMPTS} intentos fallidos. Espera ${env.LOCKOUT_MINUTES} minutos o solicita desbloqueo al Administrador.`,
          423,
          'ACCOUNT_LOCKED',
          { intentosFallidos: nuevosIntentos, bloqueadoHasta }
        );
      }

      throw new AppError('Usuario o contraseña incorrectos', 401, 'INVALID_CREDENTIALS', {
        intentosRestantes: env.MAX_LOGIN_ATTEMPTS - nuevosIntentos
      });
    }

    // Login exitoso: restablecer contador de intentos fallidos
    if (intentosActuales > 0 || estabaBloqueado) {
      await usuarioRepository.updateLoginSecurity(user.id, {
        intentosFallidos: 0,
        bloqueado: false,
        bloqueadoHasta: null
      });
    }

    const authUser: AuthUser = {
      id: user.id,
      username: user.username,
      nombreCompleto: user.nombreCompleto,
      rol: user.rol as RolUsuario,
      activo: user.activo
    };

    const payload: JwtPayload = {
      sub: authUser.id,
      username: authUser.username,
      rol: authUser.rol
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn']
    });

    await bitacoraService.registrar({
      usuarioId: user.id,
      accion: 'LOGIN_EXITOSO',
      entidad: 'Usuario',
      entidadId: user.id,
      detalle: { username: user.username, rol: user.rol },
      ip
    });

    return { user: authUser, token };
  }

  verifyToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as unknown as JwtPayload;
      if (!decoded || typeof decoded.sub !== 'number') {
        throw new Error('Token sin identificador de usuario');
      }
      return decoded;
    } catch {
      throw new AppError('Sesión inválida o expirada. Inicia sesión nuevamente.', 401, 'UNAUTHORIZED');
    }
  }

  async resolveActiveUser(userId: number): Promise<AuthUser> {
    const user = await usuarioRepository.findById(userId);
    if (!user) {
      throw new AppError('Usuario no encontrado.', 401, 'UNAUTHORIZED');
    }
    if (!user.activo) {
      throw new AppError('Tu cuenta fue desactivada. Acceso revocado.', 403, 'ACCOUNT_INACTIVE');
    }
    if (user.bloqueado && (!user.bloqueadoHasta || user.bloqueadoHasta > new Date())) {
      throw new AppError('Tu cuenta está bloqueada.', 423, 'ACCOUNT_LOCKED');
    }
    return {
      id: user.id,
      username: user.username,
      nombreCompleto: user.nombreCompleto,
      rol: user.rol as RolUsuario,
      activo: user.activo
    };
  }
}

export const authService = new AuthService();
