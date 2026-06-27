/**
 * Integración tpv-solvermedia.html ↔ API SQLite (local y web)
 */
(function () {
  window.usuarioIdActivo = null;
  window.mesaIdActiva = null;
  window.comandaIdActiva = null;
  window.salonIdActivo = null;
  window.salonesLista = [];
  window.familiasLista = [];
  window.usuariosLista = [];
  window.apiConectada = false;
  window.mesaExpresId = null;
  window.salonExpresId = null;

  const USUARIOS_RESPALDO_LOGIN = [
    { id: null, nombre_completo: 'María González', avatar: '👩‍🍳' },
    { id: null, nombre_completo: 'Carlos Rodríguez', avatar: '👨‍🍳' },
    { id: null, nombre_completo: 'Ana Martínez', avatar: '👩‍🍳' },
    { id: null, nombre_completo: 'Juan Pérez', avatar: '👨‍🍳' },
    { id: null, nombre_completo: 'Admin Sistema', avatar: '🔧' }
  ];

  async function cargarMesaExpres() {
    window.mesaExpresId = null;
    window.salonExpresId = null;
    if (!window.apiConectada || !window.salonesLista.length) return;
    const salon = window.salonesLista.find(function (s) {
      return s.nombre === 'Expres';
    });
    if (!salon) return;
    window.salonExpresId = salon.id;
    try {
      const mesas = await SanmyAPI.getMesasSalon(salon.id);
      const mesa =
        mesas.find(function (m) {
          return m.numero === 'EXP';
        }) || mesas[0];
      if (mesa) window.mesaExpresId = mesa.id;
    } catch (e) {
      console.error('cargarMesaExpres', e);
    }
  }

  function aplicarDetallesDesdeApi(detalles, comanda) {
    window.cuentaMesaActual = (detalles || []).map(function (d) {
      return {
        id: d.id,
        producto_id: d.producto_id,
        nombre: d.producto_nombre || d.nombre,
        precio: d.precio_unitario,
        cantidad: d.cantidad,
        obs_cocina: d.observaciones || ''
      };
    });
    if (comanda && comanda.total) {
      window.totalNumericoActual = comanda.total;
    }
  }

  async function refrescarComandaActiva() {
    if (!window.apiConectada || !window.mesaIdActiva) return;
    const data = await SanmyAPI.getComandaMesa(window.mesaIdActiva);
    if (data.comanda) {
      window.comandaIdActiva = data.comanda.id;
    }
    aplicarDetallesDesdeApi(data.detalles, data.comanda);
    window.actualizarTablaFactura();
  }
  window.refrescarComandaActiva = refrescarComandaActiva;
    const badge = document.getElementById('api-status-badge');
    if (!badge) return;
    if (window.apiConectada) {
      badge.textContent = '● BD conectada';
      badge.style.background = '#27ae60';
    } else {
      badge.textContent = '○ Inicie servidor';
      badge.style.background = '#e74c3c';
    }
  }

  function poblarEmpleadosUICore(usuarios) {
    const lista = Array.isArray(usuarios) ? usuarios.filter(Boolean) : [];
    if (!lista.length) return false;

    const gridLogin =
      document.getElementById('grid-login-empleados') ||
      document.querySelector('#pantalla-seleccion-usuarios .grid-empleados');
    const gridCambio = document.getElementById('grid-cambio-empleados');
    const select = document.getElementById('select-usuarios');

    const fragLogin = document.createDocumentFragment();
    lista.forEach(function (u) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-empleado-tactil';
      btn.innerHTML = (u.avatar || '👤') + '<br>' + u.nombre_completo;
      btn.onclick = function () {
        window.seleccionarUsuarioDesdeBoton(u.nombre_completo, u.id);
      };
      fragLogin.appendChild(btn);
    });

    if (gridLogin) {
      gridLogin.innerHTML = '';
      gridLogin.appendChild(fragLogin);
    }

    if (gridCambio) {
      const fragCambio = document.createDocumentFragment();
      lista.forEach(function (u) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-empleado-tactil';
        btn.dataset.empleado = u.nombre_completo;
        btn.innerHTML = (u.avatar || '👤') + '<br>' + u.nombre_completo;
        btn.onclick = function () {
          window.cambiarEmpleadoEnTrabajo(u.nombre_completo, u.id);
        };
        fragCambio.appendChild(btn);
      });
      gridCambio.innerHTML = '';
      gridCambio.appendChild(fragCambio);
    }

    if (select) {
      const valorActual = select.value;
      select.innerHTML =
        '<option value="" disabled selected>Nadie atendiendo</option>';
      lista.forEach(function (u) {
        const opt = document.createElement('option');
        opt.value = u.nombre_completo;
        opt.textContent = u.nombre_completo;
        select.appendChild(opt);
      });
      if (valorActual) select.value = valorActual;
    }

    if (typeof window.asegurarUsuariosLoginVisibles === 'function') {
      window.asegurarUsuariosLoginVisibles();
    }
    return true;
  }

  function poblarEmpleadosUI(usuarios) {
    const lista = Array.isArray(usuarios) ? usuarios : [];
    if (!lista.length) {
      console.warn('Sanmy: sin usuarios en BD — se usan los de respaldo');
      window.repoblarUsuariosRespaldoLogin();
      return;
    }
    poblarEmpleadosUICore(lista);
  }

  window.repoblarUsuariosRespaldoLogin = function () {
    poblarEmpleadosUICore(USUARIOS_RESPALDO_LOGIN);
  };

  function renderFamiliasBar() {
    if (typeof window.renderGridFamiliasFacturacion === 'function') {
      window.renderGridFamiliasFacturacion();
    }
  }

  function resolverUsuarioIdActivo() {
    if (window.usuarioIdActivo) return window.usuarioIdActivo;
    if (!window.empleadoActivo || !window.usuariosLista.length) return null;
    let u = window.usuariosLista.find(function (x) {
      return x.nombre_completo === window.empleadoActivo;
    });
    if (!u) {
      const primerNombre = String(window.empleadoActivo).split(' ')[0].toLowerCase();
      u = window.usuariosLista.find(function (x) {
        return String(x.nombre_completo).split(' ')[0].toLowerCase() === primerNombre;
      });
    }
    if (u) {
      window.usuarioIdActivo = u.id;
      return u.id;
    }
    return null;
  }

  function nombreEmpleadoCorto() {
    const emp = window.empleadoActivo || '';
    return String(emp).split(' ')[0] || '--';
  }

  function irAModuloFacturacion() {
    const btn = document.getElementById('btn-nav-productos');
    if (typeof window.cambiarModulo === 'function') {
      window.cambiarModulo('productos', btn);
    }
  }

  window.refrescarSalonesDesdeApi = async function () {
    if (!window.apiConectada) return false;
    try {
      window.salonesLista = await SanmyAPI.getSalones();
      window.actualizarSalonesDinamicos();
      await cargarMesaExpres();
      return true;
    } catch (e) {
      console.error('Error refrescando salones:', e);
      return false;
    }
  };

  async function initSanmyAPICore() {
    window.apiConectada = await SanmyAPI.checkHealth();
    actualizarBadgeApi();
    if (!window.apiConectada) {
      return false;
    }

    try {
      const usuarios = await SanmyAPI.getUsuarios();
      window.usuariosLista = Array.isArray(usuarios) ? usuarios : [];
      poblarEmpleadosUI(window.usuariosLista);
      window.salonesLista = await SanmyAPI.getSalones();
      window.familiasLista = await SanmyAPI.getFamilias();
      resolverUsuarioIdActivo();
      await cargarMesaExpres();
      window.actualizarSalonesDinamicos();
      renderFamiliasBar();
      if (window.SanmyPrint) {
        await SanmyPrint.cargarConfigImpresion();
      }
      return true;
    } catch (e) {
      console.error('Error cargando datos iniciales:', e);
      window.apiConectada = false;
      actualizarBadgeApi();
      if (typeof window.repoblarUsuariosRespaldoLogin === 'function') {
        window.repoblarUsuariosRespaldoLogin();
      }
      return false;
    }
  }

  window.initSanmyAPI = async function () {
    const ok = await initSanmyAPICore();
    if (!ok) {
      console.warn(
        'Sanmy API no disponible. Ejecute: npm start  o  INICIAR-SERVIDOR.bat'
      );
    }
  };

  window.reintentarInitSanmyAPI = async function (intentos) {
    const max = intentos || 5;
    for (let i = 0; i < max; i++) {
      const ok = await initSanmyAPICore();
      if (ok) return true;
      if (i < max - 1) {
        await new Promise(function (resolve) {
          setTimeout(resolve, 1500);
        });
      }
    }
    if (typeof window.repoblarUsuariosRespaldoLogin === 'function') {
      window.repoblarUsuariosRespaldoLogin();
    }
    return false;
  };

  const origOnCambioEmpleado = window.onCambioSelectEmpleado;
  window.onCambioSelectEmpleado = function (nombre) {
    const u = window.usuariosLista.find(function (x) {
      return x.nombre_completo === nombre;
    });
    if (u) window.usuarioIdActivo = u.id;
    origOnCambioEmpleado(nombre);
  };

  const origSeleccionarUsuario = window.seleccionarUsuarioDesdeBoton;
  window.seleccionarUsuarioDesdeBoton = function (nombreUsuario, usuarioId) {
    if (typeof origSeleccionarUsuario !== 'function') {
      console.error('Sanmy: seleccionarUsuarioDesdeBoton no está disponible');
      return;
    }
    if (usuarioId) window.usuarioIdActivo = usuarioId;
    origSeleccionarUsuario(nombreUsuario);
    resolverUsuarioIdActivo();
  };

  const origCambiarEmpleado = window.cambiarEmpleadoEnTrabajo;
  window.cambiarEmpleadoEnTrabajo = function (nombreUsuario, usuarioId) {
    if (usuarioId) window.usuarioIdActivo = usuarioId;
    origCambiarEmpleado(nombreUsuario);
  };

  const origActualizarSalones = window.actualizarSalonesDinamicos;
  window.actualizarSalonesDinamicos = function () {
    const tabsSalones = document.querySelector('.tabs-salones');
    if (!tabsSalones) return;

    if (window.apiConectada && window.salonesLista.length) {
      tabsSalones.innerHTML = '';
      const clases = ['btn-principal', 'btn-terraza', 'btn-privada'];
      window.salonesLista.forEach(function (salon, i) {
        const btn = document.createElement('button');
        btn.className = 'zone-btn ' + (clases[i] || '');
        btn.textContent = salon.nombre;
        btn.onclick = function () {
          window.cargarZonasMesas(salon.nombre, salon.id);
        };
        tabsSalones.appendChild(btn);
      });
      return;
    }
    origActualizarSalones();
  };

  const origCargarZonas = window.cargarZonasMesas;
  window.cargarZonasMesas = async function (nombreSalon, salonIdOptional) {
    window.salonActivo = nombreSalon;
    document.getElementById('lbl-nombre-salon-texto').innerText =
      '🏛️ Salón: ' + nombreSalon;

    if (!window.apiConectada) {
      origCargarZonas(nombreSalon);
      return;
    }

    const salon =
      window.salonesLista.find(function (s) {
        return s.id === salonIdOptional || s.nombre === nombreSalon;
      }) || window.salonesLista[0];

    if (!salon) {
      origCargarZonas(nombreSalon);
      return;
    }

    window.salonIdActivo = salon.id;
    try {
      const mesas = await SanmyAPI.getMesasSalon(salon.id);
      const contenedor = document.getElementById('contenedor-mesas');
      contenedor.innerHTML = '';

      mesas.forEach(function (mesa) {
        const mesaDiv = document.createElement('div');
        mesaDiv.className = 'mesa-card';
        mesaDiv.onclick = function () {
          window.abrirFacturacionMesa(mesa.numero, mesa.id);
        };
        const claseEstado =
          mesa.estado === 'disponible' ? 'estado-disponible' : 'estado-ocupada';
        let texto = mesa.texto || String(mesa.numero);
        if (mesa.total_abierto > 0) {
          texto +=
            ' ₡' +
            Number(mesa.total_abierto).toLocaleString('es-CR', {
              minimumFractionDigits: 0
            });
        }
        mesaDiv.innerHTML =
          '<div class="mesa-num">' +
          mesa.numero +
          '</div><div class="mesa-estado ' +
          claseEstado +
          '">' +
          texto +
          '</div>';
        contenedor.appendChild(mesaDiv);
      });
    } catch (e) {
      console.error(e);
      origCargarZonas(nombreSalon);
    }
  };

  const origAbrirFacturacion = window.abrirFacturacionMesa;
  window.abrirFacturacionMesa = async function (numeroMesa, mesaId) {
    window.mesaActiva = numeroMesa;
    window.mesaIdActiva = mesaId || window.mesaIdActiva;
    window.comandaIdActiva = null;

    irAModuloFacturacion();

    if (!window.apiConectada || !window.mesaIdActiva) {
      origAbrirFacturacion(numeroMesa);
      return;
    }

    if (!resolverUsuarioIdActivo()) {
      origAbrirFacturacion(numeroMesa);
      return;
    }

    try {
      document.getElementById('txt-factura-mesa').innerText = 'MESA: ' + numeroMesa;
      document.getElementById('txt-factura-salon').innerText =
        'SALÓN: ' + (window.salonActivo || '');
      document.getElementById('txt-factura-empleado').innerText =
        'EMP: ' + nombreEmpleadoCorto();
      window.seleccionarMetodoPago('Efectivo');

      let data = await SanmyAPI.getComandaMesa(window.mesaIdActiva);
      if (!data.comanda) {
        const abierta = await SanmyAPI.abrirComanda(
          window.mesaIdActiva,
          window.usuarioIdActivo
        );
        window.comandaIdActiva = abierta.comanda_id;
        data = await SanmyAPI.getComandaMesa(window.mesaIdActiva);
      } else {
        window.comandaIdActiva = data.comanda.id;
      }
      aplicarDetallesDesdeApi(data.detalles, data.comanda);
      window.actualizarTablaFactura();

      if (typeof window.abrirVistaProductosFacturacionInicial === 'function') {
        window.abrirVistaProductosFacturacionInicial();
      } else if (typeof window.mostrarGridFamiliasFacturacion === 'function') {
        window.mostrarGridFamiliasFacturacion();
      }

      if (typeof window.programarGuardarEstadoUI === 'function') {
        window.programarGuardarEstadoUI();
      }
      if (window.modoVentaExpres && typeof window.marcarNavExpresActivo === 'function') {
        window.marcarNavExpresActivo();
      }
    } catch (e) {
      console.error('abrirFacturacionMesa API:', e);
      origAbrirFacturacion(numeroMesa);
    }
  };

  const origFiltrar = window.filtrarProductos;
  window.filtrarProductos = async function (categoria, familiaId) {
    if (!window.apiConectada) {
      origFiltrar(categoria, familiaId);
      return;
    }

    if (typeof window.mostrarVistaProductosFacturacion === 'function') {
      window.mostrarVistaProductosFacturacion(categoria);
    }

    const contenedor = document.getElementById('contenedor-items-productos');
    contenedor.innerHTML = '';

    try {
      const params = familiaId
        ? { familia_id: familiaId }
        : { familia: categoria };
      const productos = await SanmyAPI.getProductos(params);

      productos.forEach(function (prod) {
        const disponible =
          prod.stock_disponible != null ? prod.stock_disponible : prod.stock_actual;
        const sinStock = disponible <= 0;
        const itemDiv = document.createElement('div');
        itemDiv.className = 'product-touch-card' + (sinStock ? ' sin-stock' : '');
        if (!sinStock) {
          itemDiv.onclick = function () {
            window.agregarProductoAFactura({
              id: prod.id,
              nombre: prod.nombre,
              precio: prod.precio_venta,
              emoji: prod.icono || '🍽️'
            });
          };
        } else {
          itemDiv.onclick = function () {
            alert('Sin stock disponible para ' + prod.nombre);
          };
        }
        const stockClass =
          disponible <= (prod.stock_minimo || 0) ? 'product-stock-box bajo' : 'product-stock-box';
        itemDiv.innerHTML =
          '<div class="product-pic-box">' +
          (prod.icono || '🍽️') +
          '</div><div class="product-name-box">' +
          prod.nombre +
          '</div><div class="' +
          stockClass +
          '">Stock: ' +
          disponible +
          '</div><div class="product-price-box">₡' +
          Number(prod.precio_venta).toLocaleString('es-CR') +
          '</div>';
        contenedor.appendChild(itemDiv);
      });

      if (productos.length === 0) {
        contenedor.innerHTML =
          '<p style="padding:20px;color:#666;">No hay productos en esta familia.</p>';
      }
    } catch (e) {
      origFiltrar(categoria, familiaId);
    }
  };

  const origAgregar = window.agregarProductoAFactura;
  window.agregarProductoAFactura = async function (producto) {
    if (window.apiConectada && window.comandaIdActiva && producto.id) {
      try {
        await SanmyAPI.agregarProducto(
          window.comandaIdActiva,
          producto.id,
          1
        );
        await refrescarComandaActiva();
      } catch (e) {
        alert('Error al agregar producto: ' + e.message);
      }
      return;
    }
    origAgregar(producto);
  };

  const origFinalizar = window.finalizarTransaccionExitosa;
  window.finalizarTransaccionExitosa = async function () {
    const esEfectivo = window.metodoPagoSeleccionado === 'Efectivo';
    const montoPagado = esEfectivo
      ? window.parseMontoPago(
          document.getElementById('input-monto-pago').value
        )
      : window.totalNumericoActual;

    if (esEfectivo && montoPagado < window.totalNumericoActual) {
      alert(
        'El monto pagado es menor al total. Verifique con cuánto paga el cliente.'
      );
      return;
    }

    resolverUsuarioIdActivo();

    if (window.apiConectada && window.comandaIdActiva && window.usuarioIdActivo) {
      const feVal =
        typeof window.validarDatosFeCobro === 'function'
          ? window.validarDatosFeCobro()
          : { ok: true };
      if (!feVal.ok) {
        alert(feVal.error);
        return;
      }

      const metodoMap = {
        Efectivo: 'efectivo',
        Tarjeta: 'tarjeta',
        SINPE: 'sinpe'
      };
      const cobroBody = {
        metodo_pago: metodoMap[window.metodoPagoSeleccionado] || 'efectivo',
        monto_pagado: montoPagado,
        usuario_id: window.usuarioIdActivo,
        subcuenta: window.subcuentaActiva || 1
      };
      if (feVal.datos && feVal.datos.emitir) {
        cobroBody.factura_electronica = feVal.datos;
      }
        try {
        const res = await SanmyAPI.cobrar(window.comandaIdActiva, cobroBody);
        const datosVenta =
          typeof window.prepararDatosVentaCobro === 'function'
            ? window.prepararDatosVentaCobro(res.monto_pagado, res.vuelto)
            : null;
        if (datosVenta && typeof window.ejecutarDocumentosPostCobro === 'function') {
          window.ejecutarDocumentosPostCobro(datosVenta, res);
        }
        let msgAlert =
          '¡Venta completada!\n\nPagó: ' +
          window.formatearColones(res.monto_pagado) +
          '\nVuelto: ' +
          window.formatearColones(res.vuelto);
        if (typeof window.formatearResultadoFe === 'function') {
          msgAlert += window.formatearResultadoFe(res.factura_electronica);
        }
        alert(msgAlert);
        window.cerrarPantallaCobroModal();
        window.cuentaMesaActual = [];
        window.comandaIdActiva = null;
        window.actualizarTablaFactura();
        if (window.modoVentaExpres && typeof window.irAModuloExpres === 'function') {
          window.irAModuloExpres();
        } else {
          window.cambiarModulo(
            'salones',
            document.getElementById('btn-nav-salones')
          );
          if (window.salonIdActivo) {
            window.cargarZonasMesas(window.salonActivo, window.salonIdActivo);
          }
        }
      } catch (e) {
        alert(e.message || 'Error al cobrar');
      }
      return;
    }

    origFinalizar();
  };

  const origLimpiar = window.limpiarComandaCompleta;
  window.limpiarComandaCompleta = async function () {
    if (window.cuentaMesaActual.length === 0) {
      alert('No hay productos en la comanda para borrar.');
      return;
    }

    if (
      !confirm(
        '¿Está seguro de borrar TODA la comanda de la mesa ' +
          window.mesaActiva +
          '?'
      )
    ) {
      return;
    }

    if (window.apiConectada && window.comandaIdActiva) {
      try {
        await SanmyAPI.limpiarComanda(window.comandaIdActiva);
        await refrescarComandaActiva();
        alert('Comanda eliminada.');
      } catch (e) {
        alert('Error: ' + e.message);
      }
      return;
    }

    origLimpiar();
  };

  const origEnviarCocina = window.enviarPedidoCocinaGlobal;
  window.enviarPedidoCocinaGlobal = async function () {
    if (window.apiConectada && window.comandaIdActiva) {
      if (window.cuentaMesaActual.length === 0) {
        alert('No hay productos en la cuenta para enviar.');
        return;
      }
      try {
        const res = await SanmyAPI.enviarCocina(window.comandaIdActiva, '');
        window.contadorPedidosEnviados++;
        if (
          window.SanmyPrint &&
          window.SanmyPrint.getConfig().auto_cocina &&
          typeof window.prepararDatosVentaCobro === 'function'
        ) {
          const datosCocina = window.prepararDatosVentaCobro(0, 0);
          SanmyPrint.imprimirComandaCocina(datosCocina);
        }
        alert(
          '🚀 Cuenta enviada a cocina\n\nMesa: ' +
            window.mesaActiva +
            '\nItems: ' +
            res.items_enviados
        );
      } catch (e) {
        alert('Error: ' + e.message);
      }
      return;
    }
    origEnviarCocina();
  };

  const origActualizarTabla = window.actualizarTablaFactura;
  window.actualizarTablaFactura = function () {
    origActualizarTabla();
    if (window.apiConectada) {
      const subtotal = window.cuentaMesaActual.reduce(function (sum, item) {
        return sum + item.precio * item.cantidad;
      }, 0);
      const iva = Math.round(subtotal * 0.13 * 100) / 100;
      window.totalNumericoActual = Math.round((subtotal + iva) * 100) / 100;
      document.getElementById('txt-factura-total').innerText =
        window.totalNumericoActual.toLocaleString('es-CR', {
          minimumFractionDigits: 2
        });
      const modalTotal = document.getElementById('modal-txt-total');
      if (modalTotal) {
        modalTotal.innerText = window.formatearColones(window.totalNumericoActual);
      }
    }
  };

  const origProcesarCambios = window.procesarAceptarCambios;
  window.procesarAceptarCambios = async function () {
    const detalleId =
      window.lineaActivaIndex !== -1
        ? window.cuentaMesaActual[window.lineaActivaIndex].id
        : null;
    origProcesarCambios();
    if (window.apiConectada && detalleId) {
      const item = window.cuentaMesaActual.find(function (i) {
        return i.id === detalleId;
      });
      try {
        if (item) {
          await SanmyAPI.actualizarDetalle(detalleId, {
            cantidad: item.cantidad,
            precio_unitario: item.precio,
            observaciones: item.obs_cocina || ''
          });
        }
        await refrescarComandaActiva();
      } catch (e) {
        console.error(e);
      }
    }
  };

  const origAccionModificar = window.accionModificar;
  window.accionModificar = async function (accion) {
    if (
      accion === 'borrar' &&
      window.apiConectada &&
      window.lineaActivaIndex !== -1
    ) {
      const item = window.cuentaMesaActual[window.lineaActivaIndex];
      if (item && item.id) {
        try {
          await SanmyAPI.actualizarDetalle(item.id, { cantidad: 0 });
          await refrescarComandaActiva();
          window.cerrarPantallaModificar();
        } catch (e) {
          alert('Error: ' + e.message);
        }
        return;
      }
    }
    origAccionModificar(accion);
  };

  const origGuardarSalon = window.guardarConfigSalon;
  window.guardarConfigSalon = async function () {
    const nombre = document.getElementById('config-nombre-salon').value.trim();
    const cantidad = parseInt(
      document.getElementById('config-cantidad-mesas').value,
      10
    );

    if (!window.apiConectada || !nombre || !cantidad) {
      origGuardarSalon();
      return;
    }

    const editando =
      window.configSalonEditandoId !== null &&
      typeof window.configSalonEditandoId === 'number';

    try {
      if (editando) {
        await SanmyAPI.actualizarSalon(window.configSalonEditandoId, {
          nombre: nombre,
          cantidad_mesas: cantidad
        });
        alert('✅ Salón actualizado: ' + nombre);
      } else {
        await SanmyAPI.crearSalon({
          nombre: nombre,
          cantidad_mesas: cantidad
        });
        alert('✅ Salón creado: ' + nombre);
      }
      window.salonesLista = await SanmyAPI.getSalones();
      window.actualizarSalonesDinamicos();
      window.cerrarConfigSalon();
    } catch (e) {
      alert('Error: ' + (e.message || 'No se pudo guardar el salón'));
    }
  };

  const origGuardarProducto = window.guardarNuevoProducto;
  window.guardarNuevoProducto = async function () {
    const txtNombre = document.getElementById('txt-nombre');
    const nombre = txtNombre ? txtNombre.value.trim() : '';
    const zonaPreparacion = document.getElementById('select-zona-preparacion')
      ? document.getElementById('select-zona-preparacion').value
      : '';

    if (window.apiConectada && nombre) {
      try {
        await SanmyAPI.crearProducto({
          nombre: nombre,
          zona_preparacion: zonaPreparacion || 'cocina',
          precio_venta: 0
        });
        alert('✅ Producto guardado en la base de datos: ' + nombre);
        if (typeof window.deshabilitarCamposProducto === 'function') {
          window.deshabilitarCamposProducto();
        }
        if (typeof window.limpiarFormularioProducto === 'function') {
          window.limpiarFormularioProducto();
        }
      } catch (e) {
        alert('Error: ' + e.message);
      }
      return;
    }
    origGuardarProducto();
  };

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.repoblarUsuariosRespaldoLogin === 'function') {
      window.repoblarUsuariosRespaldoLogin();
    }
    window.reintentarInitSanmyAPI(8);
  });
})();
