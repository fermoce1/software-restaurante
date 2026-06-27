const express = require('express');
const {
  getDb,
  recalcComandaTotals,
  getMesaEstado
} = require('../db/database');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true, servicio: 'Sanmy TPV API', version: '1.0.0' });
});

router.get('/usuarios', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, nombre, apellido, rol, avatar FROM usuarios WHERE activo = 1 ORDER BY nombre'
    )
    .all();
  res.json(
    rows.map((u) => ({
      ...u,
      nombre_completo: `${u.nombre} ${u.apellido}`.trim()
    }))
  );
});

router.get('/salones', (req, res) => {
  const db = getDb();
  const salones = db
    .prepare(
      `SELECT s.id, s.nombre, s.descripcion, s.icono,
        (SELECT COUNT(*) FROM mesas m WHERE m.salon_id = s.id AND m.activa = 1) AS cantidad_mesas
       FROM salones s
       WHERE s.activo = 1
       ORDER BY s.orden, s.nombre`
    )
    .all();
  res.json(salones);
});

router.get('/salones/:salonId/mesas', (req, res) => {
  const db = getDb();
  const salonId = parseInt(req.params.salonId, 10);
  const mesas = db
    .prepare(
      'SELECT id, salon_id, numero, capacidad, activa FROM mesas WHERE salon_id = ? AND activa = 1 ORDER BY CAST(numero AS INTEGER), numero'
    )
    .all(salonId);

  const result = mesas.map((mesa) => {
    const estadoInfo = getMesaEstado(mesa.id);
    return {
      ...mesa,
      estado: estadoInfo.estado,
      texto: estadoInfo.texto,
      comanda_id: estadoInfo.comanda_id,
      total_abierto: estadoInfo.total
    };
  });

  res.json(result);
});

router.get('/mesas/:mesaId/comanda', (req, res) => {
  const db = getDb();
  const mesaId = parseInt(req.params.mesaId, 10);
  const mesa = db.prepare('SELECT * FROM mesas WHERE id = ?').get(mesaId);
  if (!mesa) {
    return res.status(404).json({ error: 'Mesa no encontrada' });
  }

  let comanda = db
    .prepare(
      "SELECT * FROM comandas WHERE mesa_id = ? AND estado = 'abierta' ORDER BY id DESC LIMIT 1"
    )
    .get(mesaId);

  if (!comanda) {
    return res.json({ mesa, comanda: null, detalles: [] });
  }

  const detalles = db
    .prepare(
      `SELECT cd.id, cd.comanda_id, cd.producto_id, cd.cantidad, cd.precio_unitario,
              cd.subtotal, cd.observaciones, cd.estado,
              p.nombre AS producto_nombre, p.icono AS producto_icono,
              f.nombre AS familia_nombre
       FROM comanda_detalles cd
       JOIN productos p ON p.id = cd.producto_id
       LEFT JOIN familias f ON f.id = p.familia_id
       WHERE cd.comanda_id = ?
       ORDER BY cd.id`
    )
    .all(comanda.id);

  res.json({ mesa, comanda, detalles });
});

router.post('/mesas/:mesaId/comanda', (req, res) => {
  const db = getDb();
  const mesaId = parseInt(req.params.mesaId, 10);
  const usuarioId = parseInt(req.body.usuario_id, 10);

  const mesa = db.prepare('SELECT * FROM mesas WHERE id = ?').get(mesaId);
  if (!mesa) {
    return res.status(404).json({ error: 'Mesa no encontrada' });
  }
  if (!usuarioId) {
    return res.status(400).json({ error: 'usuario_id requerido' });
  }

  const existente = db
    .prepare(
      "SELECT id FROM comandas WHERE mesa_id = ? AND estado = 'abierta' LIMIT 1"
    )
    .get(mesaId);

  if (existente) {
    return res.json({ comanda_id: existente.id, creada: false });
  }

  const info = db
    .prepare(
      "INSERT INTO comandas (mesa_id, usuario_id, estado) VALUES (?, ?, 'abierta')"
    )
    .run(mesaId, usuarioId);

  db.prepare(
    'INSERT INTO mesas_estados (mesa_id, estado, usuario_id) VALUES (?, ?, ?)'
  ).run(mesaId, 'ocupada', usuarioId);

  res.status(201).json({ comanda_id: info.lastInsertRowid, creada: true });
});

router.post('/comandas/:comandaId/detalles', (req, res) => {
  const db = getDb();
  const comandaId = parseInt(req.params.comandaId, 10);
  const productoId = parseInt(req.body.producto_id, 10);
  const cantidad = parseInt(req.body.cantidad, 10) || 1;

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return res.status(404).json({ error: 'Comanda no encontrada o cerrada' });
  }

  const producto = db
    .prepare('SELECT id, nombre, precio_venta FROM productos WHERE id = ? AND activo = 1')
    .get(productoId);
  if (!producto) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  const existente = db
    .prepare(
      "SELECT id, cantidad FROM comanda_detalles WHERE comanda_id = ? AND producto_id = ? AND (observaciones IS NULL OR observaciones = '')"
    )
    .get(comandaId, productoId);

  let detalleId;
  if (existente) {
    const nuevaCantidad = existente.cantidad + cantidad;
    const subtotal = nuevaCantidad * producto.precio_venta;
    db.prepare(
      'UPDATE comanda_detalles SET cantidad = ?, subtotal = ? WHERE id = ?'
    ).run(nuevaCantidad, subtotal, existente.id);
    detalleId = existente.id;
  } else {
    const subtotal = cantidad * producto.precio_venta;
    const info = db
      .prepare(
        `INSERT INTO comanda_detalles (comanda_id, producto_id, cantidad, precio_unitario, subtotal)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(comandaId, productoId, cantidad, producto.precio_venta, subtotal);
    detalleId = info.lastInsertRowid;
  }

  const totales = recalcComandaTotals(comandaId);
  const detalle = db
    .prepare(
      `SELECT cd.*, p.nombre AS producto_nombre, p.icono AS producto_icono
       FROM comanda_detalles cd JOIN productos p ON p.id = cd.producto_id
       WHERE cd.id = ?`
    )
    .get(detalleId);

  res.json({ detalle, totales });
});

router.patch('/comanda-detalles/:detalleId', (req, res) => {
  const db = getDb();
  const detalleId = parseInt(req.params.detalleId, 10);
  const detalle = db
    .prepare('SELECT * FROM comanda_detalles WHERE id = ?')
    .get(detalleId);

  if (!detalle) {
    return res.status(404).json({ error: 'Detalle no encontrado' });
  }

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(detalle.comanda_id);
  if (!comanda) {
    return res.status(400).json({ error: 'Comanda cerrada' });
  }

  const cantidad =
    req.body.cantidad !== undefined
      ? parseInt(req.body.cantidad, 10)
      : detalle.cantidad;
  const precio =
    req.body.precio_unitario !== undefined
      ? parseFloat(req.body.precio_unitario)
      : detalle.precio_unitario;
  const observaciones =
    req.body.observaciones !== undefined
      ? req.body.observaciones
      : detalle.observaciones;

  if (cantidad <= 0) {
    db.prepare('DELETE FROM comanda_detalles WHERE id = ?').run(detalleId);
    const totales = recalcComandaTotals(detalle.comanda_id);
    return res.json({ eliminado: true, totales });
  }

  const subtotal = cantidad * precio;
  db.prepare(
    'UPDATE comanda_detalles SET cantidad = ?, precio_unitario = ?, subtotal = ?, observaciones = ? WHERE id = ?'
  ).run(cantidad, precio, subtotal, observaciones, detalleId);

  const totales = recalcComandaTotals(detalle.comanda_id);
  const actualizado = db
    .prepare(
      `SELECT cd.*, p.nombre AS producto_nombre FROM comanda_detalles cd
       JOIN productos p ON p.id = cd.producto_id WHERE cd.id = ?`
    )
    .get(detalleId);

  res.json({ detalle: actualizado, totales });
});

router.delete('/comandas/:comandaId/detalles', (req, res) => {
  const db = getDb();
  const comandaId = parseInt(req.params.comandaId, 10);
  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return res.status(404).json({ error: 'Comanda no encontrada' });
  }

  db.prepare('DELETE FROM comanda_detalles WHERE comanda_id = ?').run(comandaId);
  const totales = recalcComandaTotals(comandaId);
  res.json({ ok: true, totales });
});

router.post('/comandas/:comandaId/cobrar', (req, res) => {
  const db = getDb();
  const comandaId = parseInt(req.params.comandaId, 10);
  const metodoPago = (req.body.metodo_pago || 'efectivo').toLowerCase();
  const usuarioId = parseInt(req.body.usuario_id, 10);
  const montoPagado = parseFloat(req.body.monto_pagado) || 0;

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return res.status(404).json({ error: 'Comanda no encontrada o ya cobrada' });
  }

  const totales = recalcComandaTotals(comandaId);
  const total = totales.total;

  if (metodoPago === 'efectivo' && montoPagado < total) {
    return res.status(400).json({
      error: 'Monto insuficiente',
      total,
      monto_pagado: montoPagado
    });
  }

  const montoEfectivo =
    metodoPago === 'efectivo' ? montoPagado : metodoPago === 'mixto' ? montoPagado : 0;
  const montoTarjeta =
    metodoPago === 'tarjeta' || metodoPago === 'sinpe' ? total : 0;

  db.prepare(
    `INSERT INTO pagos (comanda_id, metodo_pago, monto, monto_efectivo, monto_tarjeta, usuario_id)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    comandaId,
    metodoPago,
    total,
    montoEfectivo || null,
    montoTarjeta || null,
    usuarioId
  );

  db.prepare(
    "UPDATE comandas SET estado = 'cobrada', fecha_cierre = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(comandaId);

  db.prepare(
    'INSERT INTO mesas_estados (mesa_id, estado, usuario_id) VALUES (?, ?, ?)'
  ).run(comanda.mesa_id, 'libre', usuarioId);

  const vuelto = Math.max(0, montoPagado - total);

  res.json({
    ok: true,
    comanda_id: comandaId,
    total,
    monto_pagado: metodoPago === 'efectivo' ? montoPagado : total,
    vuelto,
    metodo_pago: metodoPago
  });
});

router.post('/comandas/:comandaId/enviar-cocina', (req, res) => {
  const db = getDb();
  const comandaId = parseInt(req.params.comandaId, 10);
  const observaciones = req.body.observaciones || '';

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return res.status(404).json({ error: 'Comanda no encontrada' });
  }

  const detalles = db
    .prepare(
      `SELECT cd.*, p.nombre FROM comanda_detalles cd
       JOIN productos p ON p.id = cd.producto_id WHERE cd.comanda_id = ?`
    )
    .all(comandaId);

  if (detalles.length === 0) {
    return res.status(400).json({ error: 'No hay productos en la comanda' });
  }

  db.prepare(
    `INSERT INTO envios_cocina (comanda_id, mesa_id, items, observaciones)
     VALUES (?, ?, ?, ?)`
  ).run(
    comandaId,
    comanda.mesa_id,
    JSON.stringify(detalles),
    observaciones
  );

  res.json({ ok: true, items_enviados: detalles.length });
});

router.get('/familias', (req, res) => {
  const db = getDb();
  const familias = db
    .prepare(
      'SELECT id, nombre, descripcion, icono, color, orden, imagen_url, mostrar_caja FROM familias WHERE activa = 1 ORDER BY orden, nombre'
    )
    .all();
  res.json(familias);
});

router.post('/familias', (req, res) => {
  const db = getDb();
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) {
    return res.status(400).json({ error: 'El nombre de la familia es obligatorio' });
  }

  const descripcion = (req.body.descripcion || '').trim();
  const icono = (req.body.icono || '🏷️').trim();
  const color = (req.body.color || '#FFFEC4').trim();
  const orden = parseInt(req.body.orden, 10) || 0;
  const mostrarCaja = req.body.mostrar_caja ? 1 : 0;
  const imagenUrl = req.body.imagen_url || '';

  const info = db
    .prepare(
      `INSERT INTO familias (nombre, descripcion, icono, color, orden, imagen_url, mostrar_caja, activa)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(nombre, descripcion, icono, color, orden, imagenUrl, mostrarCaja);

  res.status(201).json({
    id: info.lastInsertRowid,
    nombre,
    descripcion,
    icono,
    color,
    orden,
    imagen_url: imagenUrl,
    mostrar_caja: mostrarCaja
  });
});

router.put('/familias/:id', (req, res) => {
  const db = getDb();
  const id = parseInt(req.params.id, 10);
  const existente = db.prepare('SELECT id FROM familias WHERE id = ? AND activa = 1').get(id);
  if (!existente) {
    return res.status(404).json({ error: 'Familia no encontrada' });
  }

  const nombre = (req.body.nombre || '').trim();
  if (!nombre) {
    return res.status(400).json({ error: 'El nombre de la familia es obligatorio' });
  }

  const descripcion = (req.body.descripcion || '').trim();
  const icono = (req.body.icono || '🏷️').trim();
  const color = (req.body.color || '#FFFEC4').trim();
  const orden = parseInt(req.body.orden, 10) || 0;
  const mostrarCaja = req.body.mostrar_caja ? 1 : 0;
  const imagenUrl = req.body.imagen_url != null ? String(req.body.imagen_url) : '';

  db.prepare(
    `UPDATE familias SET nombre = ?, descripcion = ?, icono = ?, color = ?, orden = ?, imagen_url = ?, mostrar_caja = ?
     WHERE id = ?`
  ).run(nombre, descripcion, icono, color, orden, imagenUrl, mostrarCaja, id);

  res.json({
    id,
    nombre,
    descripcion,
    icono,
    color,
    orden,
    imagen_url: imagenUrl,
    mostrar_caja: mostrarCaja
  });
});

router.get('/productos', (req, res) => {
  const db = getDb();
  const familiaId = req.query.familia_id
    ? parseInt(req.query.familia_id, 10)
    : null;
  const familiaNombre = req.query.familia || null;

  let query = `
    SELECT p.id, p.familia_id, p.codigo, p.nombre, p.precio_venta, p.icono,
           f.nombre AS familia_nombre, f.color AS familia_color
    FROM productos p
    LEFT JOIN familias f ON f.id = p.familia_id
    WHERE p.activo = 1
  `;
  const params = [];

  if (familiaId) {
    query += ' AND p.familia_id = ?';
    params.push(familiaId);
  } else if (familiaNombre) {
    query += ' AND f.nombre = ?';
    params.push(familiaNombre);
  }

  query += ' ORDER BY p.nombre';

  const productos = db.prepare(query).all(...params);
  res.json(productos);
});

router.post('/salones', (req, res) => {
  const db = getDb();
  const nombre = (req.body.nombre || '').trim();
  const cantidad = parseInt(req.body.cantidad_mesas, 10) || 0;

  if (!nombre || cantidad <= 0) {
    return res.status(400).json({ error: 'Nombre y cantidad de mesas requeridos' });
  }

  const existente = db.prepare('SELECT id FROM salones WHERE nombre = ?').get(nombre);
  if (existente) {
    return res.status(409).json({ error: 'Ya existe un salón con ese nombre' });
  }

  const info = db
    .prepare(
      'INSERT INTO salones (nombre, descripcion, icono, capacidad_maxima, orden) VALUES (?, ?, ?, ?, ?)'
    )
    .run(nombre, req.body.descripcion || '', '🏛️', cantidad * 4, 99);

  const salonId = info.lastInsertRowid;
  const insertMesa = db.prepare(
    'INSERT INTO mesas (salon_id, numero, capacidad, activa) VALUES (?, ?, 4, 1)'
  );

  for (let i = 1; i <= cantidad; i++) {
    insertMesa.run(salonId, String(i));
  }

  res.status(201).json({ id: salonId, nombre, cantidad_mesas: cantidad });
});

router.put('/salones/:salonId', (req, res) => {
  const db = getDb();
  const salonId = parseInt(req.params.salonId, 10);
  const nombre = (req.body.nombre || '').trim();
  const cantidad = parseInt(req.body.cantidad_mesas, 10);

  if (!salonId || !nombre) {
    return res.status(400).json({ error: 'ID y nombre del salón requeridos' });
  }
  if (!cantidad || cantidad < 1) {
    return res.status(400).json({ error: 'Cantidad de mesas inválida' });
  }

  const salon = db.prepare('SELECT * FROM salones WHERE id = ? AND activo = 1').get(salonId);
  if (!salon) {
    return res.status(404).json({ error: 'Salón no encontrado' });
  }

  const duplicado = db
    .prepare('SELECT id FROM salones WHERE nombre = ? AND id != ?')
    .get(nombre, salonId);
  if (duplicado) {
    return res.status(409).json({ error: 'Ya existe un salón con ese nombre' });
  }

  const descripcion =
    req.body.descripcion !== undefined
      ? req.body.descripcion
      : salon.descripcion || '';

  db.prepare('UPDATE salones SET nombre = ?, descripcion = ? WHERE id = ?').run(
    nombre,
    descripcion,
    salonId
  );

  const mesasActivas = db
    .prepare('SELECT COUNT(*) AS c FROM mesas WHERE salon_id = ? AND activa = 1')
    .get(salonId).c;

  if (cantidad > mesasActivas) {
    const insertMesa = db.prepare(
      'INSERT INTO mesas (salon_id, numero, capacidad, activa) VALUES (?, ?, 4, 1)'
    );
    for (let i = mesasActivas + 1; i <= cantidad; i++) {
      insertMesa.run(salonId, String(i));
    }
  } else if (cantidad < mesasActivas) {
    const mesas = db
      .prepare(
        `SELECT id, numero FROM mesas
         WHERE salon_id = ? AND activa = 1
         ORDER BY CAST(numero AS INTEGER) DESC, numero`
      )
      .all(salonId);
    let removidas = 0;
    const aRemover = mesasActivas - cantidad;
    for (const mesa of mesas) {
      if (removidas >= aRemover) break;
      const abierta = db
        .prepare("SELECT id FROM comandas WHERE mesa_id = ? AND estado = 'abierta'")
        .get(mesa.id);
      if (abierta) continue;
      db.prepare('UPDATE mesas SET activa = 0 WHERE id = ?').run(mesa.id);
      removidas++;
    }
    if (removidas < aRemover) {
      return res.status(400).json({
        error: 'No se pueden quitar mesas con comandas abiertas. Cierre las cuentas primero.'
      });
    }
  }

  const actualizado = db
    .prepare(
      `SELECT s.id, s.nombre, s.descripcion, s.icono,
        (SELECT COUNT(*) FROM mesas m WHERE m.salon_id = s.id AND m.activa = 1) AS cantidad_mesas
       FROM salones s WHERE s.id = ?`
    )
    .get(salonId);

  res.json(actualizado);
});

router.delete('/salones/:salonId', (req, res) => {
  const db = getDb();
  const salonId = parseInt(req.params.salonId, 10);

  const salon = db.prepare('SELECT * FROM salones WHERE id = ? AND activo = 1').get(salonId);
  if (!salon) {
    return res.status(404).json({ error: 'Salón no encontrado' });
  }

  const mesasAbiertas = db
    .prepare(
      `SELECT COUNT(*) AS c FROM comandas c
       INNER JOIN mesas m ON m.id = c.mesa_id
       WHERE m.salon_id = ? AND c.estado = 'abierta'`
    )
    .get(salonId).c;

  if (mesasAbiertas > 0) {
    return res.status(400).json({
      error: 'No se puede eliminar: hay mesas con comandas abiertas. Cierre las cuentas primero.'
    });
  }

  db.prepare('UPDATE mesas SET activa = 0 WHERE salon_id = ?').run(salonId);
  db.prepare('UPDATE salones SET activo = 0 WHERE id = ?').run(salonId);

  res.json({ ok: true, id: salonId, nombre: salon.nombre });
});

router.post('/productos', (req, res) => {
  const db = getDb();
  const nombre = (req.body.nombre || '').trim();
  const familiaId = req.body.familia_id
    ? parseInt(req.body.familia_id, 10)
    : null;
  const precio = parseFloat(req.body.precio_venta) || 0;
  const zona = req.body.zona_preparacion || 'cocina';

  if (!nombre) {
    return res.status(400).json({ error: 'Nombre requerido' });
  }

  const codigo =
    req.body.codigo ||
    'P' + Date.now().toString(36).toUpperCase().slice(-6);

  const info = db
    .prepare(
      `INSERT INTO productos (familia_id, codigo, nombre, descripcion, precio_venta, icono, stock_actual)
       VALUES (?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      familiaId,
      codigo,
      nombre,
      req.body.descripcion || `Zona: ${zona}`,
      precio,
      req.body.icono || '🍽️'
    );

  res.status(201).json({ id: info.lastInsertRowid, codigo, nombre });
});

router.put('/productos/:id', (req, res) => {
  const db = getDb();
  const productoId = parseInt(req.params.id, 10);
  const nombre = (req.body.nombre || '').trim();

  if (!productoId) {
    return res.status(400).json({ error: 'ID de producto inválido' });
  }
  if (!nombre) {
    return res.status(400).json({ error: 'Nombre requerido' });
  }

  const existente = db
    .prepare('SELECT id FROM productos WHERE id = ? AND activo = 1')
    .get(productoId);
  if (!existente) {
    return res.status(404).json({ error: 'Producto no encontrado' });
  }

  const familiaId = req.body.familia_id
    ? parseInt(req.body.familia_id, 10)
    : null;
  const precio = parseFloat(req.body.precio_venta) || 0;
  const coste = parseFloat(req.body.precio_costo) || 0;
  const zona = req.body.zona_preparacion || 'cocina';
  const descripcion =
    req.body.descripcion || `Zona: ${zona}`;

  db.prepare(
    `UPDATE productos
     SET familia_id = ?, nombre = ?, descripcion = ?, precio_venta = ?, precio_costo = ?
     WHERE id = ?`
  ).run(familiaId, nombre, descripcion, precio, coste, productoId);

  if (req.body.codigo) {
    db.prepare('UPDATE productos SET codigo = ? WHERE id = ?')
      .run(String(req.body.codigo).trim(), productoId);
  }

  res.json({ ok: true, id: productoId, nombre });
});

module.exports = router;
