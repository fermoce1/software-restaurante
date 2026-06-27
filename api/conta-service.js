/**
 * Sanmy Conta — módulo contable para contadores (Costa Rica)
 * MVP: empresas cliente, plan de cuentas, asientos, mayor
 */

const PLAN_CUENTAS_BASE = [
  { codigo: '1', nombre: 'ACTIVO', tipo: 'activo', nivel: 1, acepta_movimiento: 0 },
  { codigo: '1.1', nombre: 'Activo corriente', tipo: 'activo', nivel: 2, acepta_movimiento: 0, padre: '1' },
  { codigo: '1.1.01', nombre: 'Caja general', tipo: 'activo', nivel: 3, acepta_movimiento: 1, padre: '1.1' },
  { codigo: '1.1.02', nombre: 'Bancos', tipo: 'activo', nivel: 3, acepta_movimiento: 1, padre: '1.1' },
  { codigo: '1.1.03', nombre: 'Cuentas por cobrar', tipo: 'activo', nivel: 3, acepta_movimiento: 1, padre: '1.1' },
  { codigo: '1.1.04', nombre: 'IVA deducible', tipo: 'activo', nivel: 3, acepta_movimiento: 1, padre: '1.1' },
  { codigo: '1.2', nombre: 'Activo no corriente', tipo: 'activo', nivel: 2, acepta_movimiento: 0, padre: '1' },
  { codigo: '1.2.01', nombre: 'Mobiliario y equipo', tipo: 'activo', nivel: 3, acepta_movimiento: 1, padre: '1.2' },
  { codigo: '2', nombre: 'PASIVO', tipo: 'pasivo', nivel: 1, acepta_movimiento: 0 },
  { codigo: '2.1', nombre: 'Pasivo corriente', tipo: 'pasivo', nivel: 2, acepta_movimiento: 0, padre: '2' },
  { codigo: '2.1.01', nombre: 'Cuentas por pagar', tipo: 'pasivo', nivel: 3, acepta_movimiento: 1, padre: '2.1' },
  { codigo: '2.1.02', nombre: 'IVA por pagar', tipo: 'pasivo', nivel: 3, acepta_movimiento: 1, padre: '2.1' },
  { codigo: '2.1.03', nombre: 'Retenciones por pagar', tipo: 'pasivo', nivel: 3, acepta_movimiento: 1, padre: '2.1' },
  { codigo: '3', nombre: 'PATRIMONIO', tipo: 'patrimonio', nivel: 1, acepta_movimiento: 0 },
  { codigo: '3.1', nombre: 'Capital', tipo: 'patrimonio', nivel: 2, acepta_movimiento: 1, padre: '3' },
  { codigo: '3.2', nombre: 'Utilidades acumuladas', tipo: 'patrimonio', nivel: 2, acepta_movimiento: 1, padre: '3' },
  { codigo: '4', nombre: 'INGRESOS', tipo: 'ingreso', nivel: 1, acepta_movimiento: 0 },
  { codigo: '4.1', nombre: 'Ingresos operativos', tipo: 'ingreso', nivel: 2, acepta_movimiento: 0, padre: '4' },
  { codigo: '4.1.01', nombre: 'Ventas gravadas', tipo: 'ingreso', nivel: 3, acepta_movimiento: 1, padre: '4.1' },
  { codigo: '4.1.02', nombre: 'Ventas exentas', tipo: 'ingreso', nivel: 3, acepta_movimiento: 1, padre: '4.1' },
  { codigo: '5', nombre: 'GASTOS', tipo: 'gasto', nivel: 1, acepta_movimiento: 0 },
  { codigo: '5.1', nombre: 'Gastos de operación', tipo: 'gasto', nivel: 2, acepta_movimiento: 0, padre: '5' },
  { codigo: '5.1.01', nombre: 'Salarios', tipo: 'gasto', nivel: 3, acepta_movimiento: 1, padre: '5.1' },
  { codigo: '5.1.02', nombre: 'Servicios públicos', tipo: 'gasto', nivel: 3, acepta_movimiento: 1, padre: '5.1' },
  { codigo: '5.1.03', nombre: 'Alquiler', tipo: 'gasto', nivel: 3, acepta_movimiento: 1, padre: '5.1' },
  { codigo: '5.1.04', nombre: 'Combustible y transporte', tipo: 'gasto', nivel: 3, acepta_movimiento: 1, padre: '5.1' },
  { codigo: '5.1.05', nombre: 'Compras mercadería', tipo: 'gasto', nivel: 3, acepta_movimiento: 1, padre: '5.1' }
];

const TARIFA_IVA = 0.13;

const CATEGORIAS_GASTO = {
  servicios: '5.1.02',
  salarios: '5.1.01',
  alquiler: '5.1.03',
  combustible: '5.1.04',
  otros: '5.1.02'
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function idCuenta(db, empresaId, codigo) {
  const row = db
    .prepare('SELECT id FROM conta_cuentas WHERE empresa_id = ? AND codigo = ? AND acepta_movimiento = 1')
    .get(empresaId, codigo);
  if (!row) throw new Error('Cuenta no disponible: ' + codigo);
  return row.id;
}

function lineaAsiento(cuentaId, debe, haber, detalle) {
  return {
    cuenta_id: cuentaId,
    debe: round2(debe),
    haber: round2(haber),
    detalle: detalle || null
  };
}

function seedPlanCuentas(db, empresaId) {
  const insert = db.prepare(
    `INSERT INTO conta_cuentas (empresa_id, codigo, nombre, tipo, nivel, padre_codigo, acepta_movimiento)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  PLAN_CUENTAS_BASE.forEach(function (c) {
    insert.run(
      empresaId,
      c.codigo,
      c.nombre,
      c.tipo,
      c.nivel,
      c.padre || null,
      c.acepta_movimiento ? 1 : 0
    );
  });
}

function listarEmpresas(db) {
  return db
    .prepare(
      `SELECT e.*,
              (SELECT COUNT(*) FROM conta_operaciones o WHERE o.empresa_id = e.id) AS num_movimientos
       FROM conta_empresas e
       WHERE e.activa = 1
       ORDER BY e.nombre`
    )
    .all();
}

function crearEmpresa(db, datos) {
  const nombre = String(datos.nombre || '').trim();
  if (!nombre) throw new Error('El nombre de la empresa es obligatorio');

  const result = db
    .prepare(
      `INSERT INTO conta_empresas
       (nombre, cedula_juridica, nombre_comercial, actividad_economica, regimen, email, telefono, direccion)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nombre,
      String(datos.cedula_juridica || '').trim() || null,
      String(datos.nombre_comercial || '').trim() || null,
      String(datos.actividad_economica || '').trim() || null,
      ['tradicional', 'simplificado'].includes(datos.regimen) ? datos.regimen : 'tradicional',
      String(datos.email || '').trim() || null,
      String(datos.telefono || '').trim() || null,
      String(datos.direccion || '').trim() || null
    );

  const empresaId = result.lastInsertRowid;
  seedPlanCuentas(db, empresaId);
  return obtenerEmpresa(db, empresaId);
}

function ensureCuentasExtras(db, empresaId) {
  const extras = [
    { codigo: '1.1.04', nombre: 'IVA deducible', tipo: 'activo', nivel: 3, padre: '1.1' },
    { codigo: '5.1.05', nombre: 'Compras mercadería', tipo: 'gasto', nivel: 3, padre: '5.1' }
  ];
  const insert = db.prepare(
    `INSERT OR IGNORE INTO conta_cuentas (empresa_id, codigo, nombre, tipo, nivel, padre_codigo, acepta_movimiento)
     VALUES (?, ?, ?, ?, ?, ?, 1)`
  );
  extras.forEach(function (c) {
    insert.run(empresaId, c.codigo, c.nombre, c.tipo, c.nivel, c.padre);
  });
}

function obtenerEmpresa(db, id) {
  return db.prepare('SELECT * FROM conta_empresas WHERE id = ? AND activa = 1').get(id);
}

function listarCuentas(db, empresaId) {
  return db
    .prepare(
      `SELECT * FROM conta_cuentas
       WHERE empresa_id = ? AND activa = 1
       ORDER BY codigo`
    )
    .all(empresaId);
}

function siguienteNumeroAsiento(db, empresaId) {
  const row = db
    .prepare('SELECT COALESCE(MAX(numero), 0) AS n FROM conta_asientos WHERE empresa_id = ?')
    .get(empresaId);
  return (row.n || 0) + 1;
}

function crearAsiento(db, empresaId, datos) {
  const empresa = obtenerEmpresa(db, empresaId);
  if (!empresa) throw new Error('Empresa no encontrada');

  const lineas = Array.isArray(datos.lineas) ? datos.lineas : [];
  if (lineas.length < 2) throw new Error('El asiento requiere al menos 2 líneas');

  let totalDebe = 0;
  let totalHaber = 0;
  lineas.forEach(function (l) {
    totalDebe += Number(l.debe) || 0;
    totalHaber += Number(l.haber) || 0;
  });
  totalDebe = Math.round(totalDebe * 100) / 100;
  totalHaber = Math.round(totalHaber * 100) / 100;
  if (Math.abs(totalDebe - totalHaber) > 0.009) {
    throw new Error('El asiento no cuadra: debe ' + totalDebe + ' ≠ haber ' + totalHaber);
  }
  if (totalDebe <= 0) throw new Error('El monto del asiento debe ser mayor a cero');

  const fecha = String(datos.fecha || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const concepto = String(datos.concepto || '').trim();
  if (!concepto) throw new Error('El concepto es obligatorio');

  const partes = fecha.split('-');
  const anio = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10);
  const numero = siguienteNumeroAsiento(db, empresaId);
  const tipo = ['diario', 'ingreso', 'egreso', 'apertura', 'cierre'].includes(datos.tipo)
    ? datos.tipo
    : 'diario';

  const insertAsiento = db.prepare(
    `INSERT INTO conta_asientos
     (empresa_id, numero, fecha, concepto, tipo, periodo_mes, periodo_anio, usuario_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertLinea = db.prepare(
    `INSERT INTO conta_asiento_lineas (asiento_id, cuenta_id, debe, haber, detalle)
     VALUES (?, ?, ?, ?, ?)`
  );

  db.exec('BEGIN');
  let asientoId;
  try {
    const r = insertAsiento.run(
      empresaId,
      numero,
      fecha,
      concepto,
      tipo,
      mes,
      anio,
      datos.usuario_id ? Number(datos.usuario_id) : null
    );
    asientoId = r.lastInsertRowid;
    lineas.forEach(function (l) {
      const cuentaId = Number(l.cuenta_id);
      if (!cuentaId) throw new Error('Cuenta inválida en línea');
      const cuenta = db
        .prepare('SELECT id FROM conta_cuentas WHERE id = ? AND empresa_id = ? AND acepta_movimiento = 1')
        .get(cuentaId, empresaId);
      if (!cuenta) throw new Error('Cuenta no válida para movimientos');
      insertLinea.run(
        asientoId,
        cuentaId,
        Number(l.debe) || 0,
        Number(l.haber) || 0,
        String(l.detalle || '').trim() || null
      );
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return obtenerAsiento(db, asientoId);
}

function obtenerAsiento(db, asientoId) {
  const asiento = db.prepare('SELECT * FROM conta_asientos WHERE id = ?').get(asientoId);
  if (!asiento) return null;
  const lineas = db
    .prepare(
      `SELECT l.*, c.codigo AS cuenta_codigo, c.nombre AS cuenta_nombre
       FROM conta_asiento_lineas l
       JOIN conta_cuentas c ON c.id = l.cuenta_id
       WHERE l.asiento_id = ?
       ORDER BY l.id`
    )
    .all(asientoId);
  return { asiento, lineas };
}

function listarAsientos(db, empresaId, query) {
  const mes = query.mes ? parseInt(query.mes, 10) : null;
  const anio = query.anio ? parseInt(query.anio, 10) : null;
  let sql = `SELECT a.*,
                    (SELECT COALESCE(SUM(debe),0) FROM conta_asiento_lineas WHERE asiento_id = a.id) AS total
             FROM conta_asientos a
             WHERE a.empresa_id = ?`;
  const params = [empresaId];
  if (anio) {
    sql += ' AND a.periodo_anio = ?';
    params.push(anio);
  }
  if (mes) {
    sql += ' AND a.periodo_mes = ?';
    params.push(mes);
  }
  sql += ' ORDER BY a.fecha DESC, a.numero DESC LIMIT 200';
  return db.prepare(sql).all(...params);
}

function libroMayor(db, empresaId, query) {
  const cuentaId = query.cuenta_id ? Number(query.cuenta_id) : null;
  const desde = (query.desde || '').slice(0, 10);
  const hasta = (query.hasta || new Date().toISOString().slice(0, 10)).slice(0, 10);

  let sql = `
    SELECT a.fecha, a.numero, a.concepto, l.debe, l.haber, l.detalle,
           c.codigo AS cuenta_codigo, c.nombre AS cuenta_nombre, c.tipo AS cuenta_tipo
    FROM conta_asiento_lineas l
    JOIN conta_asientos a ON a.id = l.asiento_id
    JOIN conta_cuentas c ON c.id = l.cuenta_id
    WHERE a.empresa_id = ? AND date(a.fecha) >= date(?) AND date(a.fecha) <= date(?)`;
  const params = [empresaId, desde, hasta];
  if (cuentaId) {
    sql += ' AND l.cuenta_id = ?';
    params.push(cuentaId);
  }
  sql += ' ORDER BY a.fecha, a.numero, l.id';
  const movimientos = db.prepare(sql).all(...params);

  let saldo = 0;
  const filas = movimientos.map(function (m) {
    saldo += (Number(m.debe) || 0) - (Number(m.haber) || 0);
    return { ...m, saldo: Math.round(saldo * 100) / 100 };
  });

  return { desde, hasta, filas, saldo_final: Math.round(saldo * 100) / 100 };
}

function balanceComprobacion(db, empresaId, query) {
  const hasta = (query.hasta || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const rows = db
    .prepare(
      `SELECT c.id, c.codigo, c.nombre, c.tipo,
              COALESCE(SUM(l.debe), 0) AS debe,
              COALESCE(SUM(l.haber), 0) AS haber
       FROM conta_cuentas c
       LEFT JOIN conta_asiento_lineas l ON l.cuenta_id = c.id
       LEFT JOIN conta_asientos a ON a.id = l.asiento_id AND date(a.fecha) <= date(?)
       WHERE c.empresa_id = ? AND c.acepta_movimiento = 1 AND c.activa = 1
       GROUP BY c.id
       HAVING debe > 0 OR haber > 0
       ORDER BY c.codigo`
    )
    .all(hasta, empresaId);

  const filas = rows.map(function (r) {
    const saldo = Math.round((r.debe - r.haber) * 100) / 100;
    return { ...r, saldo };
  });

  const totDebe = filas.reduce(function (s, f) { return s + (f.saldo > 0 ? f.saldo : 0); }, 0);
  const totHaber = filas.reduce(function (s, f) { return s + (f.saldo < 0 ? -f.saldo : 0); }, 0);

  return {
    hasta,
    filas,
    total_debe: Math.round(totDebe * 100) / 100,
    total_haber: Math.round(totHaber * 100) / 100
  };
}

function resumenDashboard(db) {
  const empresas = db.prepare('SELECT COUNT(*) AS c FROM conta_empresas WHERE activa = 1').get().c;
  const opsMes = db
    .prepare(
      `SELECT COUNT(*) AS c FROM conta_operaciones
       WHERE periodo_anio = CAST(strftime('%Y', 'now') AS INTEGER)
         AND periodo_mes = CAST(strftime('%m', 'now') AS INTEGER)`
    )
    .get().c;
  return {
    empresas,
    operaciones_mes: opsMes,
    asientos_mes: opsMes,
    modulos_futuros: ['D-104 ATV', 'D-101 renta', 'Importación Excel']
  };
}

function guardarOperacion(db, empresaId, datos) {
  ensureCuentasExtras(db, empresaId);
  const tipo = String(datos.tipo || '').toLowerCase();
  if (!['venta', 'compra', 'gasto', 'apertura'].includes(tipo)) {
    throw new Error('Tipo de operación no válido');
  }

  let result;
  if (tipo === 'venta') result = _operacionVenta(db, empresaId, datos);
  else if (tipo === 'compra') result = _operacionCompra(db, empresaId, datos);
  else if (tipo === 'gasto') result = _operacionGasto(db, empresaId, datos);
  else result = _operacionApertura(db, empresaId, datos);

  const insertOp = db.prepare(
    `INSERT INTO conta_operaciones
     (empresa_id, tipo, fecha, detalle, nombre_tercero, cedula_tercero,
      monto_exento, monto_gravado, tarifa_iva, monto_iva, total, forma_pago, medio_pago, categoria, asiento_id, periodo_mes, periodo_anio)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  insertOp.run(
    empresaId,
    tipo,
    result.fecha,
    result.detalle,
    result.nombre_tercero,
    result.cedula_tercero,
    result.monto_exento,
    result.monto_gravado,
    result.tarifa_iva,
    result.monto_iva,
    result.total,
    result.forma_pago,
    result.medio_pago,
    result.categoria,
    result.asiento_id,
    result.periodo_mes,
    result.periodo_anio
  );

  return {
    operacion_id: db.prepare('SELECT last_insert_rowid() AS id').get().id,
    ...result
  };
}

function _parseOperacionBase(datos) {
  const fecha = String(datos.fecha || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const partes = fecha.split('-');
  const exento = round2(datos.monto_exento);
  const gravado = round2(datos.monto_gravado);
  const tarifa = Number(datos.tarifa_iva) || TARIFA_IVA;
  const iva = round2(gravado * tarifa);
  return {
    fecha,
    periodo_mes: parseInt(partes[1], 10),
    periodo_anio: parseInt(partes[0], 10),
    detalle: String(datos.detalle || '').trim() || 'Sin detalle',
    nombre_tercero: String(datos.nombre_tercero || '').trim() || null,
    cedula_tercero: String(datos.cedula_tercero || '').trim() || null,
    monto_exento: exento,
    monto_gravado: gravado,
    tarifa_iva: tarifa,
    monto_iva: iva,
    total: round2(exento + gravado + iva),
    forma_pago: datos.forma_pago === 'credito' ? 'credito' : 'contado',
    medio_pago: datos.medio_pago === 'banco' ? 'banco' : 'caja',
    categoria: datos.categoria || null
  };
}

function _cuentaActivo(db, empresaId, base) {
  if (base.forma_pago === 'credito') return '1.1.03';
  return base.medio_pago === 'banco' ? '1.1.02' : '1.1.01';
}

function _cuentaPasivoActivo(db, empresaId, base) {
  if (base.forma_pago === 'credito') return '2.1.01';
  return base.medio_pago === 'banco' ? '1.1.02' : '1.1.01';
}

function _operacionVenta(db, empresaId, datos) {
  const base = _parseOperacionBase(datos);
  if (base.total <= 0) throw new Error('Indique venta exenta y/o gravada');

  const lineas = [];
  lineas.push(lineaAsiento(idCuenta(db, empresaId, _cuentaActivo(db, empresaId, base)), base.total, 0, base.detalle));
  if (base.monto_exento > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '4.1.02'), 0, base.monto_exento, 'Venta exenta'));
  }
  if (base.monto_gravado > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '4.1.01'), 0, base.monto_gravado, 'Venta gravada'));
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '2.1.02'), 0, base.monto_iva, 'IVA devengado'));
  }

  const asiento = crearAsiento(db, empresaId, {
    fecha: base.fecha,
    concepto: 'Venta: ' + base.detalle,
    tipo: 'ingreso',
    lineas
  });
  return { ...base, asiento_id: asiento.asiento.id };
}

function _operacionCompra(db, empresaId, datos) {
  const base = _parseOperacionBase(datos);
  if (base.total <= 0) throw new Error('Indique compra exenta y/o gravada');

  const lineas = [];
  if (base.monto_exento > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '5.1.05'), base.monto_exento, 0, 'Compra exenta'));
  }
  if (base.monto_gravado > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '5.1.05'), base.monto_gravado, 0, 'Compra gravada'));
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '1.1.04'), base.monto_iva, 0, 'IVA crédito'));
  }
  lineas.push(lineaAsiento(idCuenta(db, empresaId, _cuentaPasivoActivo(db, empresaId, base)), 0, base.total, base.detalle));

  const asiento = crearAsiento(db, empresaId, {
    fecha: base.fecha,
    concepto: 'Compra: ' + base.detalle,
    tipo: 'egreso',
    lineas
  });
  return { ...base, asiento_id: asiento.asiento.id };
}

function _operacionGasto(db, empresaId, datos) {
  const base = _parseOperacionBase(datos);
  if (base.total <= 0) throw new Error('Indique gasto exento y/o gravado');

  const codGasto = CATEGORIAS_GASTO[base.categoria] || CATEGORIAS_GASTO.otros;
  const lineas = [];
  if (base.monto_exento > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, codGasto), base.monto_exento, 0, 'Gasto exento'));
  }
  if (base.monto_gravado > 0) {
    lineas.push(lineaAsiento(idCuenta(db, empresaId, codGasto), base.monto_gravado, 0, 'Gasto gravado'));
    lineas.push(lineaAsiento(idCuenta(db, empresaId, '1.1.04'), base.monto_iva, 0, 'IVA crédito'));
  }
  lineas.push(lineaAsiento(idCuenta(db, empresaId, _cuentaPasivoActivo(db, empresaId, base)), 0, base.total, base.detalle));

  const asiento = crearAsiento(db, empresaId, {
    fecha: base.fecha,
    concepto: 'Gasto: ' + base.detalle,
    tipo: 'egreso',
    lineas
  });
  return { ...base, asiento_id: asiento.asiento.id, categoria: base.categoria || 'otros' };
}

function _operacionApertura(db, empresaId, datos) {
  const fecha = String(datos.fecha || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const partes = fecha.split('-');
  const caja = round2(datos.caja);
  const bancos = round2(datos.bancos);
  const capital = round2(datos.capital);
  const cxp = round2(datos.cuentas_por_pagar);
  const cxc = round2(datos.cuentas_por_cobrar);
  const activo = round2(caja + bancos + cxc);
  const pasivoPat = round2(capital + cxp);
  if (activo <= 0) throw new Error('Indique saldos de apertura (caja, bancos, etc.)');
  if (Math.abs(activo - pasivoPat) > 0.009) {
    throw new Error(
      'La apertura debe cuadrar: Activo (₡' + activo + ') = Capital + por pagar (₡' + pasivoPat + ')'
    );
  }

  const lineas = [];
  if (caja > 0) lineas.push(lineaAsiento(idCuenta(db, empresaId, '1.1.01'), caja, 0, 'Saldo inicial caja'));
  if (bancos > 0) lineas.push(lineaAsiento(idCuenta(db, empresaId, '1.1.02'), bancos, 0, 'Saldo inicial bancos'));
  if (cxc > 0) lineas.push(lineaAsiento(idCuenta(db, empresaId, '1.1.03'), cxc, 0, 'Cuentas por cobrar'));
  if (cxp > 0) lineas.push(lineaAsiento(idCuenta(db, empresaId, '2.1.01'), 0, cxp, 'Cuentas por pagar'));
  if (capital > 0) lineas.push(lineaAsiento(idCuenta(db, empresaId, '3.1'), 0, capital, 'Capital social'));

  const asiento = crearAsiento(db, empresaId, {
    fecha,
    concepto: 'Asiento de apertura',
    tipo: 'apertura',
    lineas
  });

  return {
    fecha,
    periodo_mes: parseInt(partes[1], 10),
    periodo_anio: parseInt(partes[0], 10),
    detalle: 'Apertura del ejercicio',
    nombre_tercero: null,
    cedula_tercero: null,
    monto_exento: 0,
    monto_gravado: 0,
    tarifa_iva: 0,
    monto_iva: 0,
    total: activo,
    forma_pago: null,
    medio_pago: null,
    categoria: null,
    asiento_id: asiento.asiento.id
  };
}

function listarOperaciones(db, empresaId, query) {
  const tipo = query.tipo ? String(query.tipo).toLowerCase() : null;
  const mes = query.mes ? parseInt(query.mes, 10) : null;
  const anio = query.anio ? parseInt(query.anio, 10) : null;
  let sql = 'SELECT * FROM conta_operaciones WHERE empresa_id = ?';
  const params = [empresaId];
  if (tipo) {
    sql += ' AND tipo = ?';
    params.push(tipo);
  }
  if (anio) {
    sql += ' AND periodo_anio = ?';
    params.push(anio);
  }
  if (mes) {
    sql += ' AND periodo_mes = ?';
    params.push(mes);
  }
  sql += ' ORDER BY fecha DESC, id DESC LIMIT 300';
  return db.prepare(sql).all(...params);
}

function resumenEmpresa(db, empresaId, query) {
  ensureCuentasExtras(db, empresaId);
  const anio = query.anio ? parseInt(query.anio, 10) : new Date().getFullYear();
  const mes = query.mes ? parseInt(query.mes, 10) : new Date().getMonth() + 1;

  const ops = db
    .prepare(
      `SELECT tipo,
              COALESCE(SUM(monto_exento), 0) AS exento,
              COALESCE(SUM(monto_gravado), 0) AS gravado,
              COALESCE(SUM(monto_iva), 0) AS iva,
              COALESCE(SUM(total), 0) AS total
       FROM conta_operaciones
       WHERE empresa_id = ? AND periodo_anio = ? AND periodo_mes = ?
       GROUP BY tipo`
    )
    .all(empresaId, anio, mes);

  const map = {};
  ops.forEach(function (o) {
    map[o.tipo] = o;
  });

  const ventas = map.venta || { exento: 0, gravado: 0, iva: 0, total: 0 };
  const compras = map.compra || { exento: 0, gravado: 0, iva: 0, total: 0 };
  const gastos = map.gasto || { exento: 0, gravado: 0, iva: 0, total: 0 };

  const ivaDevengado = round2(Number(ventas.iva));
  const ivaCredito = round2(Number(compras.iva) + Number(gastos.iva));
  const ivaNeto = round2(ivaDevengado - ivaCredito);

  const ingresos = round2(Number(ventas.exento) + Number(ventas.gravado));
  const egresos = round2(Number(compras.total) + Number(gastos.total));
  const utilidad = round2(ingresos - Number(compras.exento) - Number(compras.gravado) - Number(gastos.exento) - Number(gastos.gravado));

  const hasta = anio + '-' + String(mes).padStart(2, '0') + '-31';
  const balance = balanceComprobacion(db, empresaId, { hasta });

  const caja = balance.filas.find(function (f) { return f.codigo === '1.1.01'; });
  const bancos = balance.filas.find(function (f) { return f.codigo === '1.1.02'; });
  const ivaPagar = balance.filas.find(function (f) { return f.codigo === '2.1.02'; });
  const ivaDeducible = balance.filas.find(function (f) { return f.codigo === '1.1.04'; });

  return {
    periodo: { anio, mes },
    ventas: {
      exentas: round2(ventas.exento),
      gravadas: round2(ventas.gravado),
      iva_devengado: ivaDevengado,
      total_cobrado: round2(ventas.total)
    },
    compras: {
      exentas: round2(compras.exento),
      gravadas: round2(compras.gravado),
      iva_credito: round2(compras.iva),
      total: round2(compras.total)
    },
    gastos: {
      exentos: round2(gastos.exento),
      gravados: round2(gastos.gravado),
      iva_credito: round2(gastos.iva),
      total: round2(gastos.total)
    },
    d104: {
      iva_devengado: ivaDevengado,
      iva_credito_fiscal: ivaCredito,
      iva_neto_a_pagar: ivaNeto > 0 ? ivaNeto : 0,
      saldo_favor: ivaNeto < 0 ? round2(-ivaNeto) : 0
    },
    resultados: {
      ingresos,
      compras: round2(Number(compras.exento) + Number(compras.gravado)),
      gastos: round2(Number(gastos.exento) + Number(gastos.gravado)),
      utilidad_estimada: utilidad
    },
    situacion: {
      caja: caja ? round2(caja.saldo) : 0,
      bancos: bancos ? round2(bancos.saldo) : 0,
      iva_por_pagar: ivaPagar ? round2(ivaPagar.saldo < 0 ? -ivaPagar.saldo : 0) : 0,
      iva_deducible: ivaDeducible ? round2(ivaDeducible.saldo) : 0
    },
    mensaje: 'Digite ventas, compras y gastos. Sanmy Conta genera la contabilidad automáticamente.'
  };
}

module.exports = {
  listarEmpresas,
  crearEmpresa,
  obtenerEmpresa,
  listarCuentas,
  crearAsiento,
  obtenerAsiento,
  listarAsientos,
  libroMayor,
  balanceComprobacion,
  resumenDashboard,
  guardarOperacion,
  listarOperaciones,
  resumenEmpresa,
  TARIFA_IVA
};
