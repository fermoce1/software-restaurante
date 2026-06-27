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
    migrateSubcuentas(database);
    seedExpressSalon(database);
    migrateImpresoras(database);
    migrateFacturaElectronica(database);
    migrateProductosCabys(database);
    migrateGastos(database);
    migrateCreditosClientes(database);
  }

  return database;
}

function migrateCreditosClientes(database) {
  const clientes = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='clientes'"
    )
    .get();
  if (!clientes) {
    database.exec(`
      CREATE TABLE clientes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre VARCHAR(200) NOT NULL,
        documento VARCHAR(50),
        telefono VARCHAR(30),
        notas TEXT,
        activo INTEGER DEFAULT 1,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      INSERT INTO clientes (nombre, documento, telefono) VALUES
      ('Cliente general', '', ''),
      ('Cliente frecuente', '', '');
    `);
  }

  const cuentas = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='cuentas_credito'"
    )
    .get();
  if (!cuentas) {
    database.exec(`
      CREATE TABLE cuentas_credito (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        comanda_id INTEGER NOT NULL,
        cliente_id INTEGER NOT NULL,
        subcuenta INTEGER DEFAULT 1,
        tipo_venta VARCHAR(20) NOT NULL DEFAULT 'credito',
        total DECIMAL(10,2) NOT NULL,
        monto_pagado DECIMAL(10,2) DEFAULT 0,
        saldo_pendiente DECIMAL(10,2) NOT NULL,
        estado VARCHAR(20) DEFAULT 'pendiente',
        fecha_vencimiento DATE,
        observaciones TEXT,
        usuario_id INTEGER,
        mesa_numero VARCHAR(20),
        salon_nombre VARCHAR(100),
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
        fecha_cierre DATETIME,
        FOREIGN KEY (comanda_id) REFERENCES comandas(id),
        FOREIGN KEY (cliente_id) REFERENCES clientes(id),
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
      );
      CREATE INDEX idx_cuentas_credito_estado ON cuentas_credito(estado);
      CREATE TABLE cuenta_credito_abonos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cuenta_id INTEGER NOT NULL,
        monto DECIMAL(10,2) NOT NULL,
        metodo_pago VARCHAR(50),
        tipo VARCHAR(20) DEFAULT 'abono',
        usuario_id INTEGER,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (cuenta_id) REFERENCES cuentas_credito(id) ON DELETE CASCADE
      );
      CREATE INDEX idx_cuenta_abonos_cuenta ON cuenta_credito_abonos(cuenta_id);
    `);
  }

  const pagosCols = database.prepare('PRAGMA table_info(pagos)').all();
  if (!pagosCols.some((c) => c.name === 'tipo_pago')) {
    database.exec(
      "ALTER TABLE pagos ADD COLUMN tipo_pago VARCHAR(20) DEFAULT 'contado'"
    );
  }
  if (!pagosCols.some((c) => c.name === 'cuenta_credito_id')) {
    database.exec('ALTER TABLE pagos ADD COLUMN cuenta_credito_id INTEGER');
  }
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

function migrateSubcuentas(database) {
  const cols = database.prepare('PRAGMA table_info(comanda_detalles)').all();
  const names = cols.map((c) => c.name);
  if (!names.includes('subcuenta')) {
    database.exec(
      'ALTER TABLE comanda_detalles ADD COLUMN subcuenta INTEGER NOT NULL DEFAULT 1'
    );
  }
}

function migrateProductosCabys(database) {
  const cols = database.prepare('PRAGMA table_info(productos)').all();
  const names = cols.map((c) => c.name);
  if (!names.includes('codigo_cabys')) {
    database.exec(
      "ALTER TABLE productos ADD COLUMN codigo_cabys TEXT DEFAULT '5610101010100'"
    );
  }
}

function migrateGastos(database) {
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='gastos'"
    )
    .get();
  if (!exists) {
    database.exec(`
      CREATE TABLE gastos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        concepto TEXT NOT NULL,
        monto DECIMAL(10,2) NOT NULL,
        categoria TEXT DEFAULT 'general',
        metodo_pago TEXT DEFAULT 'efectivo',
        usuario_id INTEGER,
        observaciones TEXT,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
      )
    `);
  }
}

function migrateFacturaElectronica(database) {
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='facturas_electronicas'"
    )
    .get();
  if (!exists) {
    database.exec(`
      CREATE TABLE facturas_electronicas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        comanda_id INTEGER,
        pago_id INTEGER,
        clave TEXT,
        consecutivo TEXT,
        estado TEXT DEFAULT 'pendiente',
        receptor_identificacion TEXT,
        receptor_nombre TEXT,
        receptor_email TEXT,
        total DECIMAL(10,2),
        json_envio TEXT,
        json_respuesta TEXT,
        pdf_url TEXT,
        fecha_emision DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (comanda_id) REFERENCES comandas(id)
      )
    `);
  }

  const defaults = {
    fe_modo: 'simulacion',
    fe_sucursal: '001',
    fe_terminal: '001',
    fe_actividad_economica: '561010',
    fe_consecutivo: '0'
  };
  Object.keys(defaults).forEach(function (clave) {
    const row = database
      .prepare('SELECT valor FROM configuracion WHERE clave = ?')
      .get(clave);
    if (!row) {
      database
        .prepare('INSERT INTO configuracion (clave, valor) VALUES (?, ?)')
        .run(clave, defaults[clave]);
    }
  });
}

const DETALLE_ABIERTO_SQL =
  "estado NOT IN ('cobrado', 'cancelado')";

function calcTotalesDesdeSubtotal(subtotal) {
  const database = getDb();
  const ivaConfig = database
    .prepare('SELECT valor FROM configuracion WHERE clave = ?')
    .get('impuesto_iva');
  const ivaRate = parseFloat(ivaConfig?.valor || '0.13');
  const iva = Math.round(subtotal * ivaRate * 100) / 100;
  const total = Math.round((subtotal + iva) * 100) / 100;
  return { subtotal, iva, total };
}

function recalcComandaTotals(comandaId) {
  const database = getDb();
  const rows = database
    .prepare(
      `SELECT SUM(subtotal) AS subtotal FROM comanda_detalles
       WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}`
    )
    .get(comandaId);

  const subtotal = rows.subtotal || 0;
  const { iva, total } = calcTotalesDesdeSubtotal(subtotal);

  database
    .prepare('UPDATE comandas SET subtotal = ?, iva = ?, total = ? WHERE id = ?')
    .run(subtotal, iva, total, comandaId);

  return { subtotal, iva, total };
}

function getMesaEstado(mesaId) {
  const database = getDb();
  const comanda = database
    .prepare(
      "SELECT id FROM comandas WHERE mesa_id = ? AND estado = 'abierta' ORDER BY id DESC LIMIT 1"
    )
    .get(mesaId);

  if (comanda) {
    const stats = database
      .prepare(
        `SELECT COUNT(DISTINCT subcuenta) AS cuentas,
                COALESCE(SUM(subtotal), 0) AS subtotal
         FROM comanda_detalles
         WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}`
      )
      .get(comanda.id);
    const totales = calcTotalesDesdeSubtotal(stats.subtotal || 0);
    let texto = 'Cuenta';
    if (stats.cuentas > 1) {
      texto = stats.cuentas + ' cuentas';
    }
    return {
      estado: 'ocupada',
      texto,
      comanda_id: comanda.id,
      total: totales.total,
      cuentas_abiertas: stats.cuentas || 0
    };
  }
  return {
    estado: 'disponible',
    texto: 'Libre',
    comanda_id: null,
    total: 0,
    cuentas_abiertas: 0
  };
}

function getStockReservadoEnComandasAbiertas(database, productoId) {
  const row = database
    .prepare(
      `SELECT COALESCE(SUM(cd.cantidad), 0) AS reservado
       FROM comanda_detalles cd
       INNER JOIN comandas c ON c.id = cd.comanda_id AND c.estado = 'abierta'
       WHERE cd.producto_id = ? AND cd.estado NOT IN ('cobrado', 'cancelado')`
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

function descontarStockPorDetalles(detalles, comandaId, usuarioId) {
  const database = getDb();
  const agrupado = {};
  detalles.forEach(function (d) {
    if (!agrupado[d.producto_id]) {
      agrupado[d.producto_id] = 0;
    }
    agrupado[d.producto_id] += d.cantidad;
  });
  const lineas = Object.keys(agrupado).map(function (pid) {
    return { producto_id: parseInt(pid, 10), cantidad: agrupado[pid] };
  });

  const faltantes = [];
  for (const detalle of lineas) {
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

  for (const detalle of lineas) {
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

  return { ok: true, productos_actualizados: lineas.length };
}

function descontarStockPorComanda(comandaId, usuarioId, subcuenta) {
  const database = getDb();
  let sql = `SELECT producto_id, cantidad FROM comanda_detalles
    WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}`;
  const params = [comandaId];
  if (subcuenta) {
    sql += ' AND subcuenta = ?';
    params.push(subcuenta);
  }
  const detalles = database.prepare(sql).all(...params);
  return descontarStockPorDetalles(detalles, comandaId, usuarioId);
}

module.exports = {
  getDb,
  initDatabase,
  recalcComandaTotals,
  getMesaEstado,
  getStockDisponible,
  validarStockParaAgregar,
  descontarStockPorComanda,
  descontarStockPorDetalles,
  calcTotalesDesdeSubtotal,
  registrarMovimientoStock,
  DETALLE_ABIERTO_SQL,
  DB_PATH
};
