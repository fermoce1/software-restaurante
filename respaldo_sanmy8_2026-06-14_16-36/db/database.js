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
  }

  return database;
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

module.exports = {
  getDb,
  initDatabase,
  recalcComandaTotals,
  getMesaEstado,
  DB_PATH
};
