/**
 * Módulo de impresión Sanmy TPV — tickets recibo, factura, cocina y bar
 */
(function () {
  const CACHE = { impresoras: [], config: {}, loaded: false };

  const ROL_LABELS = {
    recibo: 'Recibo',
    factura: 'Factura',
    cocina: 'Cocina',
    bar: 'Bar',
    general: 'General'
  };

  function rolParaTipo(tipo) {
    if (tipo === 'factura') return 'factura';
    if (tipo === 'cocina') return 'cocina';
    if (tipo === 'bar') return 'bar';
    return 'recibo';
  }

  function puedeImprimirEnServidor() {
    return (
      typeof SanmyAPI !== 'undefined' &&
      window.apiConectada &&
      typeof SanmyAPI.imprimirTicket === 'function'
    );
  }

  async function cargarConfigImpresion() {
    if (typeof SanmyAPI !== 'undefined' && window.apiConectada) {
      try {
        const data = await SanmyAPI.getImpresoras();
        CACHE.impresoras = data.impresoras || [];
        CACHE.config = data.config || {};
        CACHE.loaded = true;
        return data;
      } catch (e) {
        console.warn('cargarConfigImpresion API', e);
      }
    }

    try {
      const raw = localStorage.getItem('sanmy_impresoras_local');
      if (raw) {
        const parsed = JSON.parse(raw);
        CACHE.impresoras = parsed.impresoras || [];
        CACHE.config = parsed.config || {};
        CACHE.loaded = true;
        return parsed;
      }
    } catch (e) {
      console.warn('cargarConfigImpresion local', e);
    }

    CACHE.loaded = true;
    return { impresoras: CACHE.impresoras, config: CACHE.config };
  }

  function obtenerImpresoraPorRol(rol) {
    const activas = CACHE.impresoras.filter(function (p) {
      return p.activa;
    });
    const porRol = activas.find(function (p) {
      return p.rol === rol;
    });
    if (porRol) return porRol;
    const general = activas.find(function (p) {
      return p.rol === 'general';
    });
    if (general) return general;
    const pred = activas.find(function (p) {
      return p.predeterminada;
    });
    if (pred) return pred;
    return activas[0] || null;
  }

  function anchoTicketMm(rol) {
    const imp = obtenerImpresoraPorRol(rol);
    return imp ? imp.ancho_mm || 80 : 80;
  }

  function nombreNegocio() {
    return CACHE.config.nombre_negocio || 'Sanmy Restaurantes';
  }

  function pieTicket() {
    return CACHE.config.pie_ticket || 'Gracias por su visita';
  }

  function tituloDocumento(tipo) {
    if (tipo === 'factura') return 'FACTURA';
    if (tipo === 'cocina') return 'COMANDA COCINA';
    if (tipo === 'bar') return 'COMANDA BAR';
    return 'RECIBO';
  }

  function formatearColones(valor) {
    if (typeof window.formatearColones === 'function') {
      return window.formatearColones(valor);
    }
    return '₡' + Number(valor || 0).toLocaleString('es-CR', { minimumFractionDigits: 2 });
  }

  function construirHtmlDocumento(tipo, datos, opciones) {
    opciones = opciones || {};
    const rol = rolParaTipo(tipo);
    const ancho = opciones.anchoMm || anchoTicketMm(rol);
    const titulo = tituloDocumento(tipo);
    const negocio = nombreNegocio();
    const pie = pieTicket();
    const imp = opciones.impresora || obtenerImpresoraPorRol(rol);
    let lineas = '';
    (datos.items || []).forEach(function (it) {
      lineas +=
        '<tr><td style="padding:2px 0;">' +
        it.cantidad +
        '</td><td style="padding:2px 4px;">' +
        it.nombre +
        '</td><td style="padding:2px 0;text-align:right;">' +
        formatearColones(it.total) +
        '</td></tr>';
    });

    const avisoPrueba = opciones.prueba
      ? '<p style="text-align:center;font-weight:bold;border:1px dashed #333;padding:6px;">PRUEBA DE IMPRESIÓN</p>'
      : '';

    const infoImp =
      imp && (imp.nombre_sistema || imp.ip)
        ? '<p style="font-size:9px;color:#888;">Impresora: ' +
          (imp.nombre_sistema || imp.ip) +
          '</p>'
        : '';

    return (
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' +
      titulo +
      '</title><style>' +
      '@page { size: ' +
      ancho +
      'mm auto; margin: 4mm; }' +
      'body{font-family:Consolas,monospace;padding:8px;font-size:11px;max-width:' +
      ancho +
      'mm;margin:0 auto;}' +
      'h1{font-size:13px;margin:0 0 6px;text-align:center;}' +
      '.negocio{text-align:center;font-weight:bold;margin-bottom:4px;}' +
      'table{width:100%;border-collapse:collapse;}th{text-align:left;border-bottom:1px solid #333;padding:3px 0;font-size:10px;}' +
      '.total{margin-top:8px;font-weight:bold;}' +
      '.pie{text-align:center;font-size:10px;margin-top:10px;border-top:1px dashed #999;padding-top:6px;}' +
      '</style></head><body>' +
      avisoPrueba +
      '<div class="negocio">' +
      negocio +
      '</div>' +
      '<h1>' +
      titulo +
      '</h1>' +
      '<p style="font-size:9px;text-align:center;">' +
      datos.fecha +
      '</p>' +
      '<p>Mesa: ' +
      datos.mesa +
      ' · Salón: ' +
      datos.salon +
      '<br>Atendió: ' +
      datos.empleado +
      '</p>' +
      '<table><thead><tr><th>Cant.</th><th>Producto</th><th style="text-align:right;">Total</th></tr></thead><tbody>' +
      lineas +
      '</tbody></table>' +
      (tipo === 'recibo' || tipo === 'factura'
        ? '<p class="total">Total: ' +
          formatearColones(datos.total) +
          '</p>' +
          '<p>Pagó: ' +
          formatearColones(datos.montoPagado) +
          ' · Vuelto: ' +
          formatearColones(datos.vuelto) +
          '</p>' +
          '<p>Método: ' +
          datos.metodo +
          '</p>'
        : '') +
      '<div class="pie">' +
      pie +
      '</div>' +
      infoImp +
      '</body></html>'
    );
  }

  function imprimirHtml(html) {
    const ventana = window.open('', '_blank', 'width=420,height=640');
    if (!ventana) {
      alert('No se pudo abrir la ventana de impresión. Permita ventanas emergentes.');
      return false;
    }
    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
    ventana.focus();
    setTimeout(function () {
      ventana.print();
      ventana.close();
    }, 350);
    return true;
  }

  async function imprimirEnServidor(tipo, datos, imp, opciones) {
    opciones = opciones || {};
    const payload = {
      tipo: tipo,
      datos: datos,
      prueba: !!opciones.prueba
    };
    if (imp && imp.id) {
      payload.impresora_id = imp.id;
    } else if (imp) {
      payload.impresora = imp;
    }
    if (imp && imp.copias) {
      payload.copias = imp.copias;
    }
    return SanmyAPI.imprimirTicket(payload);
  }

  async function imprimirDocumento(tipo, datos) {
    const rol = rolParaTipo(tipo);
    const imp = obtenerImpresoraPorRol(rol);

    if (puedeImprimirEnServidor()) {
      try {
        await imprimirEnServidor(tipo, datos, imp);
        return true;
      } catch (e) {
        console.warn('imprimirDocumento servidor', e);
        if (imp && imp.conexion === 'red') {
          alert('Error al imprimir en red: ' + e.message);
          return false;
        }
      }
    }

    const copias = imp ? imp.copias || 1 : 1;
    const html = construirHtmlDocumento(tipo, datos, {
      anchoMm: imp ? imp.ancho_mm : undefined,
      impresora: imp
    });
    let ok = false;
    for (let i = 0; i < copias; i++) {
      ok = imprimirHtml(html);
    }
    return ok;
  }

  async function imprimirPrueba(impresora) {
    if (puedeImprimirEnServidor()) {
      try {
        const payload = impresora.id
          ? { impresora_id: impresora.id }
          : { impresora: impresora };
        await SanmyAPI.probarImpresora(payload);
        return true;
      } catch (e) {
        alert('Error al imprimir prueba: ' + e.message);
        return false;
      }
    }

    const tipo =
      impresora.rol === 'factura'
        ? 'factura'
        : impresora.rol === 'cocina'
          ? 'cocina'
          : impresora.rol === 'bar'
            ? 'bar'
            : 'recibo';
    const datos = {
      mesa: 'TEST',
      salon: 'Prueba',
      empleado: 'Sistema',
      metodo: '—',
      total: 1234.5,
      montoPagado: 1234.5,
      vuelto: 0,
      items: [{ cantidad: 1, nombre: 'Impresión de prueba Sanmy', total: 1234.5 }],
      fecha: new Date().toLocaleString('es-CR')
    };
    const html = construirHtmlDocumento(tipo, datos, {
      anchoMm: impresora.ancho_mm,
      prueba: true,
      impresora: impresora
    });
    return imprimirHtml(html);
  }

  async function imprimirComandaCocina(datos) {
    return imprimirDocumento('cocina', datos);
  }

  window.SanmyPrint = {
    ROL_LABELS: ROL_LABELS,
    cargarConfigImpresion: cargarConfigImpresion,
    obtenerImpresoraPorRol: obtenerImpresoraPorRol,
    anchoTicketMm: anchoTicketMm,
    nombreNegocio: nombreNegocio,
    pieTicket: pieTicket,
    construirHtmlDocumento: construirHtmlDocumento,
    imprimirHtml: imprimirHtml,
    imprimirDocumento: imprimirDocumento,
    imprimirPrueba: imprimirPrueba,
    imprimirComandaCocina: imprimirComandaCocina,
    getImpresoras: function () {
      return CACHE.impresoras;
    },
    getConfig: function () {
      return CACHE.config;
    },
    setCache: function (impresoras, config) {
      CACHE.impresoras = impresoras || [];
      CACHE.config = config || {};
      CACHE.loaded = true;
    }
  };
})();
