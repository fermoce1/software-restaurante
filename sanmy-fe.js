/**
 * Factura electrónica — UI de cobro y configuración Sanmy TPV
 */
(function () {
  'use strict';

  function $(id) {
    return document.getElementById(id);
  }

  function toggleFeCobroCampos() {
    const chk = $('chk-cobro-factura-electronica');
    const panel = $('pago-fe-datos-cliente');
    if (!panel) return;
    const activo = chk && chk.checked;
    panel.style.display = activo ? 'block' : 'none';
    if (activo) {
      const email = $('input-cobro-fe-email');
      const emailDoc = $('input-cobro-email');
      if (email && emailDoc && emailDoc.value && !email.value) {
        email.value = emailDoc.value;
      }
    }
    if (typeof window.guardarPreferenciasCobroDocs === 'function') {
      window.guardarPreferenciasCobroDocs();
    }
  }

  function obtenerDatosFacturaElectronicaCobro() {
    const chk = $('chk-cobro-factura-electronica');
    if (!chk || !chk.checked) {
      return { emitir: false };
    }
    const tipo = $('select-cobro-fe-tipo-id');
    const cedula = $('input-cobro-fe-cedula');
    const nombre = $('input-cobro-fe-nombre');
    const email = $('input-cobro-fe-email');
    return {
      emitir: true,
      tipo_identificacion: tipo ? tipo.value : '01',
      identificacion: cedula ? cedula.value.trim().replace(/\s/g, '') : '',
      nombre: nombre ? nombre.value.trim() : '',
      email: email ? email.value.trim() : ''
    };
  }

  function validarDatosFeCobro() {
    const datos = obtenerDatosFacturaElectronicaCobro();
    if (!datos.emitir) return { ok: true };
    if (!datos.identificacion) {
      return { ok: false, error: 'Indique la cédula o identificación del cliente.' };
    }
    if (!datos.nombre) {
      return { ok: false, error: 'Indique el nombre del cliente para la factura electrónica.' };
    }
    return { ok: true, datos: datos };
  }

  function formatearResultadoFe(fe) {
    if (!fe) return '';
    if (fe.ok === false) {
      return '\n\n⚠️ Factura electrónica: ' + (fe.error || 'Error al emitir');
    }
    if (fe.ok) {
      let txt = '\n\n📄 Factura electrónica';
      if (fe.modo === 'simulacion') txt += ' (simulación)';
      txt += '\nClave: ' + (fe.clave || '—');
      if (fe.consecutivo) txt += '\nConsecutivo: ' + fe.consecutivo;
      if (fe.pdf_url) txt += '\nPDF: ' + fe.pdf_url;
      return txt;
    }
    return '';
  }

  async function cargarPanelConfigFe() {
    const estado = $('config-fe-estado');
    if (!window.SanmyAPI) {
      if (estado) estado.textContent = '○ Servidor no disponible';
      return;
    }
    try {
      const res = await SanmyAPI.getFeConfig();
      const cfg = res.config || {};
      const set = function (id, val) {
        const el = $(id);
        if (el) el.value = val != null ? val : '';
      };
      set('config-fe-modo', cfg.fe_modo || 'simulacion');
      set('config-fe-api-url', cfg.fe_api_url);
      set('config-fe-api-token', cfg.fe_api_token);
      set('config-fe-emisor-cedula', cfg.fe_emisor_cedula);
      set('config-fe-emisor-nombre', cfg.fe_emisor_nombre);
      set('config-fe-emisor-email', cfg.fe_emisor_email);
      set('config-fe-actividad', cfg.fe_actividad_economica);
      set('config-fe-sucursal', cfg.fe_sucursal);
      set('config-fe-terminal', cfg.fe_terminal);
      toggleConfigFeModoApi();
      if (estado) {
        const modo = cfg.fe_modo === 'api' ? 'API externa' : 'Simulación';
        estado.textContent = '● Modo: ' + modo;
        estado.className = 'config-red-estado';
      }
      await cargarListaFeRecientes();
    } catch (e) {
      if (estado) estado.textContent = '○ Error: ' + (e.message || 'sin conexión');
    }
  }

  function toggleConfigFeModoApi() {
    const modo = $('config-fe-modo');
    const panel = $('config-fe-panel-api');
    if (!panel || !modo) return;
    panel.style.display = modo.value === 'api' ? 'block' : 'none';
  }

  async function guardarConfigFe() {
    if (!window.SanmyAPI) {
      alert('Inicie el servidor Sanmy TPV para guardar la configuración.');
      return;
    }
    const payload = {
      fe_modo: $('config-fe-modo') ? $('config-fe-modo').value : 'simulacion',
      fe_api_url: $('config-fe-api-url') ? $('config-fe-api-url').value.trim() : '',
      fe_api_token: $('config-fe-api-token') ? $('config-fe-api-token').value.trim() : '',
      fe_emisor_cedula: $('config-fe-emisor-cedula')
        ? $('config-fe-emisor-cedula').value.trim()
        : '',
      fe_emisor_nombre: $('config-fe-emisor-nombre')
        ? $('config-fe-emisor-nombre').value.trim()
        : '',
      fe_emisor_email: $('config-fe-emisor-email')
        ? $('config-fe-emisor-email').value.trim()
        : '',
      fe_actividad_economica: $('config-fe-actividad')
        ? $('config-fe-actividad').value.trim()
        : '561010',
      fe_sucursal: $('config-fe-sucursal') ? $('config-fe-sucursal').value.trim() : '001',
      fe_terminal: $('config-fe-terminal') ? $('config-fe-terminal').value.trim() : '001'
    };
    try {
      await SanmyAPI.guardarFeConfig(payload);
      alert('Configuración de factura electrónica guardada.');
      await cargarPanelConfigFe();
    } catch (e) {
      alert('Error al guardar: ' + (e.message || e));
    }
  }

  async function probarConexionFe() {
    if (!window.SanmyAPI) {
      alert('Inicie el servidor Sanmy TPV.');
      return;
    }
    try {
      const res = await SanmyAPI.probarFeConexion();
      alert(res.mensaje || 'Conexión correcta.');
    } catch (e) {
      alert('Error: ' + (e.message || e));
    }
  }

  async function cargarListaFeRecientes() {
    const lista = $('config-fe-lista');
    if (!lista || !window.SanmyAPI) return;
    try {
      const res = await SanmyAPI.getFacturasElectronicasRecientes(10);
      const rows = res.facturas || [];
      if (!rows.length) {
        lista.innerHTML =
          '<p style="color:#64748b;font-size:13px;">Aún no hay facturas emitidas.</p>';
        return;
      }
      let html =
        '<table class="tabla-pos-style" style="width:100%;font-size:12px;"><thead><tr>' +
        '<th>Fecha</th><th>Cliente</th><th>Total</th><th>Estado</th></tr></thead><tbody>';
      rows.forEach(function (f) {
        html +=
          '<tr><td>' +
          (f.fecha_emision || '—') +
          '</td><td>' +
          (f.receptor_nombre || '—') +
          '</td><td>₡' +
          Number(f.total || 0).toLocaleString('es-CR') +
          '</td><td>' +
          (f.estado || '—') +
          '</td></tr>';
      });
      html += '</tbody></table>';
      lista.innerHTML = html;
    } catch (e) {
      lista.innerHTML = '<p style="color:#64748b;">No se pudo cargar el historial.</p>';
    }
  }

  function abrirModuloFacturaElectronica() {
    const modulo = $('modulo-config-fe');
    if (!modulo) return;
    modulo.style.display = 'flex';
    cargarPanelConfigFe();
    if (typeof window.programarGuardarEstadoUI === 'function') {
      window.programarGuardarEstadoUI();
    }
  }

  function cerrarModuloFacturaElectronica() {
    const modulo = $('modulo-config-fe');
    if (modulo) modulo.style.display = 'none';
    if (typeof window.abrirConfiguracion === 'function') {
      window.abrirConfiguracion();
    }
  }

  window.toggleFeCobroCampos = toggleFeCobroCampos;
  window.obtenerDatosFacturaElectronicaCobro = obtenerDatosFacturaElectronicaCobro;
  window.validarDatosFeCobro = validarDatosFeCobro;
  window.formatearResultadoFe = formatearResultadoFe;
  window.abrirModuloFacturaElectronica = abrirModuloFacturaElectronica;
  window.cerrarModuloFacturaElectronica = cerrarModuloFacturaElectronica;
  window.guardarConfigFe = guardarConfigFe;
  window.probarConexionFe = probarConexionFe;
  window.toggleConfigFeModoApi = toggleConfigFeModoApi;
  window.cargarPanelConfigFe = cargarPanelConfigFe;
})();
