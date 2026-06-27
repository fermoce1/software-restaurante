/**
 * Cliente API Sanmy Conta — sistema independiente (puerto 3010)
 */
const ContaAPI = (function () {
  const DEFAULT_PORT = 3010;

  function getBaseUrl() {
    if (window.CONTA_API_URL) {
      return window.CONTA_API_URL.replace(/\/$/, '');
    }
    if (window.location.protocol === 'file:') {
      return 'http://localhost:' + DEFAULT_PORT + '/api';
    }
    if (window.location.port === String(DEFAULT_PORT) || window.location.hostname !== 'localhost') {
      return '/api';
    }
    return 'http://localhost:' + DEFAULT_PORT + '/api';
  }

  let baseUrl = getBaseUrl();

  async function request(path, options) {
    options = options || {};
    const url = baseUrl + path;
    const config = {
      headers: { 'Content-Type': 'application/json' },
      ...options
    };
    if (options.headers) {
      config.headers = { ...config.headers, ...options.headers };
    }
    const res = await fetch(url, config);
    const data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      const err = new Error(data.error || res.statusText || 'Error de API');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  return {
    getBaseUrl: function () { return baseUrl; },
    checkHealth: async function () {
      try {
        const res = await fetch(baseUrl + '/health');
        return res.ok;
      } catch (e) {
        return false;
      }
    },
    getResumen: function () { return request('/resumen'); },
    getEmpresas: function () { return request('/empresas'); },
    crearEmpresa: function (datos) {
      return request('/empresas', { method: 'POST', body: JSON.stringify(datos) });
    },
    getEmpresa: function (id) { return request('/empresas/' + id); },
    getCuentas: function (empresaId) { return request('/empresas/' + empresaId + '/cuentas'); },
    getAsientos: function (empresaId, params) {
      const q = new URLSearchParams(params || {}).toString();
      return request('/empresas/' + empresaId + '/asientos' + (q ? '?' + q : ''));
    },
    getAsiento: function (empresaId, asientoId) {
      return request('/empresas/' + empresaId + '/asientos/' + asientoId);
    },
    crearBackup: function () {
      return request('/backup', { method: 'POST' });
    },
    urlDescargaBackup: function (filename) {
      return baseUrl + '/backup/descargar/' + encodeURIComponent(filename);
    },
    crearAsiento: function (empresaId, datos) {
      return request('/empresas/' + empresaId + '/asientos', {
        method: 'POST',
        body: JSON.stringify(datos)
      });
    },
    getMayor: function (empresaId, params) {
      const q = new URLSearchParams(params || {}).toString();
      return request('/empresas/' + empresaId + '/mayor' + (q ? '?' + q : ''));
    },
    getBalance: function (empresaId, params) {
      const q = new URLSearchParams(params || {}).toString();
      return request('/empresas/' + empresaId + '/balance' + (q ? '?' + q : ''));
    },
    getResumenEmpresa: function (empresaId, params) {
      const q = new URLSearchParams(params || {}).toString();
      return request('/empresas/' + empresaId + '/resumen' + (q ? '?' + q : ''));
    },
    getOperaciones: function (empresaId, params) {
      const q = new URLSearchParams(params || {}).toString();
      return request('/empresas/' + empresaId + '/operaciones' + (q ? '?' + q : ''));
    },
    guardarOperacion: function (empresaId, datos) {
      return request('/empresas/' + empresaId + '/operaciones', {
        method: 'POST',
        body: JSON.stringify(datos)
      });
    },
    urlD104: function (empresaId, periodo, tipo) {
      var q = new URLSearchParams(periodo || {});
      q.set('formato', tipo || 'csv');
      return baseUrl + '/empresas/' + empresaId + '/d104?' + q.toString();
    },
    importarOperaciones: function (empresaId, filas) {
      return request('/empresas/' + empresaId + '/importar', {
        method: 'POST',
        body: JSON.stringify({ filas: filas })
      });
    },
    TARIFA_IVA: 0.13
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ContaAPI;
}
