/**
 * Cliente API Sanmy TPV — local (localhost) y web (misma origen)
 */
const SanmyAPI = (function () {
  const DEFAULT_PORT = 3000;

  function getBaseUrl() {
    if (window.SANMY_API_URL) {
      return window.SANMY_API_URL.replace(/\/$/, '');
    }
    if (window.location.protocol === 'file:') {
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

    checkHealth,
    getUsuarios: () => request('/usuarios'),
    getSalones: () => request('/salones'),
    getMesasSalon: (salonId) => request(`/salones/${salonId}/mesas`),
    getComandaMesa: (mesaId) => request(`/mesas/${mesaId}/comanda`),
    abrirComanda: (mesaId, usuarioId) =>
      request(`/mesas/${mesaId}/comanda`, {
        method: 'POST',
        body: JSON.stringify({ usuario_id: usuarioId })
      }),
    agregarProducto: (comandaId, productoId, cantidad = 1) =>
      request(`/comandas/${comandaId}/detalles`, {
        method: 'POST',
        body: JSON.stringify({ producto_id: productoId, cantidad })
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
      request('/impresoras/config', { method: 'PUT', body: JSON.stringify(datos) })
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SanmyAPI;
}
