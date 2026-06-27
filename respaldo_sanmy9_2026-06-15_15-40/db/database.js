const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'sanmy.db');
const SCHEMA_PATH = path.join(__dirname, '..', 'database-schema.sql');

let db = null;

function getDb() {
  if (!db) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
  }
  return db;
}

function seedMesas(database) {
  const count = database.prepare('SELECT COUNT(*) AS c FROM mesas').get().c;
  if (count > 0) return;

  const salones = database
    .prepare('SELECT id, nombre FROM salones ORDER BY orden')
    .all();
  const configs = {
    'Salón Principal': { cantidad: 12, prefijo: '' },
    Terraza: { cantidad: 8, prefijo: '' },
    'Sala Privada': { cantidad: 4, prefijo: '' }
  };

  const insert = database.prepare(
    'INSERT INTO mesas (salon_id, numero, capacidad, activa) VALUES (?, ?, 4, 1)'
  );

  salones.forEach((salon) => {
    const cfg = configs[salon.nombre] || { cantidad: 6, prefijo: '' };
    for (let i = 1; i <= cfg.cantidad; i++) {
      insert.run(salon.id, String(i));
    }
  });
}

function initDatabase() {
  const database = getDb();
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='usuarios'"
    )
    .get();

  if (!exists) {
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    database.exec(schema);
    seedMesas(database);
    console.log('Base de datos inicializada con datos de ejemplo.');
  } else {
    seedMesas(database);
    migrateFamilias(database);
    seedExpressSalon(database);
    migrateImpresoras(database);
  }

  return database;
}

function migrateImpresoras(database) {
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='impresoras'"
    )
    .get();
  if (!exists) {
    database.exec(`
      CREATE TABLE impresoras (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        rol TEXT NOT NULL DEFAULT 'recibo',
        conexion TEXT NOT NULL DEFAULT 'sistema',
        nombre_sistema TEXT,
        ip TEXT,
        puerto INTEGER DEFAULT 9100,
        ancho_mm INTEGER DEFAULT 80,
        activa INTEGER DEFAULT 1,
        copias INTEGER DEFAULT 1,
        predeterminada INTEGER DEFAULT 0,
        orden INTEGER DEFAULT 0
      )
    `);
    database
      .prepare(
        `INSERT INTO impresoras (nombre, rol, conexion, nombre_sistema, ancho_mm, activa, copias, predeterminada, orden)
         VALUES (?, ?, ?, ?, ?, 1, 1, 1, 0)`
      )
      .run('Impresora del sistema', 'recibo', 'sistema', '', 80);
    database
      .prepare(
        `INSERT INTO impresoras (nombre, rol, conexion, nombre_sistema, ancho_mm, activa, copias, predeterminada, orden)
         VALUES (?, ?, ?, ?, ?, 1, 1, 0, 1)`
      )
      .run('Cocina (sistema)', 'cocina', 'sistema', '', 80);
  }

  const insertCfg = database.prepare(
    'INSERT OR IGNORE INTO configuracion (clave, valor, descripcion) VALUES (?, ?, ?)'
  );
  insertCfg.run(
    'impresion_pie_ticket',
    'Gracias por su visita',
    'Pie de ticket impreso'
  );
  insertCfg.run(
    'impresion_auto_recibo',
    '0',
    'Imprimir recibo automático al cobrar'
  );
  insertCfg.run(
    'impresion_auto_cocina',
    '0',
    'Imprimir comanda cocina al enviar'
  );
}

function seedExpressSalon(database) {
  let salon = database
    .prepare('SELECT id FROM salones WHERE nombre = ? AND activo = 1')
    .get('Expres');
  let salonId;
  if (!salon) {
    const info = database
      .prepare(
        'INSERT INTO salones (nombre, descripcion, icono, capacidad_maxima, orden) VALUES (?, ?, ?, ?, ?)'
      )
      .run('Expres', 'Venta rápida en mostrador', '⚡', 1, 99);
    salonId = info.lastInsertRowid;
  } else {
    salonId = salon.id;
  }

  const mesa = database
    .prepare('SELECT id FROM mesas WHERE salon_id = ? AND numero = ? AND activa = 1')
    .get(salonId, 'EXP');
  if (!mesa) {
    database
      .prepare('INSERT INTO mesas (salon_id, numero, capacidad, activa) VALUES (?, ?, 1, 1)')
      .run(salonId, 'EXP');
  }
}

function migrateFamilias(database) {
  const cols = database.prepare('PRAGMA table_info(familias)').all();
  const names = cols.map((c) => c.name);
  if (!names.includes('imagen_url')) {
    database.exec('ALTER TABLE familias ADD COLUMN imagen_url TEXT');
  }
  if (!names.includes('mostrar_caja')) {
    database.exec('ALTER TABLE familias ADD COLUMN mostrar_caja INTEGER DEFAULT 1');
  }
}

function recalcComandaTotals(comandaId) {
  const database = getDb();
  const rows = database
    .prepare(
      'SELECT SUM(subtotal) AS subtotal FROM comanda_detalles WHERE comanda_id = ?'
    )
    .get(comandaId);

  const subtotal = rows.subtotal || 0;
  const ivaConfig = database
    .prepare('SELECT valor FROM configuracion WHERE clave = ?')
    .get('impuesto_iva');
  const ivaRate = parseFloat(ivaConfig?.valor || '0.13');
  const iva = Math.round(subtotal * ivaRate * 100) / 100;
  const total = Math.round((subtotal + iva) * 100) / 100;

  database
    .prepare('UPDATE comandas SET subtotal = ?, iva = ?, total = ? WHERE id = ?')
    .run(subtotal, iva, total, comandaId);

  return { subtotal, iva, total };
}

function getMesaEstado(mesaId) {
  const database = getDb();
  const comanda = database
    .prepare(
      "SELECT id, total FROM comandas WHERE mesa_id = ? AND estado = 'abierta' ORDER BY id DESC LIMIT 1"
    )
    .get(mesaId);

  if (comanda) {
    return {
      estado: 'ocupada',
      texto: 'Cuenta',
      comanda_id: comanda.id,
      total: comanda.total
    };
  }
  return { estado: 'disponible', texto: 'Libre', comanda_id: null, total: 0 };
}

function getStockReservadoEnComandasAbiertas(database, productoId) {
  const row = database
    .prepare(
      `SELECT COALESCE(SUM(cd.cantidad), 0) AS reservado
       FROM comanda_detalles cd
       INNER JOIN comandas c ON c.id = cd.comanda_id AND c.estado = 'abierta'
       WHERE cd.producto_id = ?`
    )
    .get(productoId);
  return row ? row.reservado : 0;
}

function getStockDisponible(productoId) {
  const database = getDb();
  const producto = database
    .prepare(
      'SELECT id, nombre, stock_actual, stock_minimo FROM productos WHERE id = ? AND activo = 1'
    )
    .get(productoId);
  if (!producto) return null;
  const reservado = getStockReservadoEnComandasAbiertas(database, productoId);
  return {
    ...producto,
    stock_reservado: reservado,
    stock_disponible: producto.stock_actual - reservado
  };
}

function validarStockParaAgregar(productoId, cantidadAgregar) {
  const info = getStockDisponible(productoId);
  if (!info) {
    return { ok: false, error: 'Producto no encontrado' };
  }
  if (info.stock_disponible < cantidadAgregar) {
    return {
      ok: false,
      error: `Stock insuficiente para "${info.nombre}". Disponible: ${info.stock_disponible}`,
      stock_disponible: info.stock_disponible,
      nombre: info.nombre
    };
  }
  return { ok: true, stock_disponible: info.stock_disponible };
}

function registrarMovimientoStock(
  database,
  productoId,
  tipo,
  cantidad,
  motivo,
  usuarioId
) {
  database
    .prepare(
      `INSERT INTO movimientos_stock (producto_id, tipo, cantidad, motivo, usuario_id)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(productoId, tipo, cantidad, motivo, usuarioId || null);
}

function descontarStockPorComanda(comandaId, usuarioId) {
  const database = getDb();
  const detalles = database
    .prepare(
      `SELECT producto_id, SUM(cantidad) AS cantidad
       FROM comanda_detalles
       WHERE comanda_id = ?
       GROUP BY producto_id`
    )
    .all(comandaId);

  const faltantes = [];
  for (const detalle of detalles) {
    const producto = database
      .prepare('SELECT id, nombre, stock_actual FROM productos WHERE id = ?')
      .get(detalle.producto_id);
    if (!producto) continue;
    if (producto.stock_actual < detalle.cantidad) {
      faltantes.push({
        producto_id: producto.id,
        nombre: producto.nombre,
        stock_actual: producto.stock_actual,
        necesita: detalle.cantidad
      });
    }
  }

  if (faltantes.length) {
    return { ok: false, faltantes };
  }

  const updateStock = database.prepare(
    'UPDATE productos SET stock_actual = stock_actual - ? WHERE id = ?'
  );

  for (const detalle of detalles) {
    updateStock.run(detalle.cantidad, detalle.producto_id);
    registrarMovimientoStock(
      database,
      detalle.producto_id,
      'salida',
      detalle.cantidad,
      `Venta comanda #${comandaId}`,
      usuarioId
    );
  }

  return { ok: true, productos_actualizados: detalles.length };
}

module.exports = {
  getDb,
  initDatabase,
  recalcComandaTotals,
  getMesaEstado,
  getStockDisponible,
  validarStockParaAgregar,
  descontarStockPorComanda,
  registrarMovimientoStock,
  DB_PATH
};
