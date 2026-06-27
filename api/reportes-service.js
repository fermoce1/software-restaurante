/**
 * Consultas de reportes Sanmy TPV
 */
function parsePeriodo(query) {
  const hoy = new Date().toISOString().slice(0, 10);
  return {
    desde: (query.desde || hoy).slice(0, 10),
    hasta: (query.hasta || hoy).slice(0, 10)
  };
}

function totalesMetodosPago(db, desde, hasta) {
  const rows = db
    .prepare(
      `SELECT metodo_pago, COUNT(*) AS cantidad, COALESCE(SUM(monto), 0) AS total
       FROM pagos
       WHERE date(fecha_pago) >= date(?) AND date(fecha_pago) <= date(?)
       GROUP BY metodo_pago`
    )
    .all(desde, hasta);

  const map = {
    efectivo: { cantidad: 0, total: 0 },
    tarjeta: { cantidad: 0, total: 0 },
    sinpe: { cantidad: 0, total: 0 },
    mixto: { cantidad: 0, total: 0 },
    cortesia: { cantidad: 0, total: 0 }
  };

  rows.forEach(function (r) {
    const k = String(r.metodo_pago || '').toLowerCase();
    if (map[k]) {
      map[k].cantidad = r.cantidad;
      map[k].total = r.total;
    }
  });

  return { filas: rows, map: map };
}

function porMetodoOrdenado(map) {
  return [
    { metodo_pago: 'efectivo', cantidad: map.efectivo.cantidad, total: map.efectivo.total },
    { metodo_pago: 'tarjeta', cantidad: map.tarjeta.cantidad, total: map.tarjeta.total },
    { metodo_pago: 'sinpe', cantidad: map.sinpe.cantidad, total: map.sinpe.total },
    { metodo_pago: 'mixto', cantidad: map.mixto.cantidad, total: map.mixto.total },
    { metodo_pago: 'cortesia', cantidad: map.cortesia.cantidad, total: map.cortesia.total }
  ].filter(function (r) {
    return r.cantidad > 0 || r.total > 0;
  });
}

function reporteCierreCaja(db, desde, hasta) {
  const totales = db
    .prepare(
      `SELECT COUNT(*) AS num_pagos, COALESCE(SUM(monto), 0) AS total_ventas
       FROM pagos
       WHERE date(fecha_pago) >= date(?) AND date(fecha_pago) <= date(?)`
    )
    .get(desde, hasta);

  const metodos = totalesMetodosPago(db, desde, hasta);
  const porMetodo = porMetodoOrdenado(metodos.map);

  const porUsuario = db
    .prepare(
      `SELECT TRIM(u.nombre || ' ' || IFNULL(u.apellido, '')) AS nombre_completo,
              COUNT(*) AS cantidad, COALESCE(SUM(p.monto), 0) AS total
       FROM pagos p
       JOIN usuarios u ON u.id = p.usuario_id
       WHERE date(p.fecha_pago) >= date(?) AND date(p.fecha_pago) <= date(?)
       GROUP BY u.id
       ORDER BY total DESC`
    )
    .all(desde, hasta);

  const detallePagos = db
    .prepare(
      `SELECT p.id, p.fecha_pago, p.metodo_pago, p.monto, p.monto_efectivo, p.monto_tarjeta,
              TRIM(u.nombre || ' ' || IFNULL(u.apellido, '')) AS usuario, m.numero AS mesa, s.nombre AS salon
       FROM pagos p
       JOIN usuarios u ON u.id = p.usuario_id
       JOIN comandas c ON c.id = p.comanda_id
       JOIN mesas m ON m.id = c.mesa_id
       JOIN salones s ON s.id = m.salon_id
       WHERE date(p.fecha_pago) >= date(?) AND date(p.fecha_pago) <= date(?)
       ORDER BY p.fecha_pago DESC
       LIMIT 500`
    )
    .all(desde, hasta);

  const comandasCobradas = db
    .prepare(
      `SELECT COUNT(*) AS total FROM comandas
       WHERE estado = 'cobrada'
         AND date(fecha_cierre) >= date(?) AND date(fecha_cierre) <= date(?)`
    )
    .get(desde, hasta);

  const numPagos = totales.num_pagos || 0;
  const totalVentas = totales.total_ventas || 0;

  return {
    periodo: { desde, hasta },
    resumen: {
      total_ventas: totalVentas,
      num_pagos: numPagos,
      ticket_promedio:
        numPagos > 0 ? Math.round((totalVentas / numPagos) * 100) / 100 : 0,
      comandas_cobradas: comandasCobradas.total || 0,
      total_efectivo: metodos.map.efectivo.total,
      total_tarjeta: metodos.map.tarjeta.total,
      total_sinpe: metodos.map.sinpe.total,
      total_mixto: metodos.map.mixto.total,
      cant_efectivo: metodos.map.efectivo.cantidad,
      cant_tarjeta: metodos.map.tarjeta.cantidad,
      cant_sinpe: metodos.map.sinpe.cantidad
    },
    desglose_caja: {
      efectivo: metodos.map.efectivo,
      tarjeta: metodos.map.tarjeta,
      sinpe: metodos.map.sinpe
    },
    por_metodo: porMetodo,
    por_usuario: porUsuario,
    detalle_pagos: detallePagos
  };
}

function reporteVentasSalones(db, desde, hasta) {
  const filas = db
    .prepare(
      `SELECT s.nombre AS salon,
              COUNT(DISTINCT p.id) AS transacciones,
              COUNT(DISTINCT c.mesa_id) AS mesas_atendidas,
              COALESCE(SUM(p.monto), 0) AS total
       FROM pagos p
       JOIN comandas c ON c.id = p.comanda_id
       JOIN mesas m ON m.id = c.mesa_id
       JOIN salones s ON s.id = m.salon_id
       WHERE date(p.fecha_pago) >= date(?) AND date(p.fecha_pago) <= date(?)
       GROUP BY s.id
       ORDER BY total DESC`
    )
    .all(desde, hasta);

  const totalGeneral = filas.reduce(function (s, f) {
    return s + (f.total || 0);
  }, 0);

  return {
    periodo: { desde, hasta },
    resumen: {
      total_ventas: totalGeneral,
      salones_con_venta: filas.length
    },
    filas: filas
  };
}

function reporteVentasCocina(db, desde, hasta) {
  const envios = db
    .prepare(
      `SELECT e.id, e.fecha_envio, e.observaciones, e.estado,
              m.numero AS mesa, s.nombre AS salon, e.items
       FROM envios_cocina e
       JOIN mesas m ON m.id = e.mesa_id
       JOIN salones s ON s.id = m.salon_id
       WHERE date(e.fecha_envio) >= date(?) AND date(e.fecha_envio) <= date(?)
       ORDER BY e.fecha_envio DESC`
    )
    .all(desde, hasta);

  const productoMap = {};
  let totalProductos = 0;

  envios.forEach(function (env) {
    let items = [];
    try {
      items = JSON.parse(env.items || '[]');
    } catch (e) {
      items = [];
    }
    env.items_count = items.length;
    totalProductos += items.length;
    items.forEach(function (it) {
      const nombre = it.nombre || it.producto_nombre || 'Producto';
      const cant = parseInt(it.cantidad, 10) || 1;
      if (!productoMap[nombre]) {
        productoMap[nombre] = { nombre: nombre, cantidad: 0, envios: 0 };
      }
      productoMap[nombre].cantidad += cant;
      productoMap[nombre].envios += 1;
    });
  });

  const porProducto = Object.values(productoMap).sort(function (a, b) {
    return b.cantidad - a.cantidad;
  });

  return {
    periodo: { desde, hasta },
    resumen: {
      envios_cocina: envios.length,
      productos_enviados: totalProductos
    },
    por_producto: porProducto,
    detalle_envios: envios.map(function (e) {
      return {
        id: e.id,
        fecha_envio: e.fecha_envio,
        salon: e.salon,
        mesa: e.mesa,
        estado: e.estado,
        items_count: e.items_count,
        observaciones: e.observaciones || ''
      };
    })
  };
}

function reporteVentasProductos(db, desde, hasta) {
  const filas = db
    .prepare(
      `SELECT pr.id, pr.codigo, pr.nombre, f.nombre AS familia,
              SUM(cd.cantidad) AS cantidad,
              COALESCE(SUM(cd.subtotal), 0) AS total,
              AVG(cd.precio_unitario) AS precio_promedio
       FROM comanda_detalles cd
       JOIN productos pr ON pr.id = cd.producto_id
       LEFT JOIN familias f ON f.id = pr.familia_id
       JOIN comandas c ON c.id = cd.comanda_id
       WHERE cd.estado = 'cobrado'
         AND date(c.fecha_cierre) >= date(?) AND date(c.fecha_cierre) <= date(?)
       GROUP BY pr.id
       ORDER BY total DESC`
    )
    .all(desde, hasta);

  const totalGeneral = filas.reduce(function (s, f) {
    return s + (f.total || 0);
  }, 0);
  const unidades = filas.reduce(function (s, f) {
    return s + (f.cantidad || 0);
  }, 0);

  return {
    periodo: { desde, hasta },
    resumen: {
      total_ventas: totalGeneral,
      unidades_vendidas: unidades,
      productos_distintos: filas.length
    },
    filas: filas
  };
}

function reporteExistencia(db) {
  const rows = db
    .prepare(
      `SELECT p.id, p.codigo, p.nombre, p.stock_actual, p.stock_minimo, p.precio_venta,
              p.unidad_medida, f.nombre AS familia_nombre
       FROM productos p
       LEFT JOIN familias f ON f.id = p.familia_id
       WHERE p.activo = 1
       ORDER BY f.orden, p.nombre`
    )
    .all();

  const reservadoStmt = db.prepare(
    `SELECT COALESCE(SUM(cd.cantidad), 0) AS t
     FROM comanda_detalles cd
     INNER JOIN comandas c ON c.id = cd.comanda_id AND c.estado = 'abierta'
     WHERE cd.producto_id = ?`
  );

  const filas = rows.map(function (p) {
    const reservado = reservadoStmt.get(p.id).t;
    const disponible = p.stock_actual - reservado;
    return {
      id: p.id,
      codigo: p.codigo,
      nombre: p.nombre,
      familia_nombre: p.familia_nombre,
      stock_actual: p.stock_actual,
      stock_reservado: reservado,
      stock_disponible: disponible,
      stock_minimo: p.stock_minimo,
      unidad_medida: p.unidad_medida,
      precio_venta: p.precio_venta,
      bajo_minimo: p.stock_actual <= p.stock_minimo,
      sin_stock: disponible <= 0
    };
  });

  const bajoMinimo = filas.filter(function (f) {
    return f.bajo_minimo;
  }).length;
  const sinStock = filas.filter(function (f) {
    return f.sin_stock;
  }).length;

  return {
    resumen: {
      productos_activos: filas.length,
      bajo_minimo: bajoMinimo,
      sin_stock: sinStock
    },
    filas: filas
  };
}

function obtenerReporte(db, tipo, query) {
  const { desde, hasta } = parsePeriodo(query);

  switch (tipo) {
    case 'cierre-caja':
    case 'resumen':
      return { ok: true, tipo: 'cierre-caja', ...reporteCierreCaja(db, desde, hasta) };
    case 'ventas-salones':
      return { ok: true, tipo: tipo, ...reporteVentasSalones(db, desde, hasta) };
    case 'ventas-cocina':
      return { ok: true, tipo: tipo, ...reporteVentasCocina(db, desde, hasta) };
    case 'ventas-productos':
      return { ok: true, tipo: tipo, ...reporteVentasProductos(db, desde, hasta) };
    case 'existencia':
      return { ok: true, tipo: tipo, ...reporteExistencia(db) };
    default:
      return null;
  }
}

module.exports = {
  parsePeriodo,
  obtenerReporte
};
