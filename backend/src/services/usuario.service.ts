import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';
import { usuarioRepository } from '../repositories/usuario.repository.js';
import { bitacoraService } from './bitacora.service.js';
import type { RolUsuario } from '../types/auth.types.js';

export class UsuarioService {
  async listar() {
    return usuarioRepository.findAll();
  }

  async crear(
    input: {
      username: string;
      nombreCompleto: string;
      password: string;
      rol: RolUsuario;
    },
    actorId: number,
    ip: string
  ) {
    const username = input.username.trim().toLowerCase();
    const existente = await usuarioRepository.findByUsername(username);
    if (existente) {
      throw new AppError(`El nombre de usuario "${username}" ya existe.`, 409, 'DUPLICATE_USERNAME');
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const created = await usuarioRepository.create({
      username,
      nombreCompleto: input.nombreCompleto.trim(),
      passwordHash,
      rol: input.rol
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CREAR_USUARIO',
      entidad: 'Usuario',
      entidadId: created.id,
      detalle: { username: created.username, rol: created.rol, nombreCompleto: created.nombreCompleto },
      ip
    });

    return created;
  }

  async actualizar(
    id: number,
    input: {
      nombreCompleto?: string;
      rol?: RolUsuario;
      activo?: boolean;
      password?: string;
      desbloquear?: boolean;
    },
    actorId: number,
    ip: string
  ) {
    const target = await usuarioRepository.findById(id);
    if (!target) {
      throw new AppError('Usuario no encontrado.', 404, 'NOT_FOUND');
    }

    // Evitar que el último administrador activo se desactive o pierda su rol
    if (
      target.rol === 'ADMINISTRADOR' &&
      target.activo &&
      (input.activo === false || (input.rol && input.rol !== 'ADMINISTRADOR'))
    ) {
      const activeAdmins = await usuarioRepository.countActiveAdmins();
      if (activeAdmins <= 1) {
        throw new AppError(
          'No se puede desactivar ni cambiar el rol del único Administrador activo.',
          400,
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    const updateData: {
      nombreCompleto?: string;
      rol?: RolUsuario;
      activo?: boolean;
      passwordHash?: string;
      intentosFallidos?: number;
      bloqueado?: boolean;
      bloqueadoHasta?: Date | null;
    } = {};

    if (input.nombreCompleto !== undefined) updateData.nombreCompleto = input.nombreCompleto.trim();
    if (input.rol !== undefined) updateData.rol = input.rol;
    if (input.activo !== undefined) updateData.activo = input.activo;
    if (input.password) {
      updateData.passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    }
    if (input.desbloquear) {
      updateData.intentosFallidos = 0;
      updateData.bloqueado = false;
      updateData.bloqueadoHasta = null;
    }

    const updated = await usuarioRepository.updateById(id, updateData);

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ACTUALIZAR_USUARIO',
      entidad: 'Usuario',
      entidadId: id,
      detalle: {
        username: updated.username,
        cambios: {
          rol: input.rol,
          activo: input.activo,
          desbloquear: input.desbloquear,
          passwordActualizada: Boolean(input.password)
        }
      },
      ip
    });

    return updated;
  }
}

export const usuarioService = new UsuarioService();
