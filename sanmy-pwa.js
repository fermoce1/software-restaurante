/**
 * PWA Sanmy — icono en pantalla de inicio (Android / tablet)
 */
(function () {
  var deferredPrompt = null;

  function esMovil() {
    return (
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia('(max-width: 900px)').matches)
    );
  }

  function esAndroid() {
    return /Android/i.test(navigator.userAgent);
  }

  function esPaginaIcono() {
    return /icono-android\.html/i.test(window.location.pathname);
  }

  function yaComoApp() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      window.navigator.standalone === true
    );
  }

  function guardarIpServidor() {
    try {
      var host = window.location.hostname;
      if (
        !host ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        typeof SanmyAPI === 'undefined'
      ) {
        return;
      }
      SanmyAPI.setStoredServerIp(host);
    } catch (e) {
      /* ignore */
    }
  }

  function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(function (err) {
      console.warn('SW Sanmy', err);
    });
  }

  function crearBanner() {
    if (esPaginaIcono()) return;
    if (document.getElementById('sanmy-banner-instalar')) return;
    if (!esMovil() || yaComoApp()) return;
    if (localStorage.getItem('sanmy_pwa_banner_off') === '1') return;

    var banner = document.createElement('div');
    banner.id = 'sanmy-banner-instalar';
    banner.innerHTML =
      '<div class="sanmy-banner-instalar-inner">' +
      '<span class="sanmy-banner-texto">📱 Cree un icono <strong>Sanmy</strong> en la pantalla de inicio</span>' +
      '<button type="button" class="sanmy-banner-btn" id="sanmy-btn-instalar-app">Crear icono</button>' +
      '<button type="button" class="sanmy-banner-cerrar" id="sanmy-btn-cerrar-banner" aria-label="Cerrar">×</button>' +
      '</div>';

    var style = document.createElement('style');
    style.textContent =
      '#sanmy-banner-instalar{position:fixed;bottom:0;left:0;right:0;z-index:99999;padding:10px 12px;background:linear-gradient(135deg,#4a54be,#9b51e0);box-shadow:0 -4px 20px rgba(0,0,0,.25);}' +
      '#sanmy-banner-instalar .sanmy-banner-instalar-inner{display:flex;align-items:center;gap:10px;max-width:900px;margin:0 auto;flex-wrap:wrap;}' +
      '#sanmy-banner-instalar .sanmy-banner-texto{flex:1;color:#fff;font-size:14px;line-height:1.35;min-width:180px;}' +
      '#sanmy-banner-instalar .sanmy-banner-btn{background:#fff;color:#4a54be;border:none;border-radius:8px;padding:10px 16px;font-weight:bold;font-size:14px;cursor:pointer;white-space:nowrap;}' +
      '#sanmy-banner-instalar .sanmy-banner-cerrar{background:transparent;border:none;color:#fff;font-size:26px;line-height:1;cursor:pointer;padding:0 6px;}';

    document.head.appendChild(style);
    document.body.appendChild(banner);

    document.getElementById('sanmy-btn-instalar-app').addEventListener('click', function () {
      instalarApp();
    });
    document.getElementById('sanmy-btn-cerrar-banner').addEventListener('click', function () {
      banner.remove();
      try {
        localStorage.setItem('sanmy_pwa_banner_off', '1');
      } catch (e) {
        /* ignore */
      }
    });
  }

  function mostrarGuiaEnPagina() {
    var guia =
      document.getElementById('guia-android') ||
      document.getElementById('guia-ios');
    if (guia) {
      guia.classList.add('guia-instalar--pulse');
      guia.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    }
    return false;
  }

  function instruccionesAndroid() {
    return (
      'Para crear el icono en Android:\n\n' +
      '1. Use Chrome (misma WiFi que la PC)\n' +
      '2. Toque ⋮ arriba a la derecha\n' +
      '3. "Instalar aplicación" o "Añadir a pantalla de inicio"\n' +
      '4. Confirme Instalar / Añadir'
    );
  }

  function instruccionesIos() {
    return (
      'Para crear el icono en iPhone/iPad:\n\n' +
      '1. Toque Compartir (cuadrado con flecha)\n' +
      '2. "Añadir a pantalla de inicio"\n' +
      '3. Toque "Añadir"'
    );
  }

  window.sanmyPwaTieneInstalacion = function () {
    return deferredPrompt !== null;
  };

  window.instalarAppSanmy = async function () {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try {
        var choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        if (choice.outcome === 'accepted') {
          try {
            localStorage.setItem('sanmy_pwa_instaled', '1');
          } catch (e) {
            /* ignore */
          }
          var b = document.getElementById('sanmy-banner-instalar');
          if (b) b.remove();
          if (!esPaginaIcono()) {
            alert('Listo. Busque el icono Sanmy en la pantalla de inicio.');
          }
          return true;
        }
      } catch (e) {
        deferredPrompt = null;
      }
    }

    if (mostrarGuiaEnPagina()) {
      return false;
    }

    if (esAndroid()) {
      alert(instruccionesAndroid());
    } else {
      alert(instruccionesIos());
    }
    return false;
  };

  function instalarApp() {
    window.instalarAppSanmy();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    try {
      window.dispatchEvent(new CustomEvent('sanmy-installprompt'));
    } catch (err) {
      /* ignore */
    }
    crearBanner();
  });

  function init() {
    guardarIpServidor();
    registrarServiceWorker();
    if (esMovil() && !yaComoApp() && !esPaginaIcono()) {
      setTimeout(crearBanner, 2500);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
