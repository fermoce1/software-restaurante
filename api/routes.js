const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const QRCode = require('qrcode');
const { execSync, spawn } = require('child_process');
const {
  getDb,
  recalcComandaTotals,
  getMesaEstado,
  validarStockParaAgregar,
  descontarStockPorComanda,
  descontarStockPorDetalles,
  calcTotalesDesdeSubtotal,
  DETALLE_ABIERTO_SQL,
  DB_PATH
} = require('../db/database');
const { imprimirTicket, imprimirPrueba } = require('./print-service');
const feService = require('./fe-service');
const reportesService = require('./reportes-service');
const gastosService = require('./gastos-service');
const creditosService = require('./creditos-service');

const router = express.Router();

function getConfigValue(db, clave, def = '') {
  const row = db.prepare('SELECT valor FROM configuracion WHERE clave = ?').get(clave);
  return row ? row.valor : def;
}

function upsertConfig(db, clave, valor) {
  db.prepare(
    `INSERT INTO configuracion (clave, valor) VALUES (?, ?)
     ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, fecha_actualizacion = CURRENT_TIMESTAMP`
  ).run(clave, valor);
}

function mapImpresoraRow(row) {
  return {
    ...row,
    activa: row.activa === 1,
    predeterminada: row.predeterminada === 1
  };
}

function getLocalNetworkIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  Object.values(interfaces).forEach(function (iface) {
    iface.forEach(function (addr) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push(addr.address);
      }
    });
  });
  return ips;
}

function pickBestTerminalIp(ips) {
  if (!ips.length) return '';
  const stored = readTerminalIp();
  if (stored && ips.indexOf(stored) >= 0) return stored;
  const hotspot = ips.filter(function (ip) {
    return /^192\.168\.(137|173|43)\./.test(ip);
  });
  if (hotspot.length) return hotspot[0];
  const lan = ips.filter(function (ip) {
    return /^192\.168\./.test(ip) && !/^169\.254\./.test(ip);
  });
  if (lan.length) return lan[0];
  const sane = ips.filter(function (ip) { return !/^169\.254\./.test(ip); });
  return sane.length ? sane[0] : ips[0];
}

const TERMINAL_IP_FILE = path.join(__dirname, '..', 'sanmy-terminal-ip.txt');

function readTerminalIp() {
  try {
    if (fs.existsSync(TERMINAL_IP_FILE)) {
      return fs.readFileSync(TERMINAL_IP_FILE, 'utf8').trim();
    }
  } catch (e) {
    /* ignore */
  }
  return '';
}

function writeTerminalIp(ip) {
  fs.writeFileSync(TERMINAL_IP_FILE, String(ip || '').trim(), 'utf8');
}

function isValidIpv4(ip) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(String(ip || '').trim());
}

function buildTerminalUrl(ip, port) {
  return 'http://' + ip + ':' + port + '/icono-android.html';
}

function resolveTerminalIp(preferred) {
  const ips = getLocalNetworkIPs();
  if (preferred && isValidIpv4(preferred)) return preferred.trim();
  const stored = readTerminalIp();
  if (stored && isValidIpv4(stored) && ips.indexOf(stored) >= 0) return stored;
  return pickBestTerminalIp(ips);
}

router.get('/health', (req, res) => {
  res.json({ ok: true, servicio: 'Sanmy TPV API', version: '1.0.0' });
});

router.get('/red/info', (req, res) => {
  const port = parseInt(process.env.PORT, 10) || 3000;
  const ips = getLocalNetworkIPs();
  const ipPreferida = readTerminalIp();
  const ipActiva = resolveTerminalIp();
  res.json({
    ok: true,
    hostname: os.hostname(),
    port,
    ips,
    ip_preferida: ipPreferida,
    ip_activa: ipActiva,
    url_terminal: ipActiva ? buildTerminalUrl(ipActiva, port) : null,
    urls: ips.map(function (ip) {
      return buildTerminalUrl(ip, port);
    })
  });
});

router.get('/red/terminal', (req, res) => {
  const port = parseInt(process.env.PORT, 10) || 3000;
  const ips = getLocalNetworkIPs();
  const ipPreferida = readTerminalIp();
  const ipActiva = resolveTerminalIp();
  const ipHotspot = ips.find(function (ip) { return /^192\.168\.(137|173|43)\./.test(ip); }) || null;
  const ipRouter = ips.find(function (ip) {
    return /^192\.168\./.test(ip) && !/^192\.168\.(137|173|43)\./.test(ip) && !/^169\.254\./.test(ip);
  }) || null;
  res.json({
    ok: true,
    port,
    ips,
    ip_preferida: ipPreferida,
    ip_activa: ipActiva,
    ip_hotspot: ipHotspot,
    ip_router: ipRouter,
    modo_hotspot: !!ipHotspot,
    url: ipActiva ? buildTerminalUrl(ipActiva, port) : null
  });
});

router.get('/red/wifi-nombre', (req, res) => {
  try {
    const out = execSync('netsh wlan show interfaces', { encoding: 'utf8', windowsHide: true });
    const match = out.match(/^\s*SSID\s*:\s*(.+)$/im);
    const nombre = match && match[1].trim() && match[1].trim() !== '' ? match[1].trim() : null;
    res.json({ ok: true, nombre: nombre || 'Wi-Fi del restaurante (misma que esta PC)' });
  } catch (e) {
    res.json({ ok: true, nombre: 'Wi-Fi del restaurante (misma que esta PC)' });
  }
});

router.post('/red/terminal/ip', (req, res) => {
  const ip = (req.body && req.body.ip ? String(req.body.ip) : '').trim();
  if (!isValidIpv4(ip)) {
    return res.status(400).json({ ok: false, error: 'IP inválida. Ejemplo: 192.168.1.9' });
  }
  writeTerminalIp(ip);
  const port = parseInt(process.env.PORT, 10) || 3000;
  res.json({
    ok: true,
    ip,
    url: buildTerminalUrl(ip, port)
  });
});

router.get('/red/qr.png', async function (req, res) {
  try {
    const port = parseInt(process.env.PORT, 10) || 3000;
    let url = req.query.url ? String(req.query.url).trim() : '';
    if (!url) {
      const ip = resolveTerminalIp(req.query.ip);
      if (!ip) {
        return res.status(400).json({ ok: false, error: 'Sin IP configurada' });
      }
      url = buildTerminalUrl(ip, port);
    }
    res.type('png');
    await QRCode.toFileStream(res, url, { margin: 2, width: 420 });
  } catch (e) {
    res.status(500).json({ ok: false, error: 'No se pudo generar el QR' });
  }
});

router.get('/servidor/estado', (req, res) => {
  const port = parseInt(process.env.PORT, 10) || 3000;
  const ips = getLocalNetworkIPs();
  res.json({
    ok: true,
    activo: true,
    servicio: 'Sanmy TPV API',
    version: '1.0.0',
    hostname: os.hostname(),
    port,
    local_url: 'http://localhost:' + port,
    urls_red: ips.map(function (ip) {
      return 'http://' + ip + ':' + port;
    }),
    bd: DB_PATH
  });
});

router.post('/servidor/abrir-ventana', (req, res) => {
  const root = path.join(__dirname, '..');
  const script = path.join(root, 'instalador', 'ventana-servidor-activo.cmd');

  try {
    spawn(
      'cmd.exe',
      ['/c', 'start', 'Sanmy TPV Servidor', 'cmd', '/k', 'call', script],
      {
        cwd: root,
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      }
    ).unref();
    res.json({
      ok: true,
      mensaje: 'Ventana del servidor abierta en esta PC',
      ya_activo: true
    });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: 'No se pudo abrir la ventana: ' + e.message
    });
  }
});

router.post('/servidor/iniciar', (req, res) => {
  const root = path.join(__dirname, '..');
  const script = path.join(root, 'instalador', 'servidor-sanmy.cmd');
  try {
    spawn(
      'cmd.exe',
      ['/c', 'start', 'Sanmy TPV Servidor', 'cmd', '/k', 'call', script],
      {
        cwd: root,
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      }
    ).unref();
    res.json({ ok: true, mensaje: 'Iniciando servidor en ventana nueva' });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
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
              cd.subtotal, cd.observaciones, cd.estado, cd.subcuenta,
              p.nombre AS producto_nombre, p.icono AS producto_icono,
              f.nombre AS familia_nombre
       FROM comanda_detalles cd
       JOIN productos p ON p.id = cd.producto_id
       LEFT JOIN familias f ON f.id = p.familia_id
       WHERE cd.comanda_id = ? AND cd.estado NOT IN ('cobrado', 'cancelado')
       ORDER BY cd.subcuenta, cd.id`
    )
    .all(comanda.id);

  const subcuentas = db
    .prepare(
      `SELECT subcuenta, COALESCE(SUM(subtotal), 0) AS subtotal
       FROM comanda_detalles
       WHERE comanda_id = ? AND ${DETALLE_ABIERTO_SQL}
       GROUP BY subcuenta
       ORDER BY subcuenta`
    )
    .all(comanda.id)
    .map(function (row) {
      const tot = calcTotalesDesdeSubtotal(row.subtotal || 0);
      return { subcuenta: row.subcuenta, subtotal: tot.subtotal, total: tot.total };
    });

  res.json({ mesa, comanda, detalles, subcuentas });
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
  const subcuenta = parseInt(req.body.subcuenta, 10) || 1;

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

  const stockCheck = validarStockParaAgregar(productoId, cantidad);
  if (!stockCheck.ok) {
    return res.status(400).json({ error: stockCheck.error, stock_disponible: stockCheck.stock_disponible });
  }

  const existente = db
    .prepare(
      "SELECT id, cantidad FROM comanda_detalles WHERE comanda_id = ? AND producto_id = ? AND subcuenta = ? AND (observaciones IS NULL OR observaciones = '')"
    )
    .get(comandaId, productoId, subcuenta);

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
        `INSERT INTO comanda_detalles (comanda_id, producto_id, cantidad, precio_unitario, subtotal, subcuenta)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(comandaId, productoId, cantidad, producto.precio_venta, subtotal, subcuenta);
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

  if (cantidad > detalle.cantidad) {
    const delta = cantidad - detalle.cantidad;
    const stockCheck = validarStockParaAgregar(detalle.producto_id, delta);
    if (!stockCheck.ok) {
      return res.status(400).json({ error: stockCheck.error, stock_disponible: stockCheck.stock_disponible });
    }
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

router.post('/comandas/:comandaId/cobrar', async (req, res) => {
  const db = getDb();
  const comandaId = parseInt(req.params.comandaId, 10);
  const metodoPago = (req.body.metodo_pago || 'efectivo').toLowerCase();
  const usuarioId = parseInt(req.body.usuario_id, 10);
  const montoPagado = parseFloat(req.body.monto_pagado) || 0;
  const subcuenta =
    req.body.subcuenta != null && req.body.subcuenta !== ''
      ? parseInt(req.body.subcuenta, 10)
      : null;

  const comanda = db
    .prepare("SELECT * FROM comandas WHERE id = ? AND estado = 'abierta'")
    .get(comandaId);
  if (!comanda) {
    return res.status(404).json({ error: 'Comanda no encontrada o ya cobrada' });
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
    return res.status(400).json({
      error: subcuenta
        ? 'La cuenta seleccionada no tiene productos pendientes'
        : 'No hay productos pendientes de cobro'
    });
  }

  const subtotalLineas = detalles.reduce(function (s, d) {
    return s + d.subtotal;
  }, 0);
  const totales = calcTotalesDesdeSubtotal(subtotalLineas);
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

  const stockResult = descontarStockPorDetalles(detalles, comandaId, usuarioId);
  if (!stockResult.ok) {
    const nombres = stockResult.faltantes
      .map(function (f) {
        return f.nombre + ' (hay ' + f.stock_actual + ', se necesitan ' + f.necesita + ')';
      })
      .join('; ');
    return res.status(400).json({
      error: 'No hay stock suficiente para completar la venta: ' + nombres,
      faltantes: stockResult.faltantes
    });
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

  const pagosCols = db.prepare('PRAGMA table_info(pagos)').all();
  const hasTipoPago = pagosCols.some((c) => c.name === 'tipo_pago');
  let pagoInfo;
  if (hasTipoPago) {
    pagoInfo = db
      .prepare(
        `INSERT INTO pagos (comanda_id, metodo_pago, monto, monto_efectivo, monto_tarjeta, usuario_id, tipo_pago)
         VALUES (?, ?, ?, ?, ?, ?, 'contado')`
      )
      .run(
        comandaId,
        metodoPago,
        total,
        montoEfectivo || null,
        montoTarjeta || null,
        usuarioId
      );
  } else {
    pagoInfo = db
      .prepare(
        `INSERT INTO pagos (comanda_id, metodo_pago, monto, monto_efectivo, monto_tarjeta, usuario_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        comandaId,
        metodoPago,
        total,
        montoEfectivo || null,
        montoTarjeta || null,
        usuarioId
      );
  }
  const pagoId = pagoInfo.lastInsertRowid;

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

  const vuelto = Math.max(0, montoPagado - total);

  let facturaElectronica = null;
  const feReq = req.body.factura_electronica;
  if (feReq && feReq.emitir) {
    try {
      facturaElectronica = await feService.emitirDesdeCobro(db, {
        comandaId: comandaId,
        pagoId: pagoId,
        subcuenta: subcuenta,
        detalleIds: ids,
        metodo_pago: metodoPago,
        receptor: {
          tipo_identificacion: feReq.tipo_identificacion || '01',
          identificacion: feReq.identificacion || '',
          nombre: feReq.nombre || '',
          email: feReq.email || ''
        }
      });
    } catch (feErr) {
      facturaElectronica = {
        ok: false,
        error: feErr.message || 'Error al emitir factura electrónica'
      };
    }
  }

  res.json({
    ok: true,
    comanda_id: comandaId,
    pago_id: pagoId,
    subcuenta: subcuenta,
    total,
    monto_pagado: metodoPago === 'efectivo' ? montoPagado : total,
    vuelto,
    metodo_pago: metodoPago,
    inventario_actualizado: true,
    mesa_cerrada: mesaCerrada,
    items_pendientes: pendientes,
    factura_electronica: facturaElectronica
  });
});

router.get('/clientes', (req, res) => {
  const db = getDb();
  res.json(creditosService.getClientes(db));
});

router.post('/clientes', (req, res) => {
  const db = getDb();
  const result = creditosService.crearCliente(db, req.body);
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.status(201).json(result.cliente);
});

router.get('/creditos/resumen-hoy', (req, res) => {
  const db = getDb();
  res.json(creditosService.getResumenCreditosHoy(db));
});

router.get('/creditos/pendientes', (req, res) => {
  const db = getDb();
  const tipo = (req.query.tipo || 'all').trim().toLowerCase();
  res.json(creditosService.queryPendientes(db, tipo));
});

router.get('/creditos/:id/abonos', (req, res) => {
  const db = getDb();
  const id = parseInt(req.params.id, 10);
  const cuenta = db.prepare('SELECT id FROM cuentas_credito WHERE id = ?').get(id);
  if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });
  res.json(creditosService.getAbonosCuenta(db, id));
});

router.post('/creditos/:id/abono', (req, res) => {
  const db = getDb();
  const result = creditosService.registrarAbonoCuenta(
    db,
    parseInt(req.params.id, 10),
    req.body
  );
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.json(result);
});

router.post('/comandas/:comandaId/credito', (req, res) => {
  const db = getDb();
  const result = creditosService.registrarCreditoComanda(db, {
    comanda_id: parseInt(req.params.comandaId, 10),
    tipo_venta: req.body.tipo_venta,
    cliente_id: req.body.cliente_id,
    monto_abono: req.body.monto_abono,
    metodo_pago: req.body.metodo_pago,
    subcuenta: req.body.subcuenta,
    usuario_id: req.body.usuario_id,
    fecha_vencimiento: req.body.fecha_vencimiento,
    observaciones: req.body.observaciones
  });
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.json(result);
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
           p.stock_actual, p.stock_minimo,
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

  const productos = db.prepare(query).all(...params).map(function (p) {
    const reservado = db
      .prepare(
        `SELECT COALESCE(SUM(cd.cantidad), 0) AS t
         FROM comanda_detalles cd
         INNER JOIN comandas c ON c.id = cd.comanda_id AND c.estado = 'abierta'
         WHERE cd.producto_id = ?`
      )
      .get(p.id).t;
    return {
      ...p,
      stock_reservado: reservado,
      stock_disponible: p.stock_actual - reservado
    };
  });
  res.json(productos);
});

router.get('/inventario', (req, res) => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.id, p.codigo, p.nombre, p.stock_actual, p.stock_minimo, p.precio_venta,
              f.nombre AS familia_nombre
       FROM productos p
       LEFT JOIN familias f ON f.id = p.familia_id
       WHERE p.activo = 1
       ORDER BY f.orden, p.nombre`
    )
    .all();

  const inventario = rows.map(function (p) {
    const reservado = db
      .prepare(
        `SELECT COALESCE(SUM(cd.cantidad), 0) AS t
         FROM comanda_detalles cd
         INNER JOIN comandas c ON c.id = cd.comanda_id AND c.estado = 'abierta'
         WHERE cd.producto_id = ?`
      )
      .get(p.id).t;
    return {
      ...p,
      stock_reservado: reservado,
      stock_disponible: p.stock_actual - reservado,
      bajo_minimo: p.stock_actual <= p.stock_minimo
    };
  });

  res.json(inventario);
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
      `INSERT INTO productos (familia_id, codigo, nombre, descripcion, precio_venta, icono, stock_actual, stock_minimo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      familiaId,
      codigo,
      nombre,
      req.body.descripcion || `Zona: ${zona}`,
      precio,
      req.body.icono || '🍽️',
      parseInt(req.body.stock_actual, 10) || 0,
      parseInt(req.body.stock_minimo, 10) || 5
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

  if (req.body.stock_actual !== undefined) {
    const stock = parseInt(req.body.stock_actual, 10);
    if (!isNaN(stock) && stock >= 0) {
      db.prepare('UPDATE productos SET stock_actual = ? WHERE id = ?').run(stock, productoId);
    }
  }
  if (req.body.stock_minimo !== undefined) {
    const minimo = parseInt(req.body.stock_minimo, 10);
    if (!isNaN(minimo) && minimo >= 0) {
      db.prepare('UPDATE productos SET stock_minimo = ? WHERE id = ?').run(minimo, productoId);
    }
  }

  res.json({ ok: true, id: productoId, nombre });
});

router.get('/impresoras/sistema', (req, res) => {
  try {
    if (process.platform === 'win32') {
      const out = execSync(
        'powershell -NoProfile -Command "Get-Printer | Select-Object -ExpandProperty Name"',
        { encoding: 'utf8', timeout: 10000 }
      );
      const names = out
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      return res.json(names);
    }
    res.json([]);
  } catch (e) {
    res.json([]);
  }
});

router.get('/impresoras', (req, res) => {
  const db = getDb();
  const impresoras = db
    .prepare('SELECT * FROM impresoras ORDER BY orden, id')
    .all()
    .map(mapImpresoraRow);
  res.json({
    impresoras,
    config: {
      nombre_negocio: getConfigValue(db, 'nombre_negocio', 'Sanmy Restaurantes'),
      pie_ticket: getConfigValue(db, 'impresion_pie_ticket', 'Gracias por su visita'),
      auto_recibo: getConfigValue(db, 'impresion_auto_recibo', '0') === '1',
      auto_cocina: getConfigValue(db, 'impresion_auto_cocina', '0') === '1'
    }
  });
});

router.post('/impresoras', (req, res) => {
  const db = getDb();
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) {
    return res.status(400).json({ error: 'Nombre requerido' });
  }
  const rol = req.body.rol || 'recibo';
  const conexion = req.body.conexion || 'sistema';
  const anchoMm = parseInt(req.body.ancho_mm, 10) || 80;
  const copias = Math.max(1, parseInt(req.body.copias, 10) || 1);
  const activa = req.body.activa ? 1 : 0;
  const predeterminada = req.body.predeterminada ? 1 : 0;
  const orden = parseInt(req.body.orden, 10) || 0;
  const nombreSistema = (req.body.nombre_sistema || '').trim();
  const ip = (req.body.ip || '').trim();
  const puerto = parseInt(req.body.puerto, 10) || 9100;

  if (predeterminada) {
    db.prepare('UPDATE impresoras SET predeterminada = 0').run();
  }

  const info = db
    .prepare(
      `INSERT INTO impresoras (nombre, rol, conexion, nombre_sistema, ip, puerto, ancho_mm, activa, copias, predeterminada, orden)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      nombre,
      rol,
      conexion,
      nombreSistema,
      ip,
      puerto,
      anchoMm,
      activa,
      copias,
      predeterminada,
      orden
    );

  const row = db.prepare('SELECT * FROM impresoras WHERE id = ?').get(info.lastInsertRowid);
  res.json(mapImpresoraRow(row));
});

router.put('/impresoras/:id', (req, res) => {
  const db = getDb();
  const id = parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT * FROM impresoras WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Impresora no encontrada' });
  }

  const nombre = (req.body.nombre || existing.nombre).trim();
  const rol = req.body.rol || existing.rol;
  const conexion = req.body.conexion || existing.conexion;
  const anchoMm =
    req.body.ancho_mm !== undefined
      ? parseInt(req.body.ancho_mm, 10) || 80
      : existing.ancho_mm;
  const copias =
    req.body.copias !== undefined
      ? Math.max(1, parseInt(req.body.copias, 10) || 1)
      : existing.copias;
  const activa =
    req.body.activa !== undefined ? (req.body.activa ? 1 : 0) : existing.activa;
  const predeterminada =
    req.body.predeterminada !== undefined
      ? req.body.predeterminada
        ? 1
        : 0
      : existing.predeterminada;
  const orden =
    req.body.orden !== undefined ? parseInt(req.body.orden, 10) || 0 : existing.orden;
  const nombreSistema =
    req.body.nombre_sistema !== undefined
      ? (req.body.nombre_sistema || '').trim()
      : existing.nombre_sistema;
  const ip =
    req.body.ip !== undefined ? (req.body.ip || '').trim() : existing.ip;
  const puerto =
    req.body.puerto !== undefined
      ? parseInt(req.body.puerto, 10) || 9100
      : existing.puerto;

  if (predeterminada) {
    db.prepare('UPDATE impresoras SET predeterminada = 0').run();
  }

  db.prepare(
    `UPDATE impresoras SET nombre = ?, rol = ?, conexion = ?, nombre_sistema = ?, ip = ?, puerto = ?,
     ancho_mm = ?, activa = ?, copias = ?, predeterminada = ?, orden = ? WHERE id = ?`
  ).run(
    nombre,
    rol,
    conexion,
    nombreSistema,
    ip,
    puerto,
    anchoMm,
    activa,
    copias,
    predeterminada,
    orden,
    id
  );

  const row = db.prepare('SELECT * FROM impresoras WHERE id = ?').get(id);
  res.json(mapImpresoraRow(row));
});

router.delete('/impresoras/:id', (req, res) => {
  const db = getDb();
  const id = parseInt(req.params.id, 10);
  const existing = db.prepare('SELECT id FROM impresoras WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Impresora no encontrada' });
  }
  db.prepare('DELETE FROM impresoras WHERE id = ?').run(id);
  res.json({ ok: true, id });
});

router.put('/impresoras/config', (req, res) => {
  const db = getDb();
  if (req.body.pie_ticket !== undefined) {
    upsertConfig(db, 'impresion_pie_ticket', String(req.body.pie_ticket || ''));
  }
  if (req.body.auto_recibo !== undefined) {
    upsertConfig(db, 'impresion_auto_recibo', req.body.auto_recibo ? '1' : '0');
  }
  if (req.body.auto_cocina !== undefined) {
    upsertConfig(db, 'impresion_auto_cocina', req.body.auto_cocina ? '1' : '0');
  }
  if (req.body.nombre_negocio !== undefined) {
    upsertConfig(db, 'nombre_negocio', String(req.body.nombre_negocio || ''));
  }
  res.json({
    nombre_negocio: getConfigValue(db, 'nombre_negocio', 'Sanmy Restaurantes'),
    pie_ticket: getConfigValue(db, 'impresion_pie_ticket', 'Gracias por su visita'),
    auto_recibo: getConfigValue(db, 'impresion_auto_recibo', '0') === '1',
    auto_cocina: getConfigValue(db, 'impresion_auto_cocina', '0') === '1'
  });
});

router.post('/impresoras/imprimir', async (req, res) => {
  try {
    const db = getDb();
    const result = await imprimirTicket(db, req.body || {});
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Error al imprimir' });
  }
});

router.post('/impresoras/probar', async (req, res) => {
  try {
    const db = getDb();
    const result = await imprimirPrueba(db, req.body || {});
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message || 'Error en prueba de impresion' });
  }
});

router.get('/fe/config', (req, res) => {
  try {
    const db = getDb();
    res.json({ ok: true, config: feService.getConfig(db) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.put('/fe/config', (req, res) => {
  try {
    const db = getDb();
    const config = feService.saveConfig(db, req.body || {});
    res.json({ ok: true, config: config });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/fe/probar', async (req, res) => {
  try {
    const db = getDb();
    const result = await feService.probarConexion(db);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.post('/fe/emitir', async (req, res) => {
  try {
    const db = getDb();
    const body = req.body || {};
    const pagoId = parseInt(body.pago_id, 10);
    if (!pagoId) {
      return res.status(400).json({ error: 'pago_id requerido' });
    }
    const pago = db.prepare('SELECT * FROM pagos WHERE id = ?').get(pagoId);
    if (!pago) {
      return res.status(404).json({ error: 'Pago no encontrado' });
    }
    const existente = feService.getFacturaByPago(db, pagoId);
    if (existente) {
      return res.json({
        ok: true,
        ya_emitida: true,
        clave: existente.clave,
        consecutivo: existente.consecutivo,
        estado: existente.estado
      });
    }
    const detalles = db
      .prepare(
        "SELECT id FROM comanda_detalles WHERE comanda_id = ? AND estado = 'cobrado' ORDER BY id DESC LIMIT 50"
      )
      .all(pago.comanda_id);
    const result = await feService.emitirDesdeCobro(db, {
      comandaId: pago.comanda_id,
      pagoId: pagoId,
      detalleIds: detalles.map(function (d) { return d.id; }),
      metodo_pago: pago.metodo_pago,
      receptor: body.receptor || {}
    });
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/fe/pago/:pagoId', (req, res) => {
  try {
    const db = getDb();
    const pagoId = parseInt(req.params.pagoId, 10);
    const row = feService.getFacturaByPago(db, pagoId);
    if (!row) {
      return res.status(404).json({ error: 'Sin factura electrónica para este pago' });
    }
    res.json({ ok: true, factura: row });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/fe/recientes', (req, res) => {
  try {
    const db = getDb();
    const limit = req.query.limit || 20;
    res.json({ ok: true, facturas: feService.listarFacturas(db, limit) });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/gastos', (req, res) => {
  try {
    const db = getDb();
    res.json(gastosService.listarGastos(db, req.query));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/gastos', (req, res) => {
  try {
    const db = getDb();
    const gasto = gastosService.crearGasto(db, req.body);
    res.status(201).json({ ok: true, gasto });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.get('/reportes/resumen', (req, res) => {
  try {
    const db = getDb();
    res.json(reportesService.obtenerReporte(db, 'cierre-caja', req.query));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.get('/reportes/:tipo', (req, res) => {
  try {
    const db = getDb();
    const data = reportesService.obtenerReporte(db, req.params.tipo, req.query);
    if (!data) {
      return res.status(404).json({ error: 'Tipo de reporte no válido' });
    }
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
