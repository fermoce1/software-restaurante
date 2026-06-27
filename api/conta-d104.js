/**
 * Exportación D-104 (referencia IVA Costa Rica) e importación masiva
 */
const contaService = require('./conta-service');

const MESES = [
  '', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function exportarD104(db, empresaId, query) {
  const anio = query.anio ? parseInt(query.anio, 10) : new Date().getFullYear();
  const mes = query.mes ? parseInt(query.mes, 10) : new Date().getMonth() + 1;
  const empresa = contaService.obtenerEmpresa(db, empresaId);
  if (!empresa) throw new Error('Empresa no encontrada');

  const resumen = contaService.resumenEmpresa(db, empresaId, { anio, mes });
  const operaciones = contaService.listarOperaciones(db, empresaId, { anio, mes });

  const ventas = operaciones.filter(function (o) { return o.tipo === 'venta'; });
  const compras = operaciones.filter(function (o) { return o.tipo === 'compra'; });
  const gastos = operaciones.filter(function (o) { return o.tipo === 'gasto'; });

  const periodo = String(mes).padStart(2, '0') + '-' + anio;

  return {
    encabezado: {
      formulario: 'D-104-2',
      periodo,
      periodo_texto: (MESES[mes] || '') + ' ' + anio,
      cedula: empresa.cedula_juridica || '',
      nombre: empresa.nombre,
      regimen: empresa.regimen || 'tradicional',
      generado: new Date().toISOString(),
      nota: 'Referencia Sanmy Conta para ATV (atv.hacienda.go.cr). Verifique antes de presentar.'
    },
    resumen: {
      ventas_gravadas_tarifa_13: resumen.ventas.gravadas,
      ventas_exentas: resumen.ventas.exentas,
      ventas_no_sujetas: 0,
      iva_devengado: resumen.d104.iva_devengado,
      compras_gravadas_tarifa_13: resumen.compras.gravadas,
      compras_exentas: resumen.compras.exentas,
      gastos_gravados_tarifa_13: resumen.gastos.gravados,
      gastos_exentos: resumen.gastos.exentos,
      iva_credito_fiscal: resumen.d104.iva_credito_fiscal,
      iva_neto_a_pagar: resumen.d104.iva_neto_a_pagar,
      saldo_a_favor: resumen.d104.saldo_favor
    },
    detalle: { ventas, compras, gastos },
    resumen_completo: resumen
  };
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  if (/[;"\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function buildD104Csv(data) {
  const h = data.encabezado;
  const r = data.resumen;
  const lines = [
    'SANMY CONTA - D-104 REFERENCIA IVA',
    'Formulario;' + csvCell(h.formulario),
    'Periodo;' + csvCell(h.periodo),
    'Empresa;' + csvCell(h.nombre),
    'Cedula;' + csvCell(h.cedula),
    'Regimen;' + csvCell(h.regimen),
    '',
    'SECCION;CAMPO ATV;MONTO CRC',
    'VENTAS;Ventas gravadas tarifa 13%;' + r.ventas_gravadas_tarifa_13,
    'VENTAS;Ventas exentas;' + r.ventas_exentas,
    'VENTAS;Ventas no sujetas;' + r.ventas_no_sujetas,
    'IVA;IVA devengado (13%);' + r.iva_devengado,
    'COMPRAS;Compras gravadas tarifa 13%;' + r.compras_gravadas_tarifa_13,
    'COMPRAS;Compras exentas;' + r.compras_exentas,
    'GASTOS;Gastos gravados tarifa 13%;' + r.gastos_gravados_tarifa_13,
    'GASTOS;Gastos exentos;' + r.gastos_exentos,
    'IVA;Credito fiscal;' + r.iva_credito_fiscal,
    'IVA;IVA neto a pagar;' + r.iva_neto_a_pagar,
    'IVA;Saldo a favor;' + r.saldo_a_favor,
    '',
    'NOTA;' + csvCell(h.nota)
  ];
  return '\ufeff' + lines.join('\r\n');
}

function buildD104DetalleCsv(data) {
  const cols = [
    'tipo', 'fecha', 'detalle', 'nombre_tercero', 'cedula_tercero',
    'monto_exento', 'monto_gravado', 'monto_iva', 'total', 'forma_pago', 'medio_pago', 'categoria'
  ];
  const lines = [cols.join(';')];
  ['ventas', 'compras', 'gastos'].forEach(function (grupo) {
    (data.detalle[grupo] || []).forEach(function (o) {
      lines.push(cols.map(function (c) { return csvCell(o[c]); }).join(';'));
    });
  });
  return '\ufeff' + lines.join('\r\n');
}

function importarOperaciones(db, empresaId, filas) {
  if (!Array.isArray(filas) || !filas.length) {
    throw new Error('No hay filas para importar');
  }
  const result = { importadas: 0, errores: [] };
  filas.forEach(function (fila, idx) {
    try {
      const tipo = String(fila.tipo || '').toLowerCase().trim();
      if (!['venta', 'compra', 'gasto'].includes(tipo)) {
        throw new Error('Tipo invalido (use venta, compra o gasto)');
      }
      contaService.guardarOperacion(db, empresaId, {
        tipo: tipo,
        fecha: fila.fecha,
        detalle: fila.detalle,
        nombre_tercero: fila.nombre_tercero || fila.nombre,
        cedula_tercero: fila.cedula_tercero || fila.cedula,
        monto_exento: fila.monto_exento,
        monto_gravado: fila.monto_gravado,
        forma_pago: fila.forma_pago,
        medio_pago: fila.medio_pago,
        categoria: fila.categoria
      });
      result.importadas++;
    } catch (e) {
      result.errores.push({ fila: idx + 1, error: e.message, datos: fila });
    }
  });
  return result;
}

module.exports = {
  exportarD104,
  buildD104Csv,
  buildD104DetalleCsv,
  importarOperaciones
};
