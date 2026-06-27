/**
 * Créditos y apartados — ventas a cuenta separadas del cobro de contado
 */
const {
  recalcComandaTotals,
  descontarStockPorDetalles,
  calcTotalesDesdeSubtotal,
  DETALLE_ABIERTO_SQL
} = require('../db/database');

function getClientes(db) {
  return db
    .prepare('SELECT * FROM clientes WHERE activo = 1 ORDER BY nombre')
    .all();
}

function crearCliente(db, datos) {
  const nombre = String(datos.nombre || '').trim();
  if (!nombre) return { ok: false, error: 'Nombre requerido' };
  const info = db
    .prepare(
      'INSERT INTO clientes (nombre, documento, telefono, notas) VALUES (?, ?, ?, ?)'
    )
    .run(
      nombre,
      String(datos.documento || '').trim(),
      String(datos.telefono || '').trim(),
      String(datos.notas || '').trim()
    );
  return {
    ok: true,
    cliente: db.prepare('SELECT * FROM clientes WHERE id = ?').get(info.lastInsertRowid)
  };
}

function getMetaComanda(db, comandaId) {
  return db
    .prepare(
      `SELECT c.*, m.numero AS mesa_numero, s.nombre AS salon_nombre
       FROM comandas c
       JOIN mesas m ON m.id = c.mesa_id
       JOIN salones s ON s.id = m.salon_id
       WHERE c.id = ?`
    )
    .get(comandaId);
}

function insertPago(db, datos) {
  const cols = db.prepare('PRAGMA table_info(pagos)').all();
  const hasTipo = cols.some((c) => c.name === 'tipo_pago');
  if (hasTipo) {
    return db
      .prepare(
        `INSERT INTO pagos (comanda_id, metodo_pago, monto, monto_efectivo, monto_tarjeta, usuario_id, tipo_pago, cuenta_credito_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        datos.comanda_id,
        datos.metodo_pago,
        datos.monto,
        datos.monto_efectivo || null,
        datos.monto_tarjeta || null,
        datos.usuario_id,
        datos.tipo_pago || 'contado',
        datos.cuenta_credito_id || null
      );
  }
  return db
    .prepare(
      `INSERT INTO pagos (comanda_id, metodo_pago, monto, monto_efectivo, monto_tarjeta, usuario_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      datos.comanda_id,
      datos.metodo_pago,
      datos.monto,
      datos.monto_efectivo || null,
      datos.monto_tarjeta || null,
      datos.usuario_id
    );
}

function registrarCreditoComanda(db, params) {
  const comandaId = parseInt(params.comanda_id, 10);
  const tipoVenta = params.tipo_venta === 'apartado' ? 'apartado' : 'credito';
  const usuarioId = parseInt(params.usuario_id, 10);
  const clienteId = parseInt(params.cliente_id, 10);
  const subcuenta =
    params.subcuenta != null && params.subcuenta !== ''
      ? parseInt(params.subcuenta, 10)
      : 1;

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return { ok: false, error: 'Comanda no encontrada o ya cerrada' };
  }

  if (!clienteId) {
    return { ok: false, error: 'Seleccione un cliente' };
  }

  const cliente = db
    .prepare('SELECT id, nombre FROM clientes WHERE id = ? AND activo = 1')
    .get(clienteId);
  if (!cliente) {
    return { ok: false, error: 'Cliente no encontrado' };
  }
  if (cliente.nombre === 'Cliente general') {
    return { ok: false, error: 'Indique un cliente con nombre para crédito o apartado' };
  }

  let detallesSql = `SELECT id, producto_id, cantidad, subtotal, subcuenta
    FROM comanda_detalles WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}`;
  const detParams = [comandaId];
  if (subcuenta) {
    detallesSql += ' AND subcuenta = ?';
    detParams.push(subcuenta);
  }
  const detalles = db.prepare(detallesSql).all(...detParams);

  if (!detalles.length) {
    return {
      ok: false,
      error: subcuenta
        ? 'La cuenta seleccionada no tiene productos pendientes'
        : 'No hay productos pendientes'
    };
  }

  const subtotalLineas = detalles.reduce(function (s, d) {
    return s + d.subtotal;
  }, 0);
  const totales = calcTotalesDesdeSubtotal(subtotalLineas);
  const total = totales.total;

  const abono = parseFloat(params.monto_abono) || 0;
  if (abono < 0) {
    return { ok: false, error: 'El abono no puede ser negativo' };
  }
  if (tipoVenta === 'apartado' && abono <= 0) {
    return { ok: false, error: 'Indique el anticipo del apartado' };
  }
  if (abono >= total) {
    return {
      ok: false,
      error: 'El abono debe ser menor al total. Use Cobrar para pago completo.'
    };
  }

  const stockResult = descontarStockPorDetalles(detalles, comandaId, usuarioId);
  if (!stockResult.ok) {
    const nombres = stockResult.faltantes
      .map(function (f) {
        return f.nombre + ' (hay ' + f.stock_actual + ', se necesitan ' + f.necesita + ')';
      })
      .join('; ');
    return {
      ok: false,
      error: 'No hay stock suficiente: ' + nombres,
      faltantes: stockResult.faltantes
    };
  }

  const ids = detalles.map(function (d) {
    return d.id;
  });
  const markCobrado = db.prepare(
    "UPDATE comanda_detalles SET estado = 'cobrado' WHERE id = ?"
  );
  ids.forEach(function (id) {
    markCobrado.run(id);
  });

  const saldo = Math.round((total - abono) * 100) / 100;
  const metodo = String(params.metodo_pago || 'efectivo').toLowerCase();
  const meta = getMetaComanda(db, comandaId);
  const fechaVenc = (params.fecha_vencimiento || '').trim() || null;
  const observaciones = String(params.observaciones || '').trim();

  const cuentaInfo = db
    .prepare(
      `INSERT INTO cuentas_credito (
        comanda_id, cliente_id, subcuenta, tipo_venta, total, monto_pagado,
        saldo_pendiente, estado, fecha_vencimiento, observaciones, usuario_id,
        mesa_numero, salon_nombre
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?, ?, ?, ?)`
    )
    .run(
      comandaId,
      clienteId,
      subcuenta,
      tipoVenta,
      total,
      abono,
      saldo,
      fechaVenc,
      observaciones,
      usuarioId,
      meta.mesa_numero || '',
      meta.salon_nombre || ''
    );
  const cuentaId = cuentaInfo.lastInsertRowid;

  if (abono > 0) {
    db.prepare(
      `INSERT INTO cuenta_credito_abonos (cuenta_id, monto, metodo_pago, tipo, usuario_id)
       VALUES (?, ?, ?, 'anticipo', ?)`
    ).run(cuentaId, abono, metodo, usuarioId);

    const montoEfectivo = metodo === 'efectivo' ? abono : 0;
    const montoTarjeta =
      metodo === 'tarjeta' || metodo === 'sinpe' ? abono : 0;
    insertPago(db, {
      comanda_id: comandaId,
      metodo_pago: metodo,
      monto: abono,
      monto_efectivo: montoEfectivo,
      monto_tarjeta: montoTarjeta,
      usuario_id: usuarioId,
      tipo_pago: tipoVenta === 'apartado' ? 'apartado' : 'credito',
      cuenta_credito_id: cuentaId
    });
  }

  recalcComandaTotals(comandaId);

  const pendientes = db
    .prepare(
      `SELECT COUNT(*) AS c FROM comanda_detalles
       WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}`
    )
    .get(comandaId).c;

  let mesaCerrada = false;
  if (pendientes === 0) {
    db.prepare(
      "UPDATE comandas SET estado = 'cobrada', fecha_cierre = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(comandaId);
    db.prepare(
      'INSERT INTO mesas_estados (mesa_id, estado, usuario_id) VALUES (?, ?, ?)'
    ).run(comanda.mesa_id, 'libre', usuarioId);
    mesaCerrada = true;
  }

  const cuenta = db
    .prepare(
      `SELECT cc.*, cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono
       FROM cuentas_credito cc
       LEFT JOIN clientes cl ON cl.id = cc.cliente_id
       WHERE cc.id = ?`
    )
    .get(cuentaId);

  return {
    ok: true,
    cuenta,
    mesa_cerrada: mesaCerrada,
    items_pendientes: pendientes,
    comanda_id: comandaId
  };
}

function queryPendientes(db, tipo) {
  let where = "cc.estado = 'pendiente'";
  if (tipo === 'apartado') {
    where += " AND cc.tipo_venta = 'apartado'";
  } else if (tipo === 'credito') {
    where += " AND cc.tipo_venta = 'credito'";
  }
  return db
    .prepare(
      `SELECT cc.*, cl.nombre AS cliente_nombre, cl.telefono AS cliente_telefono,
              (SELECT MAX(a.fecha) FROM cuenta_credito_abonos a WHERE a.cuenta_id = cc.id) AS ultimo_abono_fecha
       FROM cuentas_credito cc
       LEFT JOIN clientes cl ON cl.id = cc.cliente_id
       WHERE ${where}
       ORDER BY cc.fecha_creacion DESC`
    )
    .all();
}

function getAbonosCuenta(db, cuentaId) {
  return db
    .prepare(
      `SELECT a.*, TRIM(u.nombre || ' ' || IFNULL(u.apellido, '')) AS usuario_nombre
       FROM cuenta_credito_abonos a
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       WHERE a.cuenta_id = ?
       ORDER BY a.fecha ASC, a.id ASC`
    )
    .all(cuentaId);
}

function registrarAbonoCuenta(db, cuentaId, params) {
  const cuenta = db
    .prepare('SELECT * FROM cuentas_credito WHERE id = ?')
    .get(cuentaId);
  if (!cuenta) {
    return { ok: false, error: 'Cuenta no encontrada' };
  }
  if (cuenta.estado !== 'pendiente') {
    return { ok: false, error: 'Esta cuenta ya está saldada' };
  }

  const monto = parseFloat(params.monto) || 0;
  const metodo = String(params.metodo_pago || 'efectivo').toLowerCase();
  const usuarioId = parseInt(params.usuario_id, 10);

  if (monto <= 0) {
    return { ok: false, error: 'Indique el monto del abono' };
  }
  if (monto > cuenta.saldo_pendiente) {
    return {
      ok: false,
      error: 'El abono no puede superar el saldo (' + cuenta.saldo_pendiente + ')'
    };
  }

  db.prepare(
    `INSERT INTO cuenta_credito_abonos (cuenta_id, monto, metodo_pago, tipo, usuario_id)
     VALUES (?, ?, ?, 'abono', ?)`
  ).run(cuentaId, monto, metodo, usuarioId);

  const nuevoPagado = Math.round((cuenta.monto_pagado + monto) * 100) / 100;
  const nuevoSaldo = Math.round((cuenta.total - nuevoPagado) * 100) / 100;
  const saldada = nuevoSaldo <= 0;

  if (saldada) {
    db.prepare(
      `UPDATE cuentas_credito SET monto_pagado = ?, saldo_pendiente = 0,
       estado = 'saldada', fecha_cierre = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(cuenta.total, cuentaId);
  } else {
    db.prepare(
      'UPDATE cuentas_credito SET monto_pagado = ?, saldo_pendiente = ? WHERE id = ?'
    ).run(nuevoPagado, nuevoSaldo, cuentaId);
  }

  const montoEfectivo = metodo === 'efectivo' ? monto : 0;
  const montoTarjeta = metodo === 'tarjeta' || metodo === 'sinpe' ? monto : 0;
  insertPago(db, {
    comanda_id: cuenta.comanda_id,
    metodo_pago: metodo,
    monto: monto,
    monto_efectivo: montoEfectivo,
    monto_tarjeta: montoTarjeta,
    usuario_id: usuarioId,
    tipo_pago: 'abono_credito',
    cuenta_credito_id: cuentaId
  });

  const actualizada = db
    .prepare(
      `SELECT cc.*, cl.nombre AS cliente_nombre
       FROM cuentas_credito cc
       LEFT JOIN clientes cl ON cl.id = cc.cliente_id
       WHERE cc.id = ?`
    )
    .get(cuentaId);

  return {
    ok: true,
    cuenta: actualizada,
    abonos: getAbonosCuenta(db, cuentaId)
  };
}

function getResumenCreditosHoy(db) {
  const hoy = new Date().toISOString().slice(0, 10);
  const contado = db
    .prepare(
      `SELECT COALESCE(SUM(monto), 0) AS total, COUNT(*) AS cantidad
       FROM pagos
       WHERE date(fecha_pago) = date(?)
         AND (tipo_pago IS NULL OR tipo_pago = 'contado')`
    )
    .get(hoy);

  const abonosCreditos = db
    .prepare(
      `SELECT COALESCE(SUM(monto), 0) AS total
       FROM pagos
       WHERE date(fecha_pago) = date(?)
         AND tipo_pago IN ('credito', 'apartado', 'abono_credito')`
    )
    .get(hoy);

  const pendientesApartado = db
    .prepare(
      `SELECT COUNT(*) AS total, COALESCE(SUM(saldo_pendiente), 0) AS saldo
       FROM cuentas_credito WHERE estado = 'pendiente' AND tipo_venta = 'apartado'`
    )
    .get();

  const pendientesCredito = db
    .prepare(
      `SELECT COUNT(*) AS total, COALESCE(SUM(saldo_pendiente), 0) AS saldo
       FROM cuentas_credito WHERE estado = 'pendiente' AND tipo_venta = 'credito'`
    )
    .get();

  return {
    cobrado_contado_hoy: contado.total || 0,
    facturas_contado_hoy: contado.cantidad || 0,
    cobrado_creditos_hoy: abonosCreditos.total || 0,
    apartados_pendientes: pendientesApartado.total || 0,
    saldo_apartados: pendientesApartado.saldo || 0,
    creditos_pendientes: pendientesCredito.total || 0,
    saldo_creditos: pendientesCredito.saldo || 0,
    saldo_total_creditos:
      (pendientesApartado.saldo || 0) + (pendientesCredito.saldo || 0)
  };
}

module.exports = {
  getClientes,
  crearCliente,
  registrarCreditoComanda,
  queryPendientes,
  getAbonosCuenta,
  registrarAbonoCuenta,
  getResumenCreditosHoy
};
