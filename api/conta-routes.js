const express = require('express');
const path = require('path');
const fs = require('fs');
const { getDb, backupDatabase, DATA_DIR } = require('../db/database-conta');
const contaService = require('./conta-service');
const contaD104 = require('./conta-d104');

const router = express.Router();

router.get('/health', (req, res) => {
  res.json({ ok: true, servicio: 'Sanmy Conta API', version: '1.0.0' });
});

router.get('/resumen', (req, res) => {
  try {
    const db = getDb();
    res.json(contaService.resumenDashboard(db));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas', (req, res) => {
  try {
    const db = getDb();
    res.json({ filas: contaService.listarEmpresas(db) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/empresas', (req, res) => {
  try {
    const db = getDb();
    const empresa = contaService.crearEmpresa(db, req.body);
    res.status(201).json({ ok: true, empresa });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/empresas/:id', (req, res) => {
  try {
    const db = getDb();
    const empresa = contaService.obtenerEmpresa(db, req.params.id);
    if (!empresa) return res.status(404).json({ error: 'Empresa no encontrada' });
    res.json({ empresa });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/cuentas', (req, res) => {
  try {
    const db = getDb();
    res.json({ filas: contaService.listarCuentas(db, req.params.id) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/asientos/:aid', (req, res) => {
  try {
    const db = getDb();
    const data = contaService.obtenerAsiento(db, req.params.aid);
    if (!data || String(data.asiento.empresa_id) !== String(req.params.id)) {
      return res.status(404).json({ error: 'Asiento no encontrado' });
    }
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/backup', (req, res) => {
  try {
    getDb();
    const info = backupDatabase();
    res.json({ ok: true, ...info });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/backup/descargar/:filename', (req, res) => {
  try {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^sanmy-conta-[\dT-]+\.db$/.test(filename)) {
      return res.status(400).json({ error: 'Archivo no válido' });
    }
    const filePath = path.join(DATA_DIR, 'backups', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Copia no encontrada' });
    }
    res.download(filePath, filename);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/asientos', (req, res) => {
  try {
    const db = getDb();
    res.json({ filas: contaService.listarAsientos(db, req.params.id, req.query) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/empresas/:id/asientos', (req, res) => {
  try {
    const db = getDb();
    const data = contaService.crearAsiento(db, req.params.id, req.body);
    res.status(201).json({ ok: true, ...data });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/empresas/:id/mayor', (req, res) => {
  try {
    const db = getDb();
    res.json(contaService.libroMayor(db, req.params.id, req.query));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/balance', (req, res) => {
  try {
    const db = getDb();
    res.json(contaService.balanceComprobacion(db, req.params.id, req.query));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/resumen', (req, res) => {
  try {
    const db = getDb();
    res.json(contaService.resumenEmpresa(db, req.params.id, req.query));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/empresas/:id/operaciones', (req, res) => {
  try {
    const db = getDb();
    res.json({ filas: contaService.listarOperaciones(db, req.params.id, req.query) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/empresas/:id/operaciones', (req, res) => {
  try {
    const db = getDb();
    const data = contaService.guardarOperacion(db, req.params.id, req.body);
    res.status(201).json({ ok: true, ...data });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/empresas/:id/d104', (req, res) => {
  try {
    const db = getDb();
    const data = contaD104.exportarD104(db, req.params.id, req.query);
    const formato = String(req.query.formato || 'json').toLowerCase();
    const slug = (data.encabezado.cedula || 'empresa').replace(/\W/g, '') || 'empresa';
    const periodo = data.encabezado.periodo.replace('-', '');

    if (formato === 'csv') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="D104-' + slug + '-' + periodo + '.csv"');
      return res.send(contaD104.buildD104Csv(data));
    }
    if (formato === 'detalle') {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="D104-detalle-' + slug + '-' + periodo + '.csv"');
      return res.send(contaD104.buildD104DetalleCsv(data));
    }
    res.json(data);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/empresas/:id/importar', (req, res) => {
  try {
    const db = getDb();
    const filas = req.body.filas || req.body.rows || [];
    const result = contaD104.importarOperaciones(db, req.params.id, filas);
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
