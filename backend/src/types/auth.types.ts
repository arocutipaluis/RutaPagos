import type { Request } from 'express';

export type RolUsuario = 'ADMINISTRADOR' | 'OPERADOR';

export interface AuthUser {
  id: number;
  username: string;
  nombreCompleto: string;
  rol: RolUsuario;
  activo: boolean;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}
