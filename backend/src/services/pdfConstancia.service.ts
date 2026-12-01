import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { calcularResumenFinanciero } from '../domain/saldoCalculator.js';
import { AppError } from '../errors/AppError.js';
import { pagoRepository } from '../repositories/pago.repository.js';
import { formatDatePE, formatDateTimePE } from '../utils/date.js';
import { formatSoles } from '../utils/money.js';

const TIPO_LABELS: Record<string, string> = {
  adelanto: 'Adelanto de alquiler',
  saldo: 'Pago de saldo',
  garantia: 'Depósito de garantía (en custodia)',
  penalidad: 'Penalidad / cobro adicional'
};

export class PdfConstanciaService {
  async generarConstanciaPago(pagoId: number): Promise<{ buffer: Buffer; filename: string }> {
    const pago = await pagoRepository.findById(pagoId);
    if (!pago) {
      throw new AppError('Pago no encontrado para generar constancia.', 404, 'NOT_FOUND');
    }

    const resumen = calcularResumenFinanciero({
      montoAlquiler: pago.contrato.montoAlquiler,
      fechaInicio: pago.contrato.fechaInicio,
      pagos: pago.contrato.pagos,
      penalidades: pago.contrato.penalidades,
      garantias: pago.contrato.garantias
    });

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Encabezado corporativo
      doc.rect(0, 0, doc.page.width, 96).fill('#1e293b');
      doc
        .fillColor('#f8fafc')
        .font('Helvetica-Bold')
        .fontSize(20)
        .text(env.BUSINESS_NAME, 48, 26);
      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#cbd5e1')
        .text(`${env.BUSINESS_ADDRESS} · ${env.BUSINESS_CITY}`, 48, 52)
        .text(`RUC: ${env.BUSINESS_RUC} · Tel: ${env.BUSINESS_PHONE}`, 48, 66);

      // Caja codigo de constancia
      doc
        .fillColor('#f8fafc')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('CONSTANCIA DE PAGO', 380, 28, { width: 165, align: 'right' })
        .fontSize(16)
        .text(pago.codigoConstancia, 380, 44, { width: 165, align: 'right' })
        .font('Helvetica')
        .fontSize(9)
        .text(`Fecha emisión: ${formatDateTimePE(new Date())}`, 380, 66, { width: 165, align: 'right' });

      let y = 116;

      if (pago.anulado) {
        doc.rect(48, y, 499, 34).fill('#fef2f2').stroke('#dc2626');
        doc
          .fillColor('#b91c1c')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(`DOCUMENTO ANULADO — Motivo: ${pago.motivoAnulacion || 'Sin detalle'}`, 58, y + 11);
        y += 48;
      }

      // Seccion Cliente y Contrato
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12).text('Datos del cliente y contrato', 48, y);
      y += 20;
      doc.moveTo(48, y).lineTo(547, y).strokeColor('#cbd5e1').lineWidth(1).stroke();
      y += 12;

      const drawPair = (
        label: string,
        value: string,
        xPos: number,
        yPos: number,
        labelW = 110,
        valueW = 155,
        maxH = 16
      ) => {
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(10).text(label, xPos, yPos, { width: labelW });
        doc
          .fillColor('#0f172a')
          .font('Helvetica')
          .fontSize(10)
          .text(value, xPos + labelW, yPos, { width: valueW, height: maxH, ellipsis: true });
      };

      drawPair('Cliente:', pago.contrato.cliente.nombresCompletos, 48, y, 90);
      drawPair('Contrato:', pago.contrato.codigo, 320, y, 80);
      y += 18;
      drawPair(
        `${pago.contrato.cliente.tipoDocumento}:`,
        pago.contrato.cliente.nroDocumento,
        48,
        y,
        90
      );
      drawPair(
        'Vehículo:',
        `${pago.contrato.vehiculo.placa} · ${pago.contrato.vehiculo.marca} ${pago.contrato.vehiculo.modelo}`,
        320,
        y,
        80
      );
      y += 18;
      drawPair('Teléfono:', pago.contrato.cliente.telefono, 48, y, 90);
      drawPair(
        'Vigencia:',
        `${formatDatePE(pago.contrato.fechaInicio)} al ${formatDatePE(pago.contrato.fechaFin)} (${pago.contrato.dias} d)`,
        320,
        y,
        80
      );
      y += 30;

      // Detalle del pago
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12).text('Detalle del pago registrado', 48, y);
      y += 20;
      doc.rect(48, y, 499, 118).fill('#f8fafc').stroke('#cbd5e1');

      const innerY = y + 14;
      drawPair('Concepto / Tipo:', TIPO_LABELS[pago.tipo] || pago.tipo, 64, innerY, 120, 170, 16);
      drawPair('Método de pago:', pago.metodoPago.nombre, 64, innerY + 20, 120, 170, 16);
      drawPair('N.° de operación:', pago.nroOperacion || 'No aplica (Efectivo)', 64, innerY + 40, 120, 170, 16);
      drawPair('Fecha y hora:', formatDateTimePE(pago.fechaPago), 64, innerY + 60, 120, 170, 16);
      // AUD-13: acotar altura/ancho de observación larga para evitar desborde fuera del recuadro
      drawPair('Observación:', pago.observacion || '—', 64, innerY + 80, 120, 170, 26);

      // Caja de monto destacado
      doc.rect(365, y + 18, 166, 76).fill('#1d4ed8');
      doc
        .fillColor('#dbeafe')
        .font('Helvetica')
        .fontSize(10)
        .text('Monto recibido', 375, y + 30, { width: 146, align: 'center' })
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(22)
        .text(formatSoles(pago.monto), 375, y + 48, { width: 146, align: 'center' });

      y += 138;

      // Resumen financiero del contrato (RF-03 exige saldo pendiente)
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(12).text('Estado financiero del contrato', 48, y);
      y += 20;

      const rows: Array<[string, string, boolean]> = [
        ['Total base del alquiler', formatSoles(resumen.montoAlquiler), false],
        ['Penalidades / cobros adicionales', formatSoles(resumen.totalPenalidades), false],
        ['Total exigible del contrato', formatSoles(resumen.totalExigible), true],
        ['Total pagado vigente (alquiler y penalidades)', formatSoles(resumen.totalPagado), false],
        ['Saldo pendiente actual', formatSoles(resumen.saldoPendiente), true],
        ['Garantía en custodia (retenida)', formatSoles(resumen.garantiaRetenida), false]
      ];

      for (const [label, value, highlight] of rows) {
        if (highlight) {
          doc.rect(48, y - 4, 499, 22).fill('#eff6ff');
        }
        doc
          .fillColor(highlight ? '#1e3a8a' : '#334155')
          .font(highlight ? 'Helvetica-Bold' : 'Helvetica')
          .fontSize(10.5)
          .text(label, 58, y, { width: 320 });
        doc
          .fillColor(highlight ? '#1e3a8a' : '#0f172a')
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .text(value, 390, y, { width: 147, align: 'right' });
        y += 24;
      }

      y += 24;
      doc.moveTo(48, y).lineTo(547, y).strokeColor('#cbd5e1').stroke();
      y += 14;

      // Usuario emisor (RF-03)
      doc
        .fillColor('#334155')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Emitido por: ${pago.usuario.nombreCompleto} (${pago.usuario.username})`, 48, y);
      doc
        .fillColor('#64748b')
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          'Esta constancia acredita el registro del pago en el sistema RutaPagos de Ruta Sur Alquiler de Autos. Los datos personales del titular son tratados confidencialmente conforme a la Ley N.° 29733.',
          48,
          y + 20,
          { width: 499 }
        );

      doc.end();
    });

    return {
      buffer,
      filename: `Constancia_${pago.codigoConstancia}_${pago.contrato.codigo}.pdf`
    };
  }
}

export const pdfConstanciaService = new PdfConstanciaService();
