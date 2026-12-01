import { AppError } from '../errors/AppError.js';
import { clienteRepository } from '../repositories/cliente.repository.js';
import { bitacoraService } from './bitacora.service.js';

export interface CreateClienteInput {
  tipoDocumento: 'DNI' | 'RUC';
  nroDocumento: string;
  nombresCompletos: string;
  telefono: string;
  licenciaConducir: string;
  correo?: string | null;
  consentimientoDatos: boolean;
  confirmarDuplicado?: boolean;
}

export class ClienteService {
  private validarFormatoDocumento(tipo: 'DNI' | 'RUC', nro: string): void {
    const clean = nro.trim();
    if (tipo === 'DNI' && !/^\d{8}$/.test(clean)) {
      throw new AppError('El DNI debe tener exactamente 8 dígitos numéricos.', 400, 'INVALID_DNI');
    }
    if (tipo === 'RUC' && !/^\d{11}$/.test(clean)) {
      throw new AppError('El RUC debe tener exactamente 11 dígitos numéricos.', 400, 'INVALID_RUC');
    }
  }

  async listar(search?: string) {
    return clienteRepository.findMany(search);
  }

  async obtenerPorId(id: number) {
    const cliente = await clienteRepository.findById(id);
    if (!cliente) {
      throw new AppError('Cliente no encontrado.', 404, 'NOT_FOUND');
    }
    return cliente;
  }

  async verificarDocumento(nroDocumento: string) {
    const existentes = await clienteRepository.findByDocumento(nroDocumento.trim());
    return {
      existe: existentes.length > 0,
      clientes: existentes
    };
  }

  async crear(input: CreateClienteInput, actorId: number, ip: string) {
    const nroDocumento = input.nroDocumento.trim();
    this.validarFormatoDocumento(input.tipoDocumento, nroDocumento);

    // Cumplimiento obligatorio Ley N.° 29733 (RNF-09)
    if (!input.consentimientoDatos) {
      throw new AppError(
        'Debe registrar el consentimiento de tratamiento de datos personales conforme a la Ley N.° 29733.',
        400,
        'CONSENT_REQUIRED'
      );
    }

    // Alerta de documento duplicado (RF-05)
    const existentes = await clienteRepository.findByDocumento(nroDocumento);
    if (existentes.length > 0 && !input.confirmarDuplicado) {
      throw new AppError(
        `El ${input.tipoDocumento} ${nroDocumento} ya está registrado a nombre de ${existentes[0].nombresCompletos}. Verifique si es el mismo cliente o confirme explícitamente para continuar.`,
        409,
        'DUPLICATE_DOCUMENT',
        {
          clienteExistente: {
            id: existentes[0].id,
            tipoDocumento: existentes[0].tipoDocumento,
            nroDocumento: existentes[0].nroDocumento,
            nombresCompletos: existentes[0].nombresCompletos,
            telefono: existentes[0].telefono,
            licenciaConducir: existentes[0].licenciaConducir
          }
        }
      );
    }

    const created = await clienteRepository.create({
      tipoDocumento: input.tipoDocumento,
      nroDocumento,
      nombresCompletos: input.nombresCompletos.trim(),
      telefono: input.telefono.trim(),
      licenciaConducir: input.licenciaConducir.trim().toUpperCase(),
      correo: input.correo ? input.correo.trim() : null,
      consentimientoDatos: true,
      fechaConsentimiento: new Date()
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'CREAR_CLIENTE',
      entidad: 'Cliente',
      entidadId: created.id,
      detalle: {
        tipoDocumento: created.tipoDocumento,
        nroDocumento: created.nroDocumento,
        nombresCompletos: created.nombresCompletos,
        duplicadoConfirmado: Boolean(input.confirmarDuplicado && existentes.length > 0)
      },
      ip
    });

    return created;
  }

  async actualizar(
    id: number,
    input: {
      tipoDocumento?: 'DNI' | 'RUC';
      nroDocumento?: string;
      nombresCompletos?: string;
      telefono?: string;
      licenciaConducir?: string;
      correo?: string | null;
      confirmarDuplicado?: boolean;
    },
    actorId: number,
    ip: string
  ) {
    const existing = await clienteRepository.findById(id);
    if (!existing) {
      throw new AppError('Cliente no encontrado.', 404, 'NOT_FOUND');
    }

    const tipoFinal = (input.tipoDocumento ?? existing.tipoDocumento) as 'DNI' | 'RUC';
    const nroFinal = (input.nroDocumento ?? existing.nroDocumento).trim();
    this.validarFormatoDocumento(tipoFinal, nroFinal);

    // AUD-09: Verificar duplicado si cambió el número de documento
    if (input.nroDocumento && nroFinal !== existing.nroDocumento) {
      const otros = (await clienteRepository.findByDocumento(nroFinal)).filter((c) => c.id !== id);
      if (otros.length > 0 && !input.confirmarDuplicado) {
        throw new AppError(
          `El ${tipoFinal} ${nroFinal} ya está registrado a nombre de ${otros[0].nombresCompletos}.`,
          409,
          'DUPLICATE_DOCUMENT',
          {
            clienteExistente: {
              id: otros[0].id,
              tipoDocumento: otros[0].tipoDocumento,
              nroDocumento: otros[0].nroDocumento,
              nombresCompletos: otros[0].nombresCompletos
            }
          }
        );
      }
    }

    const updated = await clienteRepository.update(id, {
      ...(input.tipoDocumento ? { tipoDocumento: input.tipoDocumento } : {}),
      ...(input.nroDocumento ? { nroDocumento: nroFinal } : {}),
      ...(input.nombresCompletos ? { nombresCompletos: input.nombresCompletos.trim() } : {}),
      ...(input.telefono ? { telefono: input.telefono.trim() } : {}),
      ...(input.licenciaConducir ? { licenciaConducir: input.licenciaConducir.trim().toUpperCase() } : {}),
      ...(input.correo !== undefined ? { correo: input.correo ? input.correo.trim() : null } : {})
    });

    await bitacoraService.registrar({
      usuarioId: actorId,
      accion: 'ACTUALIZAR_CLIENTE',
      entidad: 'Cliente',
      entidadId: id,
      detalle: { nombresCompletos: updated.nombresCompletos, nroDocumento: updated.nroDocumento },
      ip
    });

    return updated;
  }
}

export const clienteService = new ClienteService();
