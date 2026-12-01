import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { env } from '../config/env.js';
import { formatDatePE, formatDateTimePE, toLimaDateString } from '../utils/date.js';
import { formatSoles } from '../utils/money.js';
import { reporteService, type FiltroReporteIngresos } from './reporte.service.js';

export class ExportService {
  /**
   * RF-15: Exportar reportes de ingresos y saldos pendientes a Excel (.xlsx).
   */
  async exportarExcel(filtro: FiltroReporteIngresos): Promise<{ buffer: Buffer; filename: string }> {
    const [ingresos, saldos] = await Promise.all([
      reporteService.reporteIngresos(filtro),
      reporteService.saldosPendientes({ clienteId: filtro.clienteId })
    ]);

    const workbook = new ExcelJS.Workbook();
    workbook.creator = env.BUSINESS_NAME;
    workbook.created = new Date();

    // Hoja 1: Ingresos del periodo
    const wsIngresos = workbook.addWorksheet('Ingresos del Período');
    wsIngresos.columns = [
      { header: 'Constancia', key: 'constancia', width: 14 },
      { header: 'Fecha y hora', key: 'fecha', width: 18 },
      { header: 'Contrato', key: 'contrato', width: 12 },
      { header: 'Cliente', key: 'cliente', width: 30 },
      { header: 'Tipo', key: 'tipo', width: 14 },
      { header: 'Método', key: 'metodo', width: 18 },
      { header: 'N.° Operación', key: 'operacion', width: 18 },
      { header: 'Monto (S/)', key: 'monto', width: 15 },
      { header: 'Usuario', key: 'usuario', width: 24 }
    ];

    wsIngresos.insertRow(1, [`${env.BUSINESS_NAME} — Reporte de Ingresos Vigentes`]);
    wsIngresos.insertRow(2, [
      `Período: ${filtro.desde || 'Inicio'} a ${filtro.hasta || 'Hoy'} · Generado: ${formatDateTimePE(new Date())}`
    ]);
    wsIngresos.insertRow(3, []);
    wsIngresos.getRow(1).font = { bold: true, size: 14 };
    wsIngresos.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsIngresos.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };

    for (const p of ingresos.pagos) {
      wsIngresos.addRow({
        constancia: p.codigoConstancia,
        fecha: formatDateTimePE(new Date(p.fechaPago)),
        contrato: p.contratoCodigo,
        cliente: p.clienteNombre,
        tipo: p.tipo,
        metodo: p.metodoNombre,
        operacion: p.nroOperacion || '—',
        monto: p.monto,
        usuario: p.usuarioNombre
      });
    }

    const totalRow = wsIngresos.addRow({
      constancia: 'TOTAL',
      cliente: `Alquiler/Penalidades: ${formatSoles(ingresos.totalAlquilerYPenalidades)} · Garantías: ${formatSoles(ingresos.totalGarantiasRecibidas)}`,
      monto: ingresos.totalIngresos
    });
    totalRow.font = { bold: true };
    wsIngresos.getColumn('monto').numFmt = '"S/ "#,##0.00';

    // AUD-14: Resumen por método alineado en columnas anchas (Cliente, Tipo, Monto) sin truncar encabezados
    wsIngresos.addRow([]);
    const resHead = wsIngresos.addRow({
      cliente: 'Resumen por método de pago',
      tipo: 'Pagos',
      monto: 'Subtotal'
    });
    resHead.font = { bold: true };
    for (const m of ingresos.totalesPorMetodo) {
      const r = wsIngresos.addRow({
        cliente: m.nombre,
        tipo: m.cantidad,
        monto: m.total
      });
      r.getCell('monto').numFmt = '"S/ "#,##0.00';
    }

    // Hoja 2: Saldos pendientes (RF-16)
    const wsSaldos = workbook.addWorksheet('Saldos Pendientes');
    wsSaldos.columns = [
      { header: 'Contrato', key: 'contrato', width: 12 },
      { header: 'Cliente', key: 'cliente', width: 30 },
      { header: 'Documento', key: 'documento', width: 18 },
      { header: 'Vehículo', key: 'vehiculo', width: 26 },
      { header: 'Total exigible (S/)', key: 'total', width: 18 },
      { header: 'Pagado (S/)', key: 'pagado', width: 15 },
      { header: 'Saldo pendiente (S/)', key: 'saldo', width: 20 },
      { header: 'Días deuda', key: 'dias', width: 14 }
    ];

    wsSaldos.insertRow(1, [`${env.BUSINESS_NAME} — Clientes y Contratos con Saldo Pendiente`]);
    wsSaldos.insertRow(2, [`Fecha de corte: ${formatDateTimePE(new Date())}`]);
    wsSaldos.insertRow(3, []);
    wsSaldos.getRow(1).font = { bold: true, size: 14 };
    wsSaldos.getRow(4).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    wsSaldos.getRow(4).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };

    for (const s of saldos.items) {
      wsSaldos.addRow({
        contrato: s.contratoCodigo,
        cliente: s.clienteNombre,
        documento: s.clienteDocumento,
        vehiculo: s.vehiculo,
        total: s.totalExigible,
        pagado: s.totalPagado,
        saldo: s.saldoPendiente,
        dias: s.diasAntiguedadDeuda
      });
    }

    const totalSaldosRow = wsSaldos.addRow({
      contrato: 'TOTAL',
      saldo: saldos.totalPorCobrar
    });
    totalSaldosRow.font = { bold: true };
    wsSaldos.getColumn('total').numFmt = '"S/ "#,##0.00';
    wsSaldos.getColumn('pagado').numFmt = '"S/ "#,##0.00';
    wsSaldos.getColumn('saldo').numFmt = '"S/ "#,##0.00';

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    const fechaTag = toLimaDateString();
    return {
      buffer: Buffer.from(arrayBuffer),
      filename: `RutaPagos_Reporte_${fechaTag}.xlsx`
    };
  }

  /**
   * RF-15: Exportar reportes de ingresos y saldos pendientes a PDF.
   */
  async exportarPdf(filtro: FiltroReporteIngresos): Promise<{ buffer: Buffer; filename: string }> {
    const [ingresos, saldos] = await Promise.all([
      reporteService.reporteIngresos(filtro),
      reporteService.saldosPendientes({ clienteId: filtro.clienteId })
    ]);

    const buffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Cabecera
      doc.rect(0, 0, doc.page.width, 76).fill('#1e293b');
      doc
        .fillColor('#f8fafc')
        .font('Helvetica-Bold')
        .fontSize(17)
        .text(`${env.BUSINESS_NAME} — Reporte de Ingresos y Saldos`, 40, 22);
      doc
        .fillColor('#cbd5e1')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `Período: ${filtro.desde || 'Todos'} a ${filtro.hasta || 'Hoy'} · Emitido: ${formatDateTimePE(new Date())}`,
          40,
          46
        );

      let y = 94;

      // KPIs resumen
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11).text('Resumen del período', 40, y);
      y += 16;
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#334155')
        .text(
          `Total cobrado vigente: ${formatSoles(ingresos.totalIngresos)} (${ingresos.cantidadPagos} pagos) — Alquiler y penalidades: ${formatSoles(ingresos.totalAlquilerYPenalidades)} | Garantías recibidas: ${formatSoles(ingresos.totalGarantiasRecibidas)}`,
          40,
          y
        );
      y += 15;
      doc.text(
        `Saldo total por cobrar: ${formatSoles(saldos.totalPorCobrar)} (${saldos.cantidadContratosConSaldo} contratos con deuda)`,
        40,
        y
      );
      y += 20;

      // Consolidado por método
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11).text('Ingresos por método de pago', 40, y);
      y += 16;
      for (const m of ingresos.totalesPorMetodo) {
        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor('#334155')
          .text(`${m.nombre} (${m.cantidad} pagos)`, 48, y, { width: 280 });
        doc
          .font('Helvetica-Bold')
          .fillColor('#0f172a')
          .text(formatSoles(m.total), 360, y, { width: 190, align: 'right' });
        y += 15;
      }
      y += 12;

      // Tabla de clientes con saldo pendiente (RF-16)
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11).text('Clientes con saldo pendiente', 40, y);
      y += 16;

      doc.rect(40, y, 515, 20).fill('#e2e8f0');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8.5);
      doc.text('Cliente', 46, y + 6, { width: 170 });
      doc.text('Contrato', 220, y + 6, { width: 65 });
      doc.text('Total', 290, y + 6, { width: 70, align: 'right' });
      doc.text('Pagado', 365, y + 6, { width: 70, align: 'right' });
      doc.text('Saldo', 440, y + 6, { width: 70, align: 'right' });
      doc.text('Días', 515, y + 6, { width: 35, align: 'right' });
      y += 24;

      if (saldos.items.length === 0) {
        doc.fillColor('#475569').font('Helvetica').fontSize(9).text('No existen contratos con saldo pendiente.', 46, y);
        y += 18;
      } else {
        for (const s of saldos.items) {
          if (y > 760) {
            doc.addPage();
            y = 48;
          }
          doc.fillColor('#0f172a').font('Helvetica').fontSize(8.5);
          doc.text(s.clienteNombre, 46, y, { width: 170, ellipsis: true });
          doc.text(s.contratoCodigo, 220, y, { width: 65 });
          doc.text(formatSoles(s.totalExigible), 290, y, { width: 70, align: 'right' });
          doc.text(formatSoles(s.totalPagado), 365, y, { width: 70, align: 'right' });
          doc.font('Helvetica-Bold').fillColor('#b91c1c').text(formatSoles(s.saldoPendiente), 440, y, { width: 70, align: 'right' });
          doc.font('Helvetica').fillColor('#0f172a').text(`${s.diasAntiguedadDeuda} d`, 515, y, { width: 35, align: 'right' });
          y += 17;
        }
      }

      y += 14;
      if (y > 700) {
        doc.addPage();
        y = 48;
      }

      // Tabla de detalle de pagos vigentes
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11).text('Detalle de ingresos vigentes del período', 40, y);
      y += 16;

      doc.rect(40, y, 515, 20).fill('#e2e8f0');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8.5);
      doc.text('Fecha', 46, y + 6, { width: 65 });
      doc.text('Contrato', 114, y + 6, { width: 55 });
      doc.text('Cliente', 172, y + 6, { width: 140 });
      doc.text('Tipo / Método', 316, y + 6, { width: 115 });
      doc.text('N.° Op.', 434, y + 6, { width: 55 });
      doc.text('Monto', 490, y + 6, { width: 60, align: 'right' });
      y += 24;

      if (ingresos.pagos.length === 0) {
        doc.fillColor('#475569').font('Helvetica').fontSize(9).text('No se registraron ingresos en el período seleccionado.', 46, y);
      } else {
        for (const p of ingresos.pagos) {
          if (y > 760) {
            doc.addPage();
            y = 48;
          }
          doc.fillColor('#0f172a').font('Helvetica').fontSize(8.5);
          doc.text(formatDatePE(new Date(p.fechaPago)), 46, y, { width: 65 });
          doc.text(p.contratoCodigo, 114, y, { width: 55 });
          doc.text(p.clienteNombre, 172, y, { width: 140, ellipsis: true });
          doc.text(`${p.tipo} · ${p.metodoNombre}`, 316, y, { width: 115, ellipsis: true });
          doc.text(p.nroOperacion || '—', 434, y, { width: 55, ellipsis: true });
          doc.font('Helvetica-Bold').text(formatSoles(p.monto), 490, y, { width: 60, align: 'right' });
          y += 16;
        }
      }

      doc.end();
    });

    const fechaTag = toLimaDateString();
    return {
      buffer,
      filename: `RutaPagos_Reporte_${fechaTag}.pdf`
    };
  }
}

export const exportService = new ExportService();
