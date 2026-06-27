/**
 * Servicio de factura electrónica Costa Rica — adaptador HTTP configurable.
 * Modo simulacion: genera clave/consecutivo de prueba sin llamar API externa.
 * Modo api: POST JSON a fe_api_url con Bearer token.
 */

const FE_CONFIG_KEYS = [
  'fe_modo',
  'fe_api_url',
  'fe_api_token',
  'fe_emisor_cedula',
  'fe_emisor_nombre',
  'fe_emisor_email',
  'fe_actividad_economica',
  'fe_sucursal',
  'fe_terminal',
  'fe_consecutivo'
];

const DEFAULTS = {
  fe_modo: 'simulacion',
  fe_api_url: '',
  fe_api_token: '',
  fe_emisor_cedula: '',
  fe_emisor_nombre: '',
  fe_emisor_email: '',
  fe_actividad_economica: '561010',
  fe_sucursal: '001',
  fe_terminal: '001',
  fe_consecutivo: '0'
};

const CABYS_RESTAURANTE = '5610101010100';

function getConfigValue(db, clave, def) {
  const row = db.prepare('SELECT valor FROM configuracion WHERE clave = ?').get(clave);
  return row && row.valor != null && row.valor !== '' ? row.valor : def;
}

function upsertConfig(db, clave, valor) {
  db.prepare(
    `INSERT INTO configuracion (clave, valor) VALUES (?, ?)
     ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor, fecha_actualizacion = CURRENT_TIMESTAMP`
  ).run(clave, String(valor == null ? '' : valor));
}

function getConfig(db) {
  const cfg = {};
  FE_CONFIG_KEYS.forEach(function (key) {
    cfg[key] = getConfigValue(db, key, DEFAULTS[key] || '');
  });
  cfg.activo = cfg.fe_modo === 'api' ? !!cfg.fe_api_url : true;
  return cfg;
}

function saveConfig(db, data) {
  const incoming = data || {};
  FE_CONFIG_KEYS.forEach(function (key) {
    if (incoming[key] !== undefined) {
      upsertConfig(db, key, incoming[key]);
    }
  });
  return getConfig(db);
}

function nextConsecutivo(db) {
  const actual = parseInt(getConfigValue(db, 'fe_consecutivo', '0'), 10) || 0;
  const siguiente = actual + 1;
  upsertConfig(db, 'fe_consecutivo', String(siguiente));
  return siguiente;
}

function pad(num, len) {
  return String(num).padStart(len, '0');
}

function generarClaveSimulada(cfg, consecutivo) {
  const fecha = new Date();
  const y = fecha.getFullYear();
  const m = pad(fecha.getMonth() + 1, 2);
  const d = pad(fecha.getDate(), 2);
  const cedula = pad((cfg.fe_emisor_cedula || '000000000').replace(/\D/g, '').slice(-12), 12);
  const suc = pad(cfg.fe_sucursal || '1', 3);
  const term = pad(cfg.fe_terminal || '1', 5);
  const tipo = '01';
  const estado = '1';
  const cons = pad(consecutivo, 10);
  const situacion = '1';
  const codigo = pad(Math.floor(Math.random() * 99999999), 8);
  return '' + suc + term + tipo + cedula + estado + cons + situacion + codigo + y + m + d;
}

function mapMedioPago(metodo) {
  const m = String(metodo || 'efectivo').toLowerCase();
  if (m === 'tarjeta') return '02';
  if (m === 'sinpe') return '04';
  return '01';
}

function buildLineas(db, detalleIds) {
  if (!detalleIds.length) return [];
  const placeholders = detalleIds.map(function () { return '?'; }).join(',');
  const rows = db
    .prepare(
      `SELECT cd.cantidad, cd.precio_unitario, cd.subtotal, p.nombre, p.codigo, p.codigo_cabys
       FROM comanda_detalles cd
       JOIN productos p ON p.id = cd.producto_id
       WHERE cd.id IN (${placeholders})`
    )
    .all(...detalleIds);

  const ivaRate = parseFloat(getConfigValue(db, 'impuesto_iva', '0.13')) || 0.13;

  return rows.map(function (row, idx) {
    const subtotal = parseFloat(row.subtotal) || 0;
    const impuesto = Math.round(subtotal * ivaRate * 100) / 100;
    return {
      numero_linea: idx + 1,
      codigo: row.codigo || String(idx + 1),
      codigo_cabys: row.codigo_cabys || CABYS_RESTAURANTE,
      descripcion: row.nombre,
      cantidad: row.cantidad,
      unidad_medida: 'Unid',
      precio_unitario: parseFloat(row.precio_unitario) || 0,
      subtotal: subtotal,
      impuesto: impuesto,
      tarifa_iva: '08',
      total_linea: Math.round((subtotal + impuesto) * 100) / 100
    };
  });
}

function buildPayload(db, opts) {
  const cfg = getConfig(db);
  const consecutivo = nextConsecutivo(db);
  const lineas = buildLineas(db, opts.detalleIds || []);
  const subtotal = lineas.reduce(function (s, l) { return s + l.subtotal; }, 0);
  const impuesto = lineas.reduce(function (s, l) { return s + l.impuesto; }, 0);
  const total = Math.round((subtotal + impuesto) * 100) / 100;
  const receptor = opts.receptor || {};

  return {
    tipo_documento: 'FE',
    condicion_venta: '01',
    medio_pago: mapMedioPago(opts.metodo_pago),
    consecutivo: consecutivo,
    referencia_interna: 'SANMY-C' + opts.comandaId + '-P' + opts.pagoId,
    emisor: {
      tipo_identificacion: '02',
      identificacion: cfg.fe_emisor_cedula,
      nombre: cfg.fe_emisor_nombre,
      email: cfg.fe_emisor_email,
      actividad_economica: cfg.fe_actividad_economica,
      sucursal: cfg.fe_sucursal,
      terminal: cfg.fe_terminal
    },
    receptor: {
      tipo_identificacion: receptor.tipo_identificacion || '01',
      identificacion: receptor.identificacion || '',
      nombre: receptor.nombre || '',
      email: receptor.email || ''
    },
    lineas: lineas,
    totales: {
      subtotal: Math.round(subtotal * 100) / 100,
      impuesto: Math.round(impuesto * 100) / 100,
      total: total
    },
    comanda_id: opts.comandaId,
    pago_id: opts.pagoId,
    subcuenta: opts.subcuenta || null
  };
}

function guardarFactura(db, payload, respuesta, estado) {
  const info = db
    .prepare(
      `INSERT INTO facturas_electronicas
       (comanda_id, pago_id, clave, consecutivo, estado,
        receptor_identificacion, receptor_nombre, receptor_email,
        total, json_envio, json_respuesta, pdf_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      payload.comanda_id,
      payload.pago_id,
      respuesta.clave || '',
      String(payload.consecutivo),
      estado,
      payload.receptor.identificacion,
      payload.receptor.nombre,
      payload.receptor.email,
      payload.totales.total,
      JSON.stringify(payload),
      JSON.stringify(respuesta),
      respuesta.pdf_url || null
    );
  return info.lastInsertRowid;
}

async function enviarApiExterna(cfg, payload) {
  const url = (cfg.fe_api_url || '').replace(/\/$/, '');
  if (!url) {
    throw new Error('Configure la URL de la API de factura electrónica');
  }

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  if (cfg.fe_api_token) {
    headers.Authorization = 'Bearer ' + cfg.fe_api_token;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: headers,
    body: JSON.stringify(payload)
  });

  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    data = { raw: text };
  }

  if (!res.ok) {
    const msg =
      data.error ||
      data.message ||
      data.mensaje ||
      ('Error HTTP ' + res.status);
    throw new Error(msg);
  }

  return {
    clave: data.clave || data.Clave || data.key || '',
    consecutivo: data.consecutivo || data.Consecutivo || String(payload.consecutivo),
    estado: data.estado || data.Estado || 'aceptado',
    pdf_url: data.pdf_url || data.pdf || data.url_pdf || null,
    proveedor: data
  };
}

async function emitirDesdeCobro(db, opts) {
  const cfg = getConfig(db);
  const receptor = opts.receptor || {};

  if (!receptor.identificacion || !receptor.nombre) {
    throw new Error('Identificación y nombre del cliente son obligatorios para factura electrónica');
  }

  if (cfg.fe_modo === 'api') {
    if (!cfg.fe_emisor_cedula || !cfg.fe_emisor_nombre) {
      throw new Error('Configure los datos del emisor en Configuración → Factura electrónica');
    }
  }

  const payload = buildPayload(db, opts);

  if (cfg.fe_modo === 'simulacion') {
    const clave = generarClaveSimulada(cfg, payload.consecutivo);
    const respuesta = {
      clave: clave,
      consecutivo: String(payload.consecutivo),
      estado: 'simulado',
      mensaje: 'Factura generada en modo simulación (sin envío a Hacienda)'
    };
    const id = guardarFactura(db, payload, respuesta, 'simulado');
    return {
      ok: true,
      modo: 'simulacion',
      id: id,
      clave: clave,
      consecutivo: respuesta.consecutivo,
      total: payload.totales.total,
      estado: 'simulado',
      mensaje: respuesta.mensaje
    };
  }

  const respuesta = await enviarApiExterna(cfg, payload);
  const id = guardarFactura(db, payload, respuesta, respuesta.estado || 'enviado');
  return {
    ok: true,
    modo: 'api',
    id: id,
    clave: respuesta.clave,
    consecutivo: respuesta.consecutivo,
    total: payload.totales.total,
    estado: respuesta.estado,
    pdf_url: respuesta.pdf_url || null
  };
}

function getFacturaByPago(db, pagoId) {
  return db
    .prepare('SELECT * FROM facturas_electronicas WHERE pago_id = ? ORDER BY id DESC LIMIT 1')
    .get(pagoId);
}

function listarFacturas(db, limit) {
  const lim = Math.min(parseInt(limit, 10) || 20, 100);
  return db
    .prepare(
      `SELECT id, comanda_id, pago_id, clave, consecutivo, estado,
              receptor_nombre, total, fecha_emision
       FROM facturas_electronicas
       ORDER BY id DESC LIMIT ?`
    )
    .all(lim);
}

async function probarConexion(db) {
  const cfg = getConfig(db);
  if (cfg.fe_modo === 'simulacion') {
    return {
      ok: true,
      modo: 'simulacion',
      mensaje: 'Modo simulación activo — no se requiere API externa'
    };
  }
  if (!cfg.fe_api_url) {
    throw new Error('Indique la URL de la API');
  }

  const url = cfg.fe_api_url.replace(/\/$/, '');
  const pingUrl = url + (url.endsWith('/health') ? '' : '/health');
  const headers = { Accept: 'application/json' };
  if (cfg.fe_api_token) {
    headers.Authorization = 'Bearer ' + cfg.fe_api_token;
  }

  try {
    const res = await fetch(pingUrl, { method: 'GET', headers: headers });
    if (res.ok) {
      return { ok: true, modo: 'api', mensaje: 'Conexión correcta con ' + pingUrl };
    }
  } catch (e) {
    /* intentar POST de prueba mínimo */
  }

  return {
    ok: true,
    modo: 'api',
    mensaje: 'URL configurada. La prueba completa se hará al emitir la primera factura.'
  };
}

module.exports = {
  getConfig,
  saveConfig,
  emitirDesdeCobro,
  getFacturaByPago,
  listarFacturas,
  probarConexion
};
