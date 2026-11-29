import { getPrisma } from '../config/database.js';
import type { RolUsuario } from '../types/auth.types.js';

export class UsuarioRepository {
  async findByUsername(username: string) {
    return getPrisma().usuario.findUnique({
      where: { username }
    });
  }

  async findById(id: number) {
    return getPrisma().usuario.findUnique({
      where: { id }
    });
  }

  async findAll() {
    return getPrisma().usuario.findMany({
      orderBy: [{ rol: 'asc' }, { nombreCompleto: 'asc' }],
      select: {
        id: true,
        username: true,
        nombreCompleto: true,
        rol: true,
        activo: true,
        intentosFallidos: true,
        bloqueado: true,
        bloqueadoHasta: true,
        createdAt: true,
        updatedAt: true
      }
    });
  }

  async create(data: {
    username: string;
    nombreCompleto: string;
    passwordHash: string;
    rol: RolUsuario;
  }) {
    return getPrisma().usuario.create({
      data,
      select: {
        id: true,
        username: true,
        nombreCompleto: true,
        rol: true,
        activo: true,
        intentosFallidos: true,
        bloqueado: true,
        bloqueadoHasta: true,
        createdAt: true
      }
    });
  }

  async updateLoginSecurity(
    id: number,
    data: {
      intentosFallidos: number;
      bloqueado: boolean;
      bloqueadoHasta: Date | null;
    }
  ) {
    return getPrisma().usuario.update({
      where: { id },
      data
    });
  }

  async updateById(
    id: number,
    data: {
      nombreCompleto?: string;
      rol?: RolUsuario;
      activo?: boolean;
      passwordHash?: string;
      intentosFallidos?: number;
      bloqueado?: boolean;
      bloqueadoHasta?: Date | null;
    }
  ) {
    return getPrisma().usuario.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        nombreCompleto: true,
        rol: true,
        activo: true,
        intentosFallidos: true,
        bloqueado: true,
        bloqueadoHasta: true,
        createdAt: true,
        updatedAt: true
      }
    });
  }

  async countActiveAdmins(): Promise<number> {
    return getPrisma().usuario.count({
      where: { rol: 'ADMINISTRADOR', activo: true }
    });
  }
}

export const usuarioRepository = new UsuarioRepository();
