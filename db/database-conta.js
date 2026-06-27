const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'sanmy-conta.db');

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

function migrateConta(database) {
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='conta_empresas'"
    )
    .get();
  if (!exists) {
    database.exec(`
      CREATE TABLE conta_empresas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nombre TEXT NOT NULL,
        cedula_juridica TEXT,
        nombre_comercial TEXT,
        actividad_economica TEXT,
        regimen TEXT DEFAULT 'tradicional',
        email TEXT,
        telefono TEXT,
        direccion TEXT,
        activa INTEGER DEFAULT 1,
        fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE conta_cuentas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        empresa_id INTEGER NOT NULL,
        codigo TEXT NOT NULL,
        nombre TEXT NOT NULL,
        tipo TEXT NOT NULL,
        nivel INTEGER DEFAULT 1,
        padre_codigo TEXT,
        acepta_movimiento INTEGER DEFAULT 1,
        activa INTEGER DEFAULT 1,
        UNIQUE(empresa_id, codigo),
        FOREIGN KEY (empresa_id) REFERENCES conta_empresas(id)
      );
      CREATE TABLE conta_asientos (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        empresa_id INTEGER NOT NULL,
        numero INTEGER NOT NULL,
        fecha DATE NOT NULL,
        concepto TEXT NOT NULL,
        tipo TEXT DEFAULT 'diario',
        periodo_mes INTEGER,
        periodo_anio INTEGER,
        usuario_id INTEGER,
        fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (empresa_id) REFERENCES conta_empresas(id)
      );
      CREATE TABLE conta_asiento_lineas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asiento_id INTEGER NOT NULL,
        cuenta_id INTEGER NOT NULL,
        debe DECIMAL(14,2) DEFAULT 0,
        haber DECIMAL(14,2) DEFAULT 0,
        detalle TEXT,
        FOREIGN KEY (asiento_id) REFERENCES conta_asientos(id) ON DELETE CASCADE,
        FOREIGN KEY (cuenta_id) REFERENCES conta_cuentas(id)
      );
    `);
  }
}

function initDatabase() {
  const database = getDb();
  migrateConta(database);
  migrateOperaciones(database);
  return database;
}

function migrateOperaciones(database) {
  const exists = database
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='conta_operaciones'"
    )
    .get();
  if (!exists) {
    database.exec(`
      CREATE TABLE conta_operaciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        empresa_id INTEGER NOT NULL,
        tipo TEXT NOT NULL,
        fecha DATE NOT NULL,
        detalle TEXT,
        nombre_tercero TEXT,
        cedula_tercero TEXT,
        monto_exento DECIMAL(14,2) DEFAULT 0,
        monto_gravado DECIMAL(14,2) DEFAULT 0,
        tarifa_iva DECIMAL(6,4) DEFAULT 0.13,
        monto_iva DECIMAL(14,2) DEFAULT 0,
        total DECIMAL(14,2) DEFAULT 0,
        forma_pago TEXT,
        medio_pago TEXT,
        categoria TEXT,
        asiento_id INTEGER,
        periodo_mes INTEGER,
        periodo_anio INTEGER,
        fecha_registro DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (empresa_id) REFERENCES conta_empresas(id),
        FOREIGN KEY (asiento_id) REFERENCES conta_asientos(id)
      );
    `);
  }
}

function backupDatabase() {
  const backupDir = path.join(DATA_DIR, 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = 'sanmy-conta-' + stamp + '.db';
  const dest = path.join(backupDir, filename);
  fs.copyFileSync(DB_PATH, dest);
  return { filename, path: dest, carpeta: backupDir };
}

module.exports = {
  getDb,
  initDatabase,
  backupDatabase,
  DB_PATH,
  DATA_DIR
};
