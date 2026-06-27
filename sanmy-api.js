/**
 * Cliente API Sanmy TPV — local (localhost) y web (misma origen)
 */
const SanmyAPI = (function () {
  const DEFAULT_PORT = 3000;
  const SERVER_IP_KEY = 'sanmy_server_ip';

  function getStoredServerIp() {
    try {
      return (localStorage.getItem(SERVER_IP_KEY) || '').trim();
    } catch (e) {
      return '';
    }
  }

  function getBaseUrl() {
    if (window.SANMY_API_URL) {
      return window.SANMY_API_URL.replace(/\/$/, '');
    }
    const storedIp = getStoredServerIp();
    if (window.location.protocol === 'file:') {
      if (storedIp) {
        return `http://${storedIp}:${DEFAULT_PORT}/api`;
      }
      return `http://localhost:${DEFAULT_PORT}/api`;
    }
    if (window.location.port === String(DEFAULT_PORT) || window.location.hostname !== 'localhost') {
      return '/api';
    }
    return `http://localhost:${DEFAULT_PORT}/api`;
  }

  let baseUrl = getBaseUrl();
  let online = false;

  async function request(path, options = {}) {
    const url = baseUrl + path;
    const config = {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options
    };
    const res = await fetch(url, config);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || res.statusText || 'Error de API');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function checkHealth() {
    try {
      await request('/health');
      online = true;
      return true;
    } catch (e) {
      online = false;
      return false;
    }
  }

  return {
    getBaseUrl: () => baseUrl,
    isOnline: () => online,
    setBaseUrl: (url) => {
      baseUrl = url.replace(/\/$/, '');
    },
    getStoredServerIp,
    setStoredServerIp: (ip) => {
      const valor = String(ip || '').trim().replace(/^https?:\/\//, '').split('/')[0];
      try {
        if (valor) {
          localStorage.setItem(SERVER_IP_KEY, valor);
          window.SANMY_API_URL = `http://${valor}:${DEFAULT_PORT}/api`;
        } else {
          localStorage.removeItem(SERVER_IP_KEY);
          if (typeof window !== 'undefined') {
            delete window.SANMY_API_URL;
          }
        }
      } catch (e) {}
      baseUrl = getBaseUrl();
      return valor;
    },
    buildServerUrl: (ip, port = DEFAULT_PORT) => {
      const limpio = String(ip || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      return `http://${limpio}:${port}`;
    },

    checkHealth,
    getRedInfo: () => request('/red/info'),
    getTerminalRed: () => request('/red/terminal'),
    setTerminalIp: (ip) =>
      request('/red/terminal/ip', { method: 'POST', body: JSON.stringify({ ip }) }),
    getQrTerminalUrl: (ip) => {
      const port = DEFAULT_PORT;
      const limpio = String(ip || '').trim();
      const base = limpio ? `http://${limpio}:${port}/` : '';
      return base ? `/api/red/qr.png?url=${encodeURIComponent(base)}` : '/api/red/qr.png';
    },
    getServidorEstado: () => request('/servidor/estado'),
    abrirVentanaServidor: () =>
      request('/servidor/abrir-ventana', { method: 'POST', body: '{}' }),
    iniciarServidorVentana: () =>
      request('/servidor/iniciar', { method: 'POST', body: '{}' }),
    getUsuarios: () => request('/usuarios'),
    getSalones: () => request('/salones'),
    getMesasSalon: (salonId) => request(`/salones/${salonId}/mesas`),
    getComandaMesa: (mesaId) => request(`/mesas/${mesaId}/comanda`),
    abrirComanda: (mesaId, usuarioId) =>
      request(`/mesas/${mesaId}/comanda`, {
        method: 'POST',
        body: JSON.stringify({ usuario_id: usuarioId })
      }),
    agregarProducto: (comandaId, productoId, cantidad = 1, subcuenta = 1) =>
      request(`/comandas/${comandaId}/detalles`, {
        method: 'POST',
        body: JSON.stringify({ producto_id: productoId, cantidad, subcuenta })
      }),
    actualizarDetalle: (detalleId, datos) =>
      request(`/comanda-detalles/${detalleId}`, {
        method: 'PATCH',
        body: JSON.stringify(datos)
      }),
    limpiarComanda: (comandaId) =>
      request(`/comandas/${comandaId}/detalles`, { method: 'DELETE' }),
    cobrar: (comandaId, datos) =>
      request(`/comandas/${comandaId}/cobrar`, {
        method: 'POST',
        body: JSON.stringify(datos)
      }),
    creditoComanda: (comandaId, datos) =>
      request(`/comandas/${comandaId}/credito`, {
        method: 'POST',
        body: JSON.stringify(datos)
      }),
    getClientes: () => request('/clientes'),
    crearCliente: (datos) =>
      request('/clientes', { method: 'POST', body: JSON.stringify(datos) }),
    getCreditosResumenHoy: () => request('/creditos/resumen-hoy'),
    getCreditosPendientes: (tipo) =>
      request('/creditos/pendientes?tipo=' + (tipo || 'all')),
    getAbonosCredito: (cuentaId) => request('/creditos/' + cuentaId + '/abonos'),
    abonarCredito: (cuentaId, datos) =>
      request('/creditos/' + cuentaId + '/abono', {
        method: 'POST',
        body: JSON.stringify(datos)
      }),
    enviarCocina: (comandaId, observaciones) =>
      request(`/comandas/${comandaId}/enviar-cocina`, {
        method: 'POST',
        body: JSON.stringify({ observaciones })
      }),
    getFamilias: () => request('/familias'),
    crearFamilia: (datos) =>
      request('/familias', { method: 'POST', body: JSON.stringify(datos) }),
    actualizarFamilia: (id, datos) =>
      request(`/familias/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    getProductos: (params = {}) => {
      const q = new URLSearchParams();
      if (params.familia_id) q.set('familia_id', params.familia_id);
      if (params.familia) q.set('familia', params.familia);
      const qs = q.toString();
      return request('/productos' + (qs ? '?' + qs : ''));
    },
    getInventario: () => request('/inventario'),
    crearSalon: (datos) =>
      request('/salones', { method: 'POST', body: JSON.stringify(datos) }),
    actualizarSalon: (id, datos) =>
      request(`/salones/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    eliminarSalon: (id) =>
      request(`/salones/${id}`, { method: 'DELETE' }),
    crearProducto: (datos) =>
      request('/productos', { method: 'POST', body: JSON.stringify(datos) }),
    actualizarProducto: (id, datos) =>
      request(`/productos/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    getImpresoras: () => request('/impresoras'),
    getImpresorasSistema: () => request('/impresoras/sistema'),
    crearImpresora: (datos) =>
      request('/impresoras', { method: 'POST', body: JSON.stringify(datos) }),
    actualizarImpresora: (id, datos) =>
      request(`/impresoras/${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
    eliminarImpresora: (id) =>
      request(`/impresoras/${id}`, { method: 'DELETE' }),
    guardarConfigImpresion: (datos) =>
      request('/impresoras/config', { method: 'PUT', body: JSON.stringify(datos) }),
    imprimirTicket: (datos) =>
      request('/impresoras/imprimir', { method: 'POST', body: JSON.stringify(datos) }),
    probarImpresora: (datos) =>
      request('/impresoras/probar', { method: 'POST', body: JSON.stringify(datos) }),
    getFeConfig: () => request('/fe/config'),
    guardarFeConfig: (datos) =>
      request('/fe/config', { method: 'PUT', body: JSON.stringify(datos) }),
    probarFeConexion: () =>
      request('/fe/probar', { method: 'POST', body: JSON.stringify({}) }),
    emitirFacturaElectronica: (datos) =>
      request('/fe/emitir', { method: 'POST', body: JSON.stringify(datos) }),
    getFacturaElectronicaPago: (pagoId) => request('/fe/pago/' + pagoId),
    getFacturasElectronicasRecientes: (limit) =>
      request('/fe/recientes' + (limit ? '?limit=' + limit : '')),
    getGastos: (params = {}) => {
      const q = new URLSearchParams();
      if (params.desde) q.set('desde', params.desde);
      if (params.hasta) q.set('hasta', params.hasta);
      const qs = q.toString();
      return request('/gastos' + (qs ? '?' + qs : ''));
    },
    crearGasto: (datos) =>
      request('/gastos', { method: 'POST', body: JSON.stringify(datos) }),
    getReporteResumen: (params = {}) => {
      const q = new URLSearchParams();
      if (params.desde) q.set('desde', params.desde);
      if (params.hasta) q.set('hasta', params.hasta);
      const qs = q.toString();
      return request('/reportes/cierre-caja' + (qs ? '?' + qs : ''));
    },
    getReporte: (tipo, params = {}) => {
      const q = new URLSearchParams();
      if (params.desde) q.set('desde', params.desde);
      if (params.hasta) q.set('hasta', params.hasta);
      const qs = q.toString();
      return request('/reportes/' + encodeURIComponent(tipo) + (qs ? '?' + qs : ''));
    }
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SanmyAPI;
}
