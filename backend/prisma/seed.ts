import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
dotenv.config({ path: path.join(rootDir, '.env') });

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d;
}

function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

async function main() {
  console.log('Iniciando siembra de datos iniciales para RutaPagos (Ruta Sur - Moquegua)...');

  const bcryptRounds = Number(process.env.BCRYPT_ROUNDS || 10);
  const adminPlain = process.env.SEED_ADMIN_PASSWORD || 'AdminRutaSur2026!';
  const operatorPlain = process.env.SEED_OPERATOR_PASSWORD || 'OperadorRutaSur2026!';

  // 1. Usuarios iniciales (RF-11, RF-12, RNF-01)
  const adminHash = await bcrypt.hash(adminPlain, bcryptRounds);
  const operatorHash = await bcrypt.hash(operatorPlain, bcryptRounds);

  const admin = await prisma.usuario.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      nombreCompleto: 'Jhamir Antonio Chata Mamani',
      passwordHash: adminHash,
      rol: 'ADMINISTRADOR',
      activo: true
    }
  });

  const operador = await prisma.usuario.upsert({
    where: { username: 'recepcion' },
    update: {},
    create: {
      username: 'recepcion',
      nombreCompleto: 'Carla Mendoza Quispe',
      passwordHash: operatorHash,
      rol: 'OPERADOR',
      activo: true
    }
  });

  // 2. Metodos de pago configurables (RF-01, Riesgo #7 Tabla 12)
  const metodosSeed = [
    { codigo: 'efectivo', nombre: 'Efectivo', requiereNroOperacion: false, orden: 1 },
    { codigo: 'transferencia', nombre: 'Transferencia', requiereNroOperacion: true, orden: 2 },
    { codigo: 'billetera_digital', nombre: 'Yape / Plin', requiereNroOperacion: true, orden: 3 },
    { codigo: 'tarjeta', nombre: 'Tarjeta', requiereNroOperacion: true, orden: 4 }
  ];

  const metodosMap: Record<string, number> = {};
  for (const m of metodosSeed) {
    const rec = await prisma.metodoPago.upsert({
      where: { codigo: m.codigo },
      update: { nombre: m.nombre, requiereNroOperacion: m.requiereNroOperacion, orden: m.orden },
      create: m
    });
    metodosMap[m.codigo] = rec.id;
  }

  // 3. Vehiculos de Ruta Sur (RF-06)
  const vehiculosSeed = [
    { placa: 'V4A-218', marca: 'Toyota', modelo: 'Yaris Sedán', anio: 2023, color: 'Gris metálico', tarifaDiaria: 120, estado: 'ALQUILADO' },
    { placa: 'Z6K-405', marca: 'Hyundai', modelo: 'Accent GL', anio: 2022, color: 'Blanco', tarifaDiaria: 130, estado: 'ALQUILADO' },
    { placa: 'V8M-712', marca: 'Kia', modelo: 'Soluto LX', anio: 2023, color: 'Plata', tarifaDiaria: 115, estado: 'ALQUILADO' },
    { placa: 'Z3R-901', marca: 'Toyota', modelo: 'Hilux 4x4', anio: 2024, color: 'Blanco perla', tarifaDiaria: 280, estado: 'DISPONIBLE' },
    { placa: 'V2P-534', marca: 'Suzuki', modelo: 'Swift Hatchback', anio: 2023, color: 'Rojo', tarifaDiaria: 110, estado: 'DISPONIBLE' },
    { placa: 'Z5T-189', marca: 'Nissan', modelo: 'Versa Advance', anio: 2022, color: 'Azul marino', tarifaDiaria: 125, estado: 'MANTENIMIENTO' }
  ];

  const vehiculosMap: Record<string, number> = {};
  for (const v of vehiculosSeed) {
    const rec = await prisma.vehiculo.upsert({
      where: { placa: v.placa },
      update: {},
      create: v
    });
    vehiculosMap[v.placa] = rec.id;
  }

  // Verificar si ya existen contratos semilla para mantener idempotencia
  const existingContracts = await prisma.contrato.count();
  if (existingContracts > 0) {
    console.log('Datos operativos ya sembrados previamente. Omitiendo duplicacion.');
    return;
  }

  // 4. Clientes con consentimiento Ley N.o 29733 (RF-05, RNF-09)
  const clientesSeed = [
    {
      tipoDocumento: 'DNI',
      nroDocumento: '44821903',
      nombresCompletos: 'Marco Antonio Flores Herrera',
      telefono: '953214890',
      licenciaConducir: 'Q44821903',
      correo: 'marco.flores@example.com',
      consentimientoDatos: true,
      fechaConsentimiento: daysAgo(15)
    },
    {
      tipoDocumento: 'DNI',
      nroDocumento: '71204568',
      nombresCompletos: 'Lucía Fernanda Salas Cuéllar',
      telefono: '952874123',
      licenciaConducir: 'Q71204568',
      correo: 'lucia.salas@example.com',
      consentimientoDatos: true,
      fechaConsentimiento: daysAgo(12)
    },
    {
      tipoDocumento: 'RUC',
      nroDocumento: '20604589123',
      nombresCompletos: 'Constructora Valle Sur S.A.C.',
      telefono: '953601245',
      licenciaConducir: 'Q41239871',
      correo: 'logistica@vallesur.example.com',
      consentimientoDatos: true,
      fechaConsentimiento: daysAgo(10)
    },
    {
      tipoDocumento: 'DNI',
      nroDocumento: '46910324',
      nombresCompletos: 'Jorge Luis Mamani Ticona',
      telefono: '953118940',
      licenciaConducir: 'Q46910324',
      correo: 'jorge.mamani@example.com',
      consentimientoDatos: true,
      fechaConsentimiento: daysAgo(20)
    },
    {
      tipoDocumento: 'DNI',
      nroDocumento: '73519082',
      nombresCompletos: 'Andrea Valeria Zeballos Nina',
      telefono: '952409311',
      licenciaConducir: 'Q73519082',
      correo: 'andrea.zeballos@example.com',
      consentimientoDatos: true,
      fechaConsentimiento: daysAgo(5)
    }
  ];

  const clientes = [];
  for (const c of clientesSeed) {
    clientes.push(await prisma.cliente.create({ data: c }));
  }

  // 5. Contratos (RF-07)
  const ct1 = await prisma.contrato.create({
    data: {
      codigo: 'CT-0001',
      clienteId: clientes[0].id,
      vehiculoId: vehiculosMap['V4A-218'],
      usuarioId: operador.id,
      fechaInicio: daysAgo(4),
      fechaFin: daysFromNow(1),
      dias: 5,
      tarifaDiaria: 120,
      montoAlquiler: 600,
      estado: 'VIGENTE',
      observaciones: 'Alquiler para viaje Moquegua - Ilo.'
    }
  });

  const ct2 = await prisma.contrato.create({
    data: {
      codigo: 'CT-0002',
      clienteId: clientes[1].id,
      vehiculoId: vehiculosMap['Z6K-405'],
      usuarioId: operador.id,
      fechaInicio: daysAgo(5),
      fechaFin: daysAgo(1),
      dias: 4,
      tarifaDiaria: 130,
      montoAlquiler: 520,
      estado: 'VIGENTE',
      observaciones: 'Pendiente regularización de saldo al cierre de entrega.'
    }
  });

  const ct3 = await prisma.contrato.create({
    data: {
      codigo: 'CT-0003',
      clienteId: clientes[2].id,
      vehiculoId: vehiculosMap['V8M-712'],
      usuarioId: admin.id,
      fechaInicio: daysAgo(3),
      fechaFin: new Date(),
      dias: 3,
      tarifaDiaria: 115,
      montoAlquiler: 345,
      estado: 'VIGENTE',
      observaciones: 'Unidad asignada a supervisión de obra en Samegua.'
    }
  });

  const ct4 = await prisma.contrato.create({
    data: {
      codigo: 'CT-0004',
      clienteId: clientes[3].id,
      vehiculoId: vehiculosMap['Z3R-901'],
      usuarioId: operador.id,
      fechaInicio: daysAgo(9),
      fechaFin: daysAgo(7),
      dias: 2,
      tarifaDiaria: 280,
      montoAlquiler: 560,
      estado: 'FINALIZADO',
      observaciones: 'Devuelto sin novedades y garantía reintegrada.'
    }
  });

  // 6. Pagos, garantias y penalidades (RF-01, RF-02, RF-08, RF-14)
  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0001',
      contratoId: ct1.id,
      metodoPagoId: metodosMap['billetera_digital'],
      usuarioId: operador.id,
      tipo: 'adelanto',
      monto: 200,
      fechaPago: daysAgo(4),
      nroOperacion: 'YP-884120',
      observacion: 'Adelanto por Yape al retirar el vehículo'
    }
  });

  const pagoGarantiaCt1 = await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0002',
      contratoId: ct1.id,
      metodoPagoId: metodosMap['efectivo'],
      usuarioId: operador.id,
      tipo: 'garantia',
      monto: 200,
      fechaPago: daysAgo(4),
      observacion: 'Garantía en custodia por alquiler'
    }
  });

  await prisma.garantia.create({
    data: {
      contratoId: ct1.id,
      pagoId: pagoGarantiaCt1.id,
      monto: 200,
      estado: 'RETENIDA',
      fechaRetencion: daysAgo(4),
      usuarioRetencionId: operador.id
    }
  });

  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0003',
      contratoId: ct1.id,
      metodoPagoId: metodosMap['efectivo'],
      usuarioId: operador.id,
      tipo: 'saldo',
      monto: 150,
      fechaPago: new Date(),
      observacion: 'Abono parcial en oficina'
    }
  });

  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0004',
      contratoId: ct2.id,
      metodoPagoId: metodosMap['transferencia'],
      usuarioId: operador.id,
      tipo: 'adelanto',
      monto: 200,
      fechaPago: daysAgo(5),
      nroOperacion: 'BCP-441029',
      observacion: 'Transferencia BCP verificada'
    }
  });

  await prisma.penalidad.create({
    data: {
      contratoId: ct3.id,
      concepto: 'Retraso en devolución (3 horas)',
      monto: 45,
      fechaRegistro: new Date(),
      estado: 'PENDIENTE',
      usuarioId: operador.id,
      observacion: 'Acordado con representante de la empresa'
    }
  });

  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0005',
      contratoId: ct3.id,
      metodoPagoId: metodosMap['tarjeta'],
      usuarioId: operador.id,
      tipo: 'adelanto',
      monto: 200,
      fechaPago: new Date(),
      nroOperacion: 'POS-771234',
      observacion: 'Pago con tarjeta Visa en local'
    }
  });

  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0006',
      contratoId: ct3.id,
      metodoPagoId: metodosMap['billetera_digital'],
      usuarioId: operador.id,
      tipo: 'saldo',
      monto: 100,
      fechaPago: new Date(),
      nroOperacion: 'PL-552910',
      observacion: 'Abono Plin del día'
    }
  });

  await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0007',
      contratoId: ct4.id,
      metodoPagoId: metodosMap['transferencia'],
      usuarioId: admin.id,
      tipo: 'adelanto',
      monto: 560,
      fechaPago: daysAgo(9),
      nroOperacion: 'BCP-310982',
      observacion: 'Pago total por adelantado'
    }
  });

  const pagoGarantiaCt4 = await prisma.pago.create({
    data: {
      codigoConstancia: 'CP-0008',
      contratoId: ct4.id,
      metodoPagoId: metodosMap['efectivo'],
      usuarioId: operador.id,
      tipo: 'garantia',
      monto: 300,
      fechaPago: daysAgo(9),
      observacion: 'Depósito de garantía Hilux 4x4'
    }
  });

  await prisma.garantia.create({
    data: {
      contratoId: ct4.id,
      pagoId: pagoGarantiaCt4.id,
      monto: 300,
      estado: 'DEVUELTA',
      fechaRetencion: daysAgo(9),
      usuarioRetencionId: operador.id,
      fechaDevolucion: daysAgo(7),
      usuarioDevolucionId: admin.id,
      observacionDevolucion: 'Vehículo entregado en óptimas condiciones'
    }
  });

  // 7. Bitacora inicial (RF-13)
  await prisma.bitacora.createMany({
    data: [
      {
        usuarioId: admin.id,
        accion: 'INICIALIZACION_SISTEMA',
        entidad: 'Sistema',
        entidadId: 'seed',
        detalle: JSON.stringify({ mensaje: 'Carga inicial de catálogo, flota y contratos base de Ruta Sur.' }),
        ip: '127.0.0.1'
      },
      {
        usuarioId: operador.id,
        accion: 'REGISTRO_PAGO',
        entidad: 'Pago',
        entidadId: 'CP-0003',
        detalle: JSON.stringify({ contrato: 'CT-0001', monto: 150, metodo: 'Efectivo', tipo: 'saldo' }),
        ip: '127.0.0.1'
      },
      {
        usuarioId: admin.id,
        accion: 'DEVOLUCION_GARANTIA',
        entidad: 'Garantia',
        entidadId: 'CT-0004',
        detalle: JSON.stringify({ contrato: 'CT-0004', monto: 300, estado: 'DEVUELTA' }),
        ip: '127.0.0.1'
      }
    ]
  });

  console.log('Siembra completada correctamente:');
  console.log(`  Administrador: admin (${admin.nombreCompleto})`);
  console.log(`  Operador:      recepcion (${operador.nombreCompleto})`);
  console.log('  Vehículos: 6 | Clientes: 5 | Contratos: 4 | Pagos: 8');
}

main()
  .catch((err) => {
    console.error('Error al sembrar la base de datos:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
