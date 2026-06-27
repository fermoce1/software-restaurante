/**
 * Registro y consulta de gastos operativos
 */
function parsePeriodo(query) {
  const hoy = new Date().toISOString().slice(0, 10);
  return {
    desde: (query.desde || hoy).slice(0, 10),
    hasta: (query.hasta || hoy).slice(0, 10)
  };
}

function listarGastos(db, query) {
  const { desde, hasta } = parsePeriodo(query);
  const filas = db
    .prepare(
      `SELECT g.id, g.concepto, g.monto, g.categoria, g.metodo_pago, g.usuario_id,
              g.observaciones, g.fecha,
              TRIM(u.nombre || ' ' || IFNULL(u.apellido, '')) AS usuario_nombre
       FROM gastos g
       LEFT JOIN usuarios u ON u.id = g.usuario_id
       WHERE date(g.fecha) >= date(?) AND date(g.fecha) <= date(?)
       ORDER BY g.fecha DESC, g.id DESC`
    )
    .all(desde, hasta);

  const totalRow = db
    .prepare(
      `SELECT COALESCE(SUM(monto), 0) AS total, COUNT(*) AS cantidad
       FROM gastos
       WHERE date(fecha) >= date(?) AND date(fecha) <= date(?)`
    )
    .get(desde, hasta);

  return {
    desde,
    hasta,
    filas,
    total_gastos: totalRow.total || 0,
    cantidad: totalRow.cantidad || 0
  };
}

function crearGasto(db, datos) {
  const concepto = String(datos.concepto || '').trim();
  const monto = Number(datos.monto);
  if (!concepto) {
    throw new Error('El concepto es obligatorio');
  }
  if (!monto || monto <= 0) {
    throw new Error('El monto debe ser mayor a cero');
  }

  const categorias = ['general', 'insumos', 'servicios', 'nomina', 'otro'];
  const metodos = ['efectivo', 'tarjeta', 'sinpe', 'otro'];
  const categoria = categorias.includes(datos.categoria) ? datos.categoria : 'general';
  const metodoPago = metodos.includes(datos.metodo_pago) ? datos.metodo_pago : 'efectivo';
  const observaciones = String(datos.observaciones || '').trim() || null;
  const usuarioId = datos.usuario_id ? Number(datos.usuario_id) : null;

  const result = db
    .prepare(
      `INSERT INTO gastos (concepto, monto, categoria, metodo_pago, usuario_id, observaciones)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(concepto, monto, categoria, metodoPago, usuarioId, observaciones);

  return db.prepare('SELECT * FROM gastos WHERE id = ?').get(result.lastInsertRowid);
}

module.exports = {
  listarGastos,
  crearGasto
};
