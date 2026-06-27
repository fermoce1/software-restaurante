var modoVentaExpres = false;
        var empleadoActivo = "";
        var salonActivo = "";
        var mesaActiva = "";
        var cuentaMesaActual = [];
        var metodoPagoSeleccionado = "Efectivo";
        var subcuentaActiva = 1;
        var subcuentasAbiertas = [1];

        function normalizarSubcuenta(item) {
            return parseInt(item.subcuenta, 10) || 1;
        }

        function sincronizarSubcuentasAbiertas() {
            const set = {};
            subcuentasAbiertas.forEach(function (n) {
                set[n] = true;
            });
            cuentaMesaActual.forEach(function (item) {
                set[normalizarSubcuenta(item)] = true;
            });
            subcuentasAbiertas = Object.keys(set)
                .map(function (k) {
                    return parseInt(k, 10);
                })
                .sort(function (a, b) {
                    return a - b;
                });
            if (!subcuentasAbiertas.length) subcuentasAbiertas = [1];
        }

        function listarSubcuentasEnCuenta() {
            sincronizarSubcuentasAbiertas();
            return subcuentasAbiertas.slice();
        }

        function listarSubcuentasConProductos() {
            const nums = cuentaMesaActual.map(function (i) {
                return normalizarSubcuenta(i);
            });
            if (!nums.length) return [];
            return nums
                .filter(function (n, i, arr) {
                    return arr.indexOf(n) === i;
                })
                .sort(function (a, b) {
                    return a - b;
                });
        }

        function calcularSubtotalSubcuenta(num) {
            return cuentaMesaActual.reduce(function (sum, item) {
                if (normalizarSubcuenta(item) === num) {
                    return sum + item.precio * item.cantidad;
                }
                return sum;
            }, 0);
        }

        function calcularTotalConIva(subtotal) {
            const iva = Math.round(subtotal * 0.13 * 100) / 100;
            return Math.round((subtotal + iva) * 100) / 100;
        }

        function calcularTotalMesaPendiente() {
            const subtotal = cuentaMesaActual.reduce(function (sum, item) {
                return sum + item.precio * item.cantidad;
            }, 0);
            return calcularTotalConIva(subtotal);
        }

        function obtenerItemsSubcuentaActiva() {
            const sc = subcuentaActiva || 1;
            return cuentaMesaActual.filter(function (item) {
                return normalizarSubcuenta(item) === sc;
            });
        }

        function renderBarraSubcuentas() {
            const barra = document.getElementById('barra-subcuentas');
            if (!barra) return;
            if (modoVentaExpres) {
                barra.style.display = 'none';
                return;
            }
            barra.style.display = 'flex';

            const lista = listarSubcuentasEnCuenta();
            if (!lista.includes(subcuentaActiva)) {
                const conProductos = listarSubcuentasConProductos();
                subcuentaActiva = conProductos.length
                    ? conProductos[0]
                    : lista[lista.length - 1] || 1;
            }

            const txtAgregar = document.getElementById('txt-agregando-cuenta');
            if (txtAgregar) {
                txtAgregar.textContent = 'Agregando a cuenta ' + subcuentaActiva;
            }

            const btnCobrar = document.getElementById('btn-cobrar-cuenta');
            if (btnCobrar) {
                btnCobrar.textContent = 'Cobrar cuenta ' + subcuentaActiva;
            }

            const totalActiva = calcularTotalConIva(
                calcularSubtotalSubcuenta(subcuentaActiva)
            );
            const totalMesa = calcularTotalMesaPendiente();
            const txtActiva = document.getElementById('txt-total-cuenta-activa');
            const txtMesa = document.getElementById('txt-total-mesa-pendiente');
            if (txtActiva) {
                txtActiva.innerHTML =
                    '<strong>A cobrar (cuenta ' +
                    subcuentaActiva +
                    '):</strong> ' +
                    formatearColones(totalActiva);
            }
            if (txtMesa) {
                txtMesa.innerHTML =
                    '<strong>Mesa pendiente:</strong> ' + formatearColones(totalMesa);
            }
        }

        function seleccionarSubcuenta(num) {
            subcuentaActiva = parseInt(num, 10) || 1;
            window.subcuentaActiva = subcuentaActiva;
            actualizarTablaFactura();
            programarGuardarEstadoUI();
        }

        function crearNuevaSubcuenta() {
            const lista = listarSubcuentasEnCuenta();
            const siguiente = Math.max.apply(null, lista) + 1;
            if (!subcuentasAbiertas.includes(siguiente)) {
                subcuentasAbiertas.push(siguiente);
            }
            subcuentaActiva = siguiente;
            window.subcuentaActiva = subcuentaActiva;

            const txtAgregar = document.getElementById('txt-agregando-cuenta');
            if (txtAgregar) {
                txtAgregar.textContent = 'Agregando a cuenta ' + subcuentaActiva;
                txtAgregar.classList.add('cuenta-nueva-flash');
                setTimeout(function () {
                    txtAgregar.classList.remove('cuenta-nueva-flash');
                }, 1200);
            }

            renderBarraSubcuentas();
            actualizarTablaFactura();
            programarGuardarEstadoUI();
        }
        window.crearNuevaSubcuenta = crearNuevaSubcuenta;
        function reiniciarSubcuentasMesa() {
            subcuentasAbiertas = [1];
            subcuentaActiva = 1;
            window.subcuentaActiva = 1;
        }
        function restaurarSubcuentasDesdeApi(subcuentasApi) {
            if (!subcuentasApi || !subcuentasApi.length) {
                reiniciarSubcuentasMesa();
                return;
            }
            subcuentasAbiertas = subcuentasApi.map(function (s) {
                return parseInt(s.subcuenta, 10) || 1;
            });
            sincronizarSubcuentasAbiertas();
            subcuentaActiva = subcuentasAbiertas[0] || 1;
            window.subcuentaActiva = subcuentaActiva;
        }
        window.reiniciarSubcuentasMesa = reiniciarSubcuentasMesa;
        window.restaurarSubcuentasDesdeApi = restaurarSubcuentasDesdeApi;
        window.renderBarraSubcuentas = renderBarraSubcuentas;
        window.seleccionarSubcuenta = seleccionarSubcuenta;
        window.subcuentaActiva = subcuentaActiva;
        var totalNumericoActual = 0;

        const UI_STATE_KEY = 'sanmy_ui_state';
        const COBRO_DOC_PREFS_KEY = 'sanmy_cobro_doc_prefs';
        let guardarEstadoTimer = null;
        let restaurandoEstadoUI = false;
        let cancelarRestauracionUI = false;

        function obtenerVistaFacturacionActual() {
            const prodView = document.getElementById('facturacion-productos-view');
            if (prodView && prodView.style.display === 'flex') return 'productos';
            return 'familias';
        }

        function guardarEstadoUI() {
            if (restaurandoEstadoUI) return;
            try {
                const cambio = document.getElementById('pantalla-cambio-empleado');
                const bienvenida = document.getElementById('pantalla-bienvenida');
                const usuarios = document.getElementById('pantalla-seleccion-usuarios');
                const menuConfig = document.getElementById('menu-configuracion');
                const menuMantenimiento = document.getElementById('menu-mantenimiento');
                const pantallaProductos = document.getElementById('pantalla-productos');
                const moduloSalones = document.getElementById('modulo-config-salones');
                const moduloImpresoras = document.getElementById('modulo-config-impresoras');
                const pantallaGf = document.getElementById('pantalla-gestion-familias');
                const pantallaFamTipo = document.getElementById('pantalla-familias-tipo');
                const modalTipo = document.getElementById('modal-tipo-familia');
                const navActivo = document.querySelector('.nav-btn.active');
                const lblFamilia = document.getElementById('facturacion-familia-activa-label');

                const state = {
                    v: 1,
                    empleadoActivo: empleadoActivo,
                    salonActivo: salonActivo,
                    mesaActiva: mesaActiva,
                    moduloActivo: navActivo ? navActivo.id.replace('btn-nav-', '') : '',
                    cuentaMesaActual: cuentaMesaActual,
                    metodoPagoSeleccionado: metodoPagoSeleccionado,
                    enTrabajo: estaEnModoTrabajo(),
                    pantallaInicio: document.body.classList.contains('en-pantalla-inicio'),
                    pantallaLicencia: document.body.classList.contains('en-pantalla-licencia'),
                    pantallaCambioEmpleado: cambio && !cambio.classList.contains('oculta-inicio'),
                    pantallaBienvenida: bienvenida && !bienvenida.classList.contains('oculta-inicio'),
                    pantallaSeleccionUsuarios: usuarios && !usuarios.classList.contains('oculta-inicio'),
                    facturacionVista: obtenerVistaFacturacionActual(),
                    familiaFacturacionActiva: lblFamilia ? lblFamilia.textContent.trim() : '',
                    menuConfiguracion: menuConfig && menuConfig.style.display === 'flex',
                    menuMantenimiento: menuMantenimiento && menuMantenimiento.style.display === 'flex',
                    pantallaProductosMant: pantallaProductos && pantallaProductos.classList.contains('activa'),
                    pantallaProductosOrigen: pantallaProductosOrigen,
                    productoMantenimientoEditandoId: productoMantenimientoEditandoId,
                    moduloConfigSalones: moduloSalones && moduloSalones.style.display === 'flex',
                    moduloConfigImpresoras: moduloImpresoras && moduloImpresoras.style.display === 'flex',
                    pantallaGestionFamilias: pantallaGf && pantallaGf.classList.contains('activa'),
                    pantallaFamiliasTipo: pantallaFamTipo && pantallaFamTipo.style.display === 'flex',
                    pantallaFamiliasTipoId: tipoFamiliaSeleccionado || '',
                    modalTipoFamilia: modalTipo && modalTipo.style.display === 'flex',
                    enPantallaProductosMantBody: document.body.classList.contains('en-pantalla-productos-mantenimiento'),
                    enPantallaImpresorasMantBody: document.body.classList.contains('en-pantalla-impresoras-mantenimiento'),
                    pantallaImpresorasOrigen: pantallaImpresorasOrigen,
                    usuarioIdActivo: window.usuarioIdActivo || null,
                    mesaIdActiva: window.mesaIdActiva || null,
                    salonIdActivo: window.salonIdActivo || null,
                    comandaIdActiva: window.comandaIdActiva || null,
                    modoVentaExpres: modoVentaExpres,
                    subcuentaActiva: subcuentaActiva,
                    subcuentasAbiertas: subcuentasAbiertas
                };
                sessionStorage.setItem(UI_STATE_KEY, JSON.stringify(state));
            } catch (e) {
                console.warn('guardarEstadoUI', e);
            }
        }

        function programarGuardarEstadoUI() {
            if (restaurandoEstadoUI) return;
            if (guardarEstadoTimer) clearTimeout(guardarEstadoTimer);
            guardarEstadoTimer = setTimeout(guardarEstadoUI, 120);
        }

        function limpiarEstadoUI() {
            try { sessionStorage.removeItem(UI_STATE_KEY); } catch (e) {}
        }

        function esRecargaPagina() {
            try {
                const nav = performance.getEntriesByType('navigation')[0];
                if (nav && nav.type === 'reload') return true;
            } catch (e) {}
            return false;
        }

        function haySesionTrabajoGuardada() {
            try {
                const raw = sessionStorage.getItem(UI_STATE_KEY);
                if (!raw) return false;
                const state = JSON.parse(raw);
                return !!(state && state.enTrabajo && state.empleadoActivo);
            } catch (e) {
                return false;
            }
        }

        function finalizarArranqueUI() {
            document.body.classList.remove('sanmy-cargando');
        }

        async function restaurarOverlaysUI(state) {
            if (state.menuMantenimiento) {
                abrirMantenimiento();
            }
            if (state.menuConfiguracion) {
                abrirConfiguracion();
            }
            if (state.moduloConfigSalones) {
                await abrirConfigSalones();
            }
            if (state.moduloConfigImpresoras) {
                await abrirModuloImpresoras(state.pantallaImpresorasOrigen || 'configuracion', { skipInit: true });
            }
            if (state.pantallaGestionFamilias) {
                await abrirPantallaFamiliaGenerica();
            }
            if (state.pantallaFamiliasTipo && state.pantallaFamiliasTipoId) {
                await abrirPantallaFamiliasPorTipo(state.pantallaFamiliasTipoId);
            }
            if (state.modalTipoFamilia) {
                abrirModalTipoFamilia();
            }
            if (state.pantallaProductosMant) {
                abrirPantallaProductosMantenimiento(state.pantallaProductosOrigen || 'mantenimiento', { skipInit: true });
                try {
                    await initProductosMantenimiento();
                    if (state.productoMantenimientoEditandoId) {
                        seleccionarProductoMantenimiento(state.productoMantenimientoEditandoId);
                    }
                } catch (e) { console.warn(e); }
            }
            if (state.pantallaCambioEmpleado) {
                mostrarPantallaCambioEmpleado();
            }
        }

        function restauracionUICancelada() {
            return cancelarRestauracionUI || !haySesionTrabajoGuardada();
        }

        async function restaurarEstadoUI() {
            try {
                const raw = sessionStorage.getItem(UI_STATE_KEY);
                if (!raw) return false;
                const state = JSON.parse(raw);
                if (!state || !state.enTrabajo || !state.empleadoActivo) return false;
                if (restauracionUICancelada()) return false;

                restaurandoEstadoUI = true;
                cancelarRestauracionUI = false;

                empleadoActivo = state.empleadoActivo;
                salonActivo = state.salonActivo || '';
                mesaActiva = state.mesaActiva || '';
                cuentaMesaActual = Array.isArray(state.cuentaMesaActual) ? state.cuentaMesaActual : [];
                metodoPagoSeleccionado = state.metodoPagoSeleccionado || 'Efectivo';
                if (state.usuarioIdActivo) window.usuarioIdActivo = state.usuarioIdActivo;
                if (state.mesaIdActiva) window.mesaIdActiva = state.mesaIdActiva;
                if (state.salonIdActivo) window.salonIdActivo = state.salonIdActivo;
                if (state.comandaIdActiva) window.comandaIdActiva = state.comandaIdActiva;
                if (state.modoVentaExpres) modoVentaExpres = true;
                if (state.subcuentaActiva) {
                    subcuentaActiva = parseInt(state.subcuentaActiva, 10) || 1;
                    window.subcuentaActiva = subcuentaActiva;
                }
                if (Array.isArray(state.subcuentasAbiertas) && state.subcuentasAbiertas.length) {
                    subcuentasAbiertas = state.subcuentasAbiertas.map(function (n) {
                        return parseInt(n, 10) || 1;
                    });
                }

                document.body.classList.remove('en-pantalla-inicio', 'en-pantalla-licencia', 'en-pantalla-productos-mantenimiento');
                const contInicio = document.getElementById('contenedor-inicio-sistema');
                const cambio = document.getElementById('pantalla-cambio-empleado');
                const bienvenida = document.getElementById('pantalla-bienvenida');
                const usuarios = document.getElementById('pantalla-seleccion-usuarios');
                if (contInicio) contInicio.classList.add('oculta-inicio');
                if (cambio) cambio.classList.add('oculta-inicio');
                if (bienvenida) bienvenida.classList.add('oculta-inicio');
                if (usuarios) usuarios.classList.add('oculta-inicio');

                actualizarUIEmpleadoActivo();
                const selectUsuarios = document.getElementById('select-usuarios');
                if (selectUsuarios) selectUsuarios.disabled = false;

                const modulo = state.moduloActivo || 'salones';
                const btnNav = document.getElementById('btn-nav-' + modulo);
                if (btnNav) {
                    cambiarModulo(modulo, btnNav);
                }

                if (state.salonActivo) {
                    cargarZonasMesas(state.salonActivo, state.salonIdActivo || undefined);
                }

                if (state.mesaActiva && modulo === 'productos') {
                    const txtMesa = document.getElementById('txt-factura-mesa');
                    const txtSalon = document.getElementById('txt-factura-salon');
                    const txtEmp = document.getElementById('txt-factura-empleado');
                    if (txtMesa) txtMesa.innerText = 'MESA: ' + mesaActiva;
                    if (txtSalon) txtSalon.innerText = 'SALÓN: ' + (salonActivo || '');
                    if (txtEmp) txtEmp.innerText = 'EMP: ' + empleadoActivo.split(' ')[0];
                    actualizarTablaFactura();
                    if (state.facturacionVista === 'productos' && state.familiaFacturacionActiva) {
                        mostrarVistaProductosFacturacion(state.familiaFacturacionActiva);
                        filtrarProductos(state.familiaFacturacionActiva, null);
                    } else {
                        mostrarGridFamiliasFacturacion();
                    }
                }

                if (state.metodoPagoSeleccionado) {
                    seleccionarMetodoPago(state.metodoPagoSeleccionado);
                }

                finalizarArranqueUI();

                if (restauracionUICancelada()) {
                    restaurandoEstadoUI = false;
                    return false;
                }

                await restaurarOverlaysUI(state);

                if (restauracionUICancelada()) {
                    restaurandoEstadoUI = false;
                    return false;
                }

                restaurandoEstadoUI = false;
                programarGuardarEstadoUI();
                return true;
            } catch (e) {
                console.warn('restaurarEstadoUI', e);
                restaurandoEstadoUI = false;
                return false;
            }
        }
        var lineaActivaIndex = -1; // Índice de la línea que se está editando
        var contadorPedidosEnviados = 0; // Contador de pedidos enviados a cocina
        
        // Array para almacenar salones creados dinámicamente
        let salonesCreados = [];
        var configSalonEditandoId = null;
        var impresorasLista = [];
        var impresoraEditandoId = null;
        var impresorasSistemaLista = [];
        var configImpresionGeneral = {};
        const SALONES_BASE_OFFLINE = ['Salón Principal', 'Terraza', 'Sala Privada'];
        let salonesOcultosOffline = [];
        
        // Array para almacenar productos creados
        let productosCreados = [];
        let productoMantenimientoEditandoId = null;
        let productosMantenimientoLista = [];
        let familiaProductoSeleccionada = { id: null, nombre: 'Sin Asignar' };
        
        // Sistema de licencias
        let licenciaInfo = {
            activa: false,
            tipo: 'none',
            fechaInicio: null,
            fechaExpiracion: null,
            clave: null,
            codigoCliente: null,
            nombreCliente: null,
            idEquipo: null
        };

        let idEquipoActual = '';

        const datosMesas = {
            "Salón Principal": [{ numero: 10, estado: "disponible", texto: "10" }, { numero: 11, estado: "ocupada", texto: "11" }],
            "Terraza": [{ numero: 20, estado: "disponible", texto: "20" }],
            "Sala Privada": [{ numero: 30, estado: "disponible", texto: "30" }]
        };

        const catalogoProductos = [
            { id: 1, categoria: "Entrantes", nombre: "Sopa de Mariscos", precio: 2600, emoji: "🥣" },
            { id: 2, categoria: "Entrantes", nombre: "Ensalada César", precio: 3200, emoji: "🥗" },
            { id: 5, categoria: "Arroces", nombre: "Arroz con Pollo", precio: 3500, emoji: "🍛" },
            { id: 8, categoria: "Bebidas", nombre: "Refresco Pepsi", precio: 1200, emoji: "🥤" }
        ];

        var layoutViewportTimer = null;

        function ajustarEscalaEnViewport(viewportEl, contentEl) {
            if (!viewportEl || !contentEl) return;
            contentEl.style.transform = 'none';
            const vw = viewportEl.clientWidth;
            const vh = viewportEl.clientHeight;
            if (vw < 8 || vh < 8) return;
            const gw = contentEl.scrollWidth;
            const gh = contentEl.scrollHeight;
            if (gw > vw || gh > vh) {
                const scale = Math.min(vw / gw, vh / gh, 1) * 0.97;
                contentEl.style.transform = 'scale(' + scale + ')';
            }
        }

        function ajustarLayoutViewport() {
            const mesasVp = document.querySelector('#mod-salones .mesas-grid-viewport');
            const mesasGrid = document.getElementById('contenedor-mesas');
            if (mesasVp && mesasGrid) ajustarEscalaEnViewport(mesasVp, mesasGrid);

            const famVp = document.querySelector('#facturacion-familias-view .facturacion-grid-viewport');
            const famGrid = document.getElementById('facturacion-familias-grid');
            if (famVp && famGrid && famGrid.offsetParent !== null) {
                ajustarEscalaEnViewport(famVp, famGrid);
            }

            const prodWrap = document.querySelector('#facturacion-productos-view .products-grid-wrapper');
            const prodGrid = document.getElementById('contenedor-items-productos');
            if (prodWrap && prodGrid && prodGrid.offsetParent !== null) {
                ajustarEscalaEnViewport(prodWrap, prodGrid);
            }
        }

        function programarAjusteLayoutViewport() {
            if (layoutViewportTimer) clearTimeout(layoutViewportTimer);
            layoutViewportTimer = setTimeout(function () {
                ajustarLayoutViewport();
                requestAnimationFrame(ajustarLayoutViewport);
            }, 60);
        }

        function cambiarModulo(moduloId, botonActivo) {
            document.querySelectorAll('.module-section').forEach(sec => sec.classList.remove('active'));
            document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
            const modulo = document.getElementById('mod-' + moduloId);
            if (modulo) modulo.classList.add('active');
            if (botonActivo) botonActivo.classList.add('active');
            if(moduloId === 'salones') cargarZonasMesas(salonActivo || 'Salón Principal');
            programarGuardarEstadoUI();
            programarAjusteLayoutViewport();
        }

        window.continuarDesdeSplash = continuarDesdeSplash;
        window.prepararPantallaInicio = prepararPantallaInicio;

        let splashTimerInicio = null;

        async function iniciarFlujoAplicacion() {
            forzarSalirModoMinimizado();
            const params = new URLSearchParams(window.location.search);
            if (params.get('activar') === '1' || window.location.hash === '#licencia') {
                abrirPantallaActivacionLicencia();
                finalizarArranqueUI();
                return;
            }
            if (params.get('impresoras') === '1' || window.location.hash === '#impresoras') {
                try {
                    const ok = await verificarLicenciaAlInicio();
                    if (!ok) {
                        prepararPantallaInicio();
                        mostrarSeleccionUsuarios();
                        finalizarArranqueUI();
                        return;
                    }
                    await abrirModuloImpresoras('configuracion');
                } catch (e) {
                    console.warn('inicio impresoras', e);
                    prepararPantallaInicio();
                    mostrarSeleccionUsuarios();
                }
                finalizarArranqueUI();
                return;
            }
            try {
                const ok = await verificarLicenciaAlInicio();
                if (!estaEnModoTrabajo()) {
                    await continuarInicioTrasLicencia();
                    finalizarArranqueUI();
                    return;
                }
                if (!ok) {
                    finalizarArranqueUI();
                    return;
                }
                await continuarInicioTrasLicencia();
                finalizarArranqueUI();
            } catch (e) {
                console.warn('iniciarFlujoAplicacion', e);
                if (!estaEnModoTrabajo()) {
                    prepararPantallaInicio();
                    mostrarSeleccionUsuarios();
                }
                finalizarArranqueUI();
            }
        }

        function abrirPantallaActivacionLicencia() {
            document.body.classList.add('en-pantalla-licencia', 'en-pantalla-inicio');
            const cont = document.getElementById('contenedor-inicio-sistema');
            if (cont) cont.classList.add('oculta-inicio');
            cambiarModulo('empleados', document.getElementById('btn-nav-empleados'));
            mostrarPantallaLicencia();
        }

        function cerrarPantallaActivacionLicencia() {
            document.getElementById('pantalla-licencia').classList.remove('activa');
            document.body.classList.remove('en-pantalla-licencia');
            const cont = document.getElementById('contenedor-inicio-sistema');
            if (licenciaDesdeConfig) {
                licenciaDesdeConfig = false;
                if (cont) cont.classList.add('oculta-inicio');
                abrirConfiguracion();
                return;
            }
            if (cont) cont.classList.remove('oculta-inicio');
            if (licenciaInfo.activa) {
                mostrarPantallaBienvenida();
            } else {
                mostrarSeleccionUsuarios();
            }
        }

        function mostrarPantallaBienvenida() {
            document.body.classList.add('en-pantalla-inicio');
            cambiarModulo('empleados', document.getElementById('btn-nav-empleados'));

            const cambio = document.getElementById('pantalla-cambio-empleado');
            const inicio = document.getElementById('contenedor-inicio-sistema');
            if (cambio) cambio.classList.add('oculta-inicio');
            if (inicio) inicio.classList.remove('oculta-inicio');

            const splash = document.getElementById('pantalla-bienvenida');
            const usuarios = document.getElementById('pantalla-seleccion-usuarios');
            if (!splash || !usuarios) return;

            splash.classList.remove('oculta-inicio');
            usuarios.classList.add('oculta-inicio');

            if (splashTimerInicio) clearTimeout(splashTimerInicio);
            splashTimerInicio = setTimeout(mostrarSeleccionUsuarios, 2500);

            splash.onclick = function() {
                if (splashTimerInicio) clearTimeout(splashTimerInicio);
                mostrarSeleccionUsuarios();
            };
        }

        function mostrarSeleccionUsuarios() {
            if (splashTimerInicio) {
                clearTimeout(splashTimerInicio);
                splashTimerInicio = null;
            }
            document.body.classList.add('en-pantalla-inicio');
            const splash = document.getElementById('pantalla-bienvenida');
            const usuarios = document.getElementById('pantalla-seleccion-usuarios');
            const cambio = document.getElementById('pantalla-cambio-empleado');
            const inicio = document.getElementById('contenedor-inicio-sistema');
            if (inicio) inicio.classList.remove('oculta-inicio');
            if (cambio) cambio.classList.add('oculta-inicio');
            if (splash) splash.classList.add('oculta-inicio');
            if (usuarios) usuarios.classList.remove('oculta-inicio');
            asegurarUsuariosLoginVisibles();
            actualizarAvisoLicenciaLogin();
            if (typeof window.reintentarInitSanmyAPI === 'function') {
                window.reintentarInitSanmyAPI();
            }
        }

        function actualizarAvisoLicenciaLogin() {
            const aviso = document.getElementById('aviso-licencia-login');
            if (!aviso) return;
            const sinLicencia = !licenciaInfo.activa || licenciaEstaExpirada();
            aviso.style.display = sinLicencia ? 'block' : 'none';
        }

        function asegurarUsuariosLoginVisibles() {
            const grid = document.getElementById('grid-login-empleados');
            const aviso = document.getElementById('aviso-sin-usuarios-login');
            if (!grid) return;
            const hayBotones = grid.querySelector('.btn-empleado-tactil');
            if (!hayBotones && typeof window.repoblarUsuariosRespaldoLogin === 'function') {
                window.repoblarUsuariosRespaldoLogin();
            }
            const hayFinal = grid.querySelector('.btn-empleado-tactil');
            if (aviso) aviso.style.display = hayFinal ? 'none' : 'block';
        }

        async function recargarUsuariosLogin() {
            if (typeof window.reintentarInitSanmyAPI === 'function') {
                await window.reintentarInitSanmyAPI(5);
            }
            asegurarUsuariosLoginVisibles();
        }

        function irAlLoginDesdeLicencia() {
            ocultarPantallaLicencia();
            prepararPantallaInicio();
            mostrarSeleccionUsuarios();
        }

        window.asegurarUsuariosLoginVisibles = asegurarUsuariosLoginVisibles;
        window.recargarUsuariosLogin = recargarUsuariosLogin;
        window.irAlLoginDesdeLicencia = irAlLoginDesdeLicencia;

        function actualizarUIEmpleadoActivo() {
            const nombre = empleadoActivo || '';
            document.getElementById('txt-usuario-activo').innerText = nombre ? "Usuario: " + nombre : "Usuario: Seleccione usuario";
            document.getElementById('lbl-usuario-salon').innerText = nombre ? "👤 Usuario: " + nombre : "👤 Usuario: Ninguno";
            const select = document.getElementById('select-usuarios');
            if (select) {
                select.value = nombre;
                select.disabled = !nombre;
            }
            const lblFactura = document.getElementById('txt-factura-empleado');
            if (lblFactura && nombre) {
                lblFactura.innerText = "EMP: " + nombre.split(" ")[0];
            }
            const lblCambio = document.getElementById('lbl-empleado-actual-cambio');
            if (lblCambio) lblCambio.innerText = nombre || '-';
            resaltarEmpleadoActivoEnGrid();
            actualizarBarraMinimizada();
        }

        function resaltarEmpleadoActivoEnGrid() {
            document.querySelectorAll('#grid-cambio-empleados .btn-empleado-tactil').forEach(function(btn) {
                btn.classList.toggle('empleado-activo', btn.dataset.empleado === empleadoActivo);
            });
        }

        function estaEnModoTrabajo() {
            return empleadoActivo !== '';
        }

        function mostrarPantallaCambioEmpleado() {
            document.body.classList.remove('en-pantalla-inicio');
            const inicio = document.getElementById('contenedor-inicio-sistema');
            const cambio = document.getElementById('pantalla-cambio-empleado');
            if (inicio) inicio.classList.add('oculta-inicio');
            if (cambio) cambio.classList.remove('oculta-inicio');
            actualizarUIEmpleadoActivo();
            programarGuardarEstadoUI();
        }

        function volverTrasCambioEmpleado() {
            const cambio = document.getElementById('pantalla-cambio-empleado');
            if (cambio) cambio.classList.add('oculta-inicio');
            cambiarModulo('salones', document.getElementById('btn-nav-salones'));
        }

        function cambiarEmpleadoEnTrabajo(nombreUsuario) {
            empleadoActivo = nombreUsuario;
            actualizarUIEmpleadoActivo();
            volverTrasCambioEmpleado();
        }

        function onCambioSelectEmpleado(nombre) {
            if (!nombre || !estaEnModoTrabajo()) return;
            empleadoActivo = nombre;
            actualizarUIEmpleadoActivo();
        }

        function seleccionarUsuarioDesdeBoton(nombreUsuario) {
            if (!nombreUsuario) return;
            try {
                empleadoActivo = nombreUsuario;
                salonActivo = 'Salón Principal';

                document.body.classList.remove('en-pantalla-inicio', 'en-pantalla-licencia');
                const licencia = document.getElementById('pantalla-licencia');
                if (licencia) licencia.classList.remove('activa');

                const contInicio = document.getElementById('contenedor-inicio-sistema');
                const cambio = document.getElementById('pantalla-cambio-empleado');
                if (contInicio) contInicio.classList.add('oculta-inicio');
                if (cambio) cambio.classList.add('oculta-inicio');

                actualizarUIEmpleadoActivo();

                const selectUsuarios = document.getElementById('select-usuarios');
                if (selectUsuarios) selectUsuarios.disabled = false;

                const botonSalones = document.getElementById('btn-nav-salones');
                if (botonSalones) {
                    cambiarModulo('salones', botonSalones);
                } else {
                    document.querySelectorAll('.module-section').forEach(function(sec) {
                        sec.classList.remove('active');
                    });
                    const modSalones = document.getElementById('mod-salones');
                    if (modSalones) modSalones.classList.add('active');
                    if (typeof cargarZonasMesas === 'function') {
                        cargarZonasMesas('Salón Principal');
                    }
                }
                finalizarArranqueUI();
                programarGuardarEstadoUI();
            } catch (e) {
                console.error('seleccionarUsuarioDesdeBoton', e);
                alert('No se pudo entrar al sistema. Pulse Ctrl+F5 para recargar.');
            }
        }

        function cargarZonasMesas(nombreSalon) {
            salonActivo = nombreSalon;
            document.getElementById('lbl-nombre-salon-texto').innerText = "🏛️ Salón: " + nombreSalon;
            const contenedor = document.getElementById('contenedor-mesas');
            contenedor.innerHTML = "";
            
            let mesasAMostrar = [];
            
            // Verificar si el salón está en datosMesas (salones predefinidos)
            if (datosMesas[nombreSalon]) {
                mesasAMostrar = datosMesas[nombreSalon];
            } else {
                // Buscar en salones creados dinámicamente
                const salonCreado = salonesCreados.find(s => s.nombre === nombreSalon);
                if (salonCreado) {
                    // Generar mesas dinámicamente según la cantidad
                    mesasAMostrar = [];
                    for (let i = 1; i <= salonCreado.cantidad; i++) {
                        mesasAMostrar.push({
                            numero: i,
                            estado: 'disponible',
                            texto: i.toString()
                        });
                    }
                }
            }
            
            mesasAMostrar.forEach(mesa => {
                const mesaDiv = document.createElement('div');
                mesaDiv.className = 'mesa-card';
                mesaDiv.onclick = function() { abrirFacturacionMesa(mesa.numero); };
                const claseEstado = mesa.estado === 'disponible' ? 'estado-disponible' : 'estado-ocupada';
                mesaDiv.innerHTML = `<div class="mesa-num">${mesa.numero}</div><div class="mesa-estado ${claseEstado}">${mesa.texto}</div>`;
                contenedor.appendChild(mesaDiv);
            });
            programarGuardarEstadoUI();
            programarAjusteLayoutViewport();
        }

        function marcarNavExpresActivo() {
            document.querySelectorAll('.nav-btn').forEach(function(btn) { btn.classList.remove('active'); });
            const btn = document.getElementById('btn-nav-expres');
            if (btn) btn.classList.add('active');
        }
        window.marcarNavExpresActivo = marcarNavExpresActivo;

        function irAModuloExpres() {
            if (!estaEnModoTrabajo()) {
                alert('Seleccione su usuario para usar Expres.');
                return;
            }
            modoVentaExpres = true;
            salonActivo = 'Expres';
            if (window.apiConectada && window.mesaExpresId) {
                window.abrirFacturacionMesa('EXP', window.mesaExpresId);
                setTimeout(marcarNavExpresActivo, 50);
            } else if (window.apiConectada && !window.mesaExpresId) {
                alert('Mesa Expres no disponible. Reinicie el servidor (ABRIR-SISTEMA.bat).');
            } else {
                abrirFacturacionMesa('EXPRES');
                marcarNavExpresActivo();
            }
            programarGuardarEstadoUI();
        }
        window.irAModuloExpres = irAModuloExpres;

        function abrirFacturacionMesa(numeroMesa) {
            if (numeroMesa !== 'EXP' && numeroMesa !== 'EXPRES') {
                modoVentaExpres = false;
            }
            mesaActiva = numeroMesa;
            cuentaMesaActual = [];
            subcuentaActiva = 1;
            subcuentasAbiertas = [1];
            window.subcuentaActiva = 1;
            window.mesaIdActiva = null;
            window.comandaIdActiva = null;
            cambiarModulo('productos', document.getElementById('btn-nav-productos'));
            seleccionarMetodoPago('Efectivo');
            document.getElementById('txt-factura-mesa').innerText = "MESA: " + numeroMesa;
            document.getElementById('txt-factura-salon').innerText = "SALÓN: " + salonActivo;
            document.getElementById('txt-factura-empleado').innerText = "EMP: " + (empleadoActivo ? empleadoActivo.split(" ")[0] : "--");
            actualizarTablaFactura();
            abrirVistaProductosFacturacionInicial();
            programarGuardarEstadoUI();
        }

        function abrirVistaProductosFacturacionInicial() {
            const familias = obtenerFamiliasFacturacion();
            if (!familias.length) {
                mostrarGridFamiliasFacturacion();
                return;
            }
            const preferida = familias.find(function (f) {
                return f.nombre === 'Entradas' || f.nombre === 'Entrantes';
            }) || familias[0];
            seleccionarFamiliaFacturacion(preferida);
        }

        function obtenerFamiliasFacturacion() {
            if (window.familiasLista && window.familiasLista.length) {
                return window.familiasLista;
            }
            try {
                const local = JSON.parse(localStorage.getItem('sanmy_familias_guardadas') || '[]');
                if (local.length) return local;
            } catch (e) {}
            const cats = [...new Set(catalogoProductos.map(p => p.categoria))];
            const colores = ['#ff6b81', '#4bcffa', '#ffc048', '#5758bb'];
            return cats.map(function(nombre, i) {
                return { id: i + 1, nombre: nombre, icono: '🏷️', color: colores[i % colores.length] };
            });
        }

        function renderGridFamiliasFacturacion() {
            const grid = document.getElementById('facturacion-familias-grid');
            if (!grid) return;
            const familias = obtenerFamiliasFacturacion();
            const colores = ['#ff6b81', '#4bcffa', '#ffc048', '#5758bb', '#6f42c1', '#28a745'];
            grid.innerHTML = '';
            if (!familias.length) {
                grid.innerHTML = '<p style="padding:20px;color:#666;">No hay familias configuradas.</p>';
                return;
            }
            familias.forEach(function(f, i) {
                const card = document.createElement('div');
                card.className = 'facturacion-familia-card';
                const color = f.color || colores[i % colores.length];
                card.style.borderColor = color;
                card.innerHTML =
                    '<div class="icono">' + (f.icono || '🏷️') + '</div>' +
                    '<div class="nombre">' + f.nombre + '</div>';
                card.onclick = function() { seleccionarFamiliaFacturacion(f); };
                grid.appendChild(card);
            });
            programarAjusteLayoutViewport();
        }

        function mostrarGridFamiliasFacturacion() {
            const famView = document.getElementById('facturacion-familias-view');
            const prodView = document.getElementById('facturacion-productos-view');
            if (famView) famView.style.display = 'flex';
            if (prodView) prodView.style.display = 'none';
            renderGridFamiliasFacturacion();
            programarGuardarEstadoUI();
        }

        function mostrarVistaProductosFacturacion(nombreFamilia) {
            const famView = document.getElementById('facturacion-familias-view');
            const prodView = document.getElementById('facturacion-productos-view');
            const lbl = document.getElementById('facturacion-familia-activa-label');
            if (famView) famView.style.display = 'none';
            if (prodView) prodView.style.display = 'flex';
            if (lbl) lbl.textContent = nombreFamilia || '';
            programarGuardarEstadoUI();
        }

        function seleccionarFamiliaFacturacion(familia) {
            mostrarVistaProductosFacturacion(familia.nombre);
            filtrarProductos(familia.nombre, familia.id);
        }

        function manejarClickNavFamilias() {
            if (estaEnModoTrabajo()) {
                if (!mesaActiva) {
                    alert('Seleccione una mesa en Salones para facturar.');
                    cambiarModulo('salones', document.getElementById('btn-nav-salones'));
                    return;
                }
                cambiarModulo('productos', document.getElementById('btn-nav-productos'));
                mostrarGridFamiliasFacturacion();
            } else {
                abrirModalTipoFamilia('config');
            }
        }

        function filtrarProductos(categoria, familiaId) {
            mostrarVistaProductosFacturacion(categoria);
            const contenedor = document.getElementById('contenedor-items-productos');
            contenedor.innerHTML = '';
            const productos = catalogoProductos.filter(function(p) {
                if (familiaId && p.familia_id) return p.familia_id === familiaId;
                return p.categoria === categoria;
            });
            if (!productos.length) {
                contenedor.innerHTML = '<p style="padding:20px;color:#666;">No hay productos en esta familia.</p>';
                return;
            }
            productos.forEach(function(prod) {
                const itemDiv = document.createElement('div');
                itemDiv.className = 'product-touch-card';
                itemDiv.onclick = function() { agregarProductoAFactura(prod); };
                itemDiv.innerHTML = '<div class="product-pic-box">' + prod.emoji + '</div><div class="product-name-box">' + prod.nombre + '</div><div class="product-price-box">₡' + prod.precio.toLocaleString('es-CR') + '</div>';
                contenedor.appendChild(itemDiv);
            });
            programarAjusteLayoutViewport();
        }

        function agregarProductoAFactura(producto) {
            const sc = subcuentaActiva || 1;
            const itemExistente = cuentaMesaActual.find(function (i) {
                return i.id === producto.id && normalizarSubcuenta(i) === sc;
            });
            if (itemExistente) itemExistente.cantidad++;
            else cuentaMesaActual.push({
                id: producto.id,
                nombre: producto.nombre,
                precio: producto.precio,
                cantidad: 1,
                subcuenta: sc
            });
            actualizarTablaFactura();
        }

        function actualizarTablaFactura() {
            if (window.subcuentaActiva != null) {
                subcuentaActiva = parseInt(window.subcuentaActiva, 10) || subcuentaActiva || 1;
            }
            const tbody = document.getElementById('invoice-items-body');
            tbody.innerHTML = '';
            const scActiva = subcuentaActiva || 1;
            const subtotalActiva = calcularSubtotalSubcuenta(scActiva);
            totalNumericoActual = calcularTotalConIva(subtotalActiva);

            cuentaMesaActual.forEach(function (item, index) {
                const sc = normalizarSubcuenta(item);
                const totalItem = item.precio * item.cantidad;
                const tr = document.createElement('tr');
                tr.onclick = function () { abrirPantallaModificarProducto(index); };
                const badgeClass =
                    'badge-subcuenta' + (sc === scActiva ? ' badge-subcuenta-activa' : '');
                tr.innerHTML =
                    '<td style="font-weight:bold; color:#4a54be;">' + item.cantidad + '</td>' +
                    '<td><span class="' + badgeClass + '" onclick="event.stopPropagation(); seleccionarSubcuenta(' + sc + ')">C' + sc + '</span>' + item.nombre + '</td>' +
                    '<td style="text-align:right; font-weight:bold;">₡' + totalItem.toLocaleString('es-CR') + '</td>';
                tbody.appendChild(tr);
            });

            document.getElementById('txt-factura-total').innerText =
                totalNumericoActual.toLocaleString('es-CR', { minimumFractionDigits: 2 });
            window.totalNumericoActual = totalNumericoActual;
            window.subcuentaActiva = subcuentaActiva;
            renderBarraSubcuentas();
            programarGuardarEstadoUI();
            programarAjusteLayoutViewport();
        }

        function seleccionarMetodoPago(metodo) {
            metodoPagoSeleccionado = metodo;
            document.querySelectorAll('.btn-pay-method').forEach(btn => btn.classList.remove('active'));
            const ids = { Efectivo: 'btn-pago-efectivo', Tarjeta: 'btn-pago-tarjeta', SINPE: 'btn-pago-sinpe' };
            const btn = document.getElementById(ids[metodo]);
            if (btn) btn.classList.add('active');
            programarGuardarEstadoUI();
        }

        function formatearColones(monto) {
            return "₡" + monto.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        function parseMontoPago(texto) {
            if (!texto) return 0;
            const normalizado = String(texto).replace(/\./g, '').replace(',', '.');
            const valor = parseFloat(normalizado);
            return isNaN(valor) ? 0 : valor;
        }

        function obtenerOpcionesCobroDocumentos() {
            const chkRecibo = document.getElementById('chk-cobro-imprimir-recibo');
            const chkFactura = document.getElementById('chk-cobro-imprimir-factura');
            const chkCorreo = document.getElementById('chk-cobro-enviar-correo');
            const chkFE = document.getElementById('chk-cobro-factura-electronica');
            const inputEmail = document.getElementById('input-cobro-email');
            const feCedula = document.getElementById('input-cobro-fe-cedula');
            const feNombre = document.getElementById('input-cobro-fe-nombre');
            const feEmail = document.getElementById('input-cobro-fe-email');
            const feTipo = document.getElementById('select-cobro-fe-tipo-id');
            return {
                imprimirRecibo: chkRecibo ? chkRecibo.checked : false,
                imprimirFactura: chkFactura ? chkFactura.checked : false,
                enviarCorreo: chkCorreo ? chkCorreo.checked : false,
                facturaElectronica: chkFE ? chkFE.checked : false,
                email: inputEmail ? inputEmail.value.trim() : '',
                feTipo: feTipo ? feTipo.value : '01',
                feCedula: feCedula ? feCedula.value.trim() : '',
                feNombre: feNombre ? feNombre.value.trim() : '',
                feEmail: feEmail ? feEmail.value.trim() : ''
            };
        }

        function guardarPreferenciasCobroDocs() {
            try {
                const opts = obtenerOpcionesCobroDocumentos();
                localStorage.setItem(COBRO_DOC_PREFS_KEY, JSON.stringify({
                    imprimirRecibo: opts.imprimirRecibo,
                    imprimirFactura: opts.imprimirFactura,
                    enviarCorreo: opts.enviarCorreo,
                    facturaElectronica: opts.facturaElectronica,
                    email: opts.email,
                    feTipo: opts.feTipo,
                    feCedula: opts.feCedula,
                    feNombre: opts.feNombre,
                    feEmail: opts.feEmail
                }));
            } catch (e) {}
        }

        function restaurarPreferenciasCobroDocs() {
            try {
                const raw = localStorage.getItem(COBRO_DOC_PREFS_KEY);
                if (raw) {
                    const p = JSON.parse(raw);
                    const chkRecibo = document.getElementById('chk-cobro-imprimir-recibo');
                    const chkFactura = document.getElementById('chk-cobro-imprimir-factura');
                    const chkCorreo = document.getElementById('chk-cobro-enviar-correo');
                    const chkFE = document.getElementById('chk-cobro-factura-electronica');
                    const inputEmail = document.getElementById('input-cobro-email');
                    const feCedula = document.getElementById('input-cobro-fe-cedula');
                    const feNombre = document.getElementById('input-cobro-fe-nombre');
                    const feEmail = document.getElementById('input-cobro-fe-email');
                    const feTipo = document.getElementById('select-cobro-fe-tipo-id');
                    if (chkRecibo && p.imprimirRecibo !== undefined) chkRecibo.checked = p.imprimirRecibo;
                    if (chkFactura && p.imprimirFactura !== undefined) chkFactura.checked = p.imprimirFactura;
                    if (chkCorreo && p.enviarCorreo !== undefined) chkCorreo.checked = p.enviarCorreo;
                    if (chkFE && p.facturaElectronica !== undefined) chkFE.checked = p.facturaElectronica;
                    if (inputEmail && p.email) inputEmail.value = p.email;
                    if (feTipo && p.feTipo) feTipo.value = p.feTipo;
                    if (feCedula && p.feCedula) feCedula.value = p.feCedula;
                    if (feNombre && p.feNombre) feNombre.value = p.feNombre;
                    if (feEmail && p.feEmail) feEmail.value = p.feEmail;
                    toggleEmailCobroInput();
                    if (typeof toggleFeCobroCampos === 'function') toggleFeCobroCampos();
                } else if (window.SanmyPrint && SanmyPrint.getConfig().auto_recibo) {
                    const chkRecibo = document.getElementById('chk-cobro-imprimir-recibo');
                    if (chkRecibo) chkRecibo.checked = true;
                }
            } catch (e) {}
        }

        function toggleEmailCobroInput() {
            const chk = document.getElementById('chk-cobro-enviar-correo');
            const input = document.getElementById('input-cobro-email');
            if (!input) return;
            const activo = chk && chk.checked;
            input.disabled = !activo;
            if (!activo) input.value = '';
        }

        function prepararDatosVentaCobro(montoPagado, vuelto) {
            const items = obtenerItemsSubcuentaActiva().map(function (item) {
                return {
                    nombre: item.nombre,
                    cantidad: item.cantidad,
                    precio: item.precio,
                    total: item.precio * item.cantidad
                };
            });
            return {
                mesa: mesaActiva || '--',
                salon: salonActivo || '--',
                empleado: empleadoActivo || '--',
                metodo: metodoPagoSeleccionado || 'Efectivo',
                subcuenta: subcuentaActiva || 1,
                total: totalNumericoActual,
                montoPagado: montoPagado,
                vuelto: vuelto,
                items: items,
                fecha: new Date().toLocaleString('es-CR')
            };
        }

        function construirHtmlDocumentoCobro(tipo, datos) {
            if (window.SanmyPrint) {
                return SanmyPrint.construirHtmlDocumento(tipo, datos);
            }
            const titulo = tipo === 'factura' ? 'FACTURA' : 'RECIBO';
            let lineas = '';
            datos.items.forEach(function(it) {
                lineas +=
                    '<tr><td style="padding:4px 0;">' + it.cantidad + '</td>' +
                    '<td style="padding:4px 6px;">' + it.nombre + '</td>' +
                    '<td style="padding:4px 0;text-align:right;">' + formatearColones(it.total) + '</td></tr>';
            });
            return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + titulo + '</title>' +
                '<style>body{font-family:Arial,sans-serif;padding:16px;font-size:13px;}h1{font-size:16px;margin:0 0 8px;}table{width:100%;border-collapse:collapse;}th{text-align:left;border-bottom:1px solid #ccc;padding:4px 0;}</style></head><body>' +
                '<h1>SANMY — ' + titulo + '</h1>' +
                '<p style="font-size:11px;color:#555;">' + datos.fecha + '</p>' +
                '<p>Mesa: ' + datos.mesa + ' · Salón: ' + datos.salon + '<br>Atendió: ' + datos.empleado + '</p>' +
                '<table><thead><tr><th>Cant.</th><th>Producto</th><th style="text-align:right;">Total</th></tr></thead><tbody>' + lineas + '</tbody></table>' +
                '<p style="margin-top:12px;font-weight:bold;">Total: ' + formatearColones(datos.total) + '</p>' +
                '<p>Pagó: ' + formatearColones(datos.montoPagado) + ' · Vuelto: ' + formatearColones(datos.vuelto) + '</p>' +
                '<p>Método: ' + datos.metodo + '</p></body></html>';
        }

        function imprimirDocumentoCobro(tipo, datos) {
            if (window.SanmyPrint) {
                try {
                    SanmyPrint.imprimirDocumento(tipo, datos).catch(function(e) {
                        console.warn('imprimirDocumentoCobro SanmyPrint', e);
                    });
                    return true;
                } catch (e) {
                    console.warn('imprimirDocumentoCobro SanmyPrint', e);
                }
            }
            try {
                const html = construirHtmlDocumentoCobro(tipo, datos);
                const ventana = window.open('', '_blank', 'width=420,height=640');
                if (!ventana) {
                    alert('No se pudo abrir la ventana de impresión. Permita ventanas emergentes.');
                    return false;
                }
                ventana.document.open();
                ventana.document.write(html);
                ventana.document.close();
                ventana.focus();
                setTimeout(function() {
                    ventana.print();
                    ventana.close();
                }, 300);
                return true;
            } catch (e) {
                console.warn('imprimirDocumentoCobro', e);
                return false;
            }
        }

        function ejecutarDocumentosPostCobro(datosVenta, resultadoCobro) {
            const opts = obtenerOpcionesCobroDocumentos();
            const realizados = [];

            if (opts.imprimirRecibo) {
                if (imprimirDocumentoCobro('recibo', datosVenta)) realizados.push('Recibo impreso');
            }
            if (opts.imprimirFactura) {
                if (imprimirDocumentoCobro('factura', datosVenta)) realizados.push('Factura impresa');
            }
            if (opts.enviarCorreo) {
                let email = opts.email;
                if (!email) {
                    email = prompt('Correo del cliente para enviar el comprobante:', '') || '';
                    if (email) {
                        const inputEmail = document.getElementById('input-cobro-email');
                        if (inputEmail) inputEmail.value = email;
                        guardarPreferenciasCobroDocs();
                    }
                }
                if (email) {
                    console.log('Enviar comprobante por correo a:', email, datosVenta);
                    realizados.push('Correo pendiente de envío a ' + email);
                } else {
                    alert('Marque enviar por correo pero no indicó un email.');
                }
            }
            if (opts.facturaElectronica) {
                const fe = resultadoCobro && resultadoCobro.factura_electronica;
                if (fe && fe.ok) {
                    realizados.push('Factura electrónica — clave ' + (fe.clave || 'emitida'));
                } else if (fe && fe.ok === false) {
                    realizados.push('Factura electrónica falló: ' + (fe.error || 'error'));
                } else {
                    realizados.push('Factura electrónica pendiente (modo offline)');
                }
            }

            return realizados;
        }
        window.ejecutarDocumentosPostCobro = ejecutarDocumentosPostCobro;
        window.prepararDatosVentaCobro = prepararDatosVentaCobro;

        function abrirPantallaCobroModal() {
            if (!obtenerItemsSubcuentaActiva().length) {
                alert('La cuenta ' + (subcuentaActiva || 1) + ' está vacía.');
                return;
            }

            const esEfectivo = metodoPagoSeleccionado === 'Efectivo';
            const bloquePaga = document.getElementById('bloque-paga-cliente');
            const panelInferior = document.querySelector('#pago-modal .pago-panel-inferior');
            const badge = document.getElementById('pago-metodo-badge');
            const iconos = { Efectivo: '💵', Tarjeta: '💳', SINPE: '📱' };

            document.getElementById('modal-txt-total').innerText = formatearColones(totalNumericoActual);
            document.getElementById('input-monto-pago').value = '';
            document.getElementById('pago-info-mesa').innerText =
                'Mesa ' + (mesaActiva || '--') + ' · Cuenta ' + (subcuentaActiva || 1) +
                ' · ' + (salonActivo || '--') + ' · ' + (empleadoActivo || '--');
            if (badge) badge.innerText = (iconos[metodoPagoSeleccionado] || '💵') + ' ' + metodoPagoSeleccionado;
            if (bloquePaga) bloquePaga.classList.toggle('no-efectivo', !esEfectivo);
            if (panelInferior) panelInferior.classList.toggle('no-efectivo', !esEfectivo);

            if (!esEfectivo) {
                document.getElementById('input-monto-pago').value = totalNumericoActual.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            }
            calcularVueltoAutomatico();

            const modal = document.getElementById('pago-modal');
            if (modal && modal.parentElement !== document.body) {
                document.body.appendChild(modal);
            }
            modal.classList.add('activa');
            if (esEfectivo) {
                setTimeout(function() { document.getElementById('input-monto-pago').focus(); }, 200);
            }
            restaurarPreferenciasCobroDocs();
        }

        function cerrarPantallaCobroModal() {
            document.getElementById('pago-modal').classList.remove('activa');
        }

        function calcularVueltoAutomatico() {
            const esEfectivo = metodoPagoSeleccionado === 'Efectivo';
            const montoPagado = esEfectivo
                ? parseMontoPago(document.getElementById('input-monto-pago').value)
                : totalNumericoActual;
            let vuelto = montoPagado - totalNumericoActual;
            if (vuelto < 0) vuelto = 0;

            const pagaDisplay = document.getElementById('modal-txt-paga-display');
            if (pagaDisplay) pagaDisplay.innerText = formatearColones(montoPagado);
            document.getElementById('modal-txt-vuelto').innerText = formatearColones(vuelto);
        }

        function tecladoPagoPresionar(caracter) {
            const input = document.getElementById('input-monto-pago');
            if (caracter === ',' && input.value.includes(',')) return;
            input.value += caracter;
            calcularVueltoAutomatico();
        }

        function tecladoPagoBorrar() {
            const input = document.getElementById('input-monto-pago');
            input.value = input.value.slice(0, -1);
            calcularVueltoAutomatico();
        }

        function tecladoPagoLimpiar() {
            document.getElementById('input-monto-pago').value = '';
            calcularVueltoAutomatico();
        }

        function pagoExacto() {
            document.getElementById('input-monto-pago').value = totalNumericoActual.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            calcularVueltoAutomatico();
        }

        function finalizarTransaccionExitosa() {
            if (!obtenerItemsSubcuentaActiva().length) {
                alert('La cuenta ' + (subcuentaActiva || 1) + ' está vacía.');
                return;
            }

            const esEfectivo = metodoPagoSeleccionado === 'Efectivo';
            const montoPagado = esEfectivo
                ? parseMontoPago(document.getElementById('input-monto-pago').value)
                : totalNumericoActual;

            if (esEfectivo && montoPagado < totalNumericoActual) {
                alert('El monto pagado es menor al total. Verifique con cuánto paga el cliente.');
                return;
            }

            if (typeof validarDatosFeCobro === 'function') {
                const feVal = validarDatosFeCobro();
                if (!feVal.ok) {
                    alert(feVal.error);
                    return;
                }
            }

            const vuelto = Math.max(0, montoPagado - totalNumericoActual);
            const datosVenta = prepararDatosVentaCobro(montoPagado, vuelto);
            ejecutarDocumentosPostCobro(datosVenta);
            alert('¡Venta completada!\n\nCuenta ' + (subcuentaActiva || 1) +
                '\nPagó: ' + formatearColones(montoPagado) + '\nVuelto: ' + formatearColones(vuelto));
            cerrarPantallaCobroModal();

            const scCobrada = subcuentaActiva || 1;
            cuentaMesaActual = cuentaMesaActual.filter(function (item) {
                return normalizarSubcuenta(item) !== scCobrada;
            });

            if (cuentaMesaActual.length === 0) {
                borrarVentaActual();
                if (modoVentaExpres) {
                    irAModuloExpres();
                } else {
                    cambiarModulo('salones', document.getElementById('btn-nav-salones'));
                }
            } else {
                sincronizarSubcuentasAbiertas();
                const conProductos = listarSubcuentasConProductos();
                subcuentaActiva = conProductos.length ? conProductos[0] : subcuentasAbiertas[0] || 1;
                window.subcuentaActiva = subcuentaActiva;
                actualizarTablaFactura();
            }
        }

        function borrarVentaActual() {
            cuentaMesaActual = [];
            subcuentasAbiertas = [1];
            subcuentaActiva = 1;
            window.subcuentaActiva = 1;
            actualizarTablaFactura();
        }

        // ==================================================== */
        // FUNCIONES DE PANTALLA DE MODIFICACIÓN DE PRODUCTOS  */
        // ==================================================== */
        function abrirPantallaModificarProducto(index) {
            lineaActivaIndex = index;
            const item = cuentaMesaActual[index];
            
            // Mostrar datos actuales en el header
            document.getElementById('mod-cant-view').innerText = item.cantidad;
            document.getElementById('mod-nombre-view').innerText = item.nombre;
            document.getElementById('mod-precio-view').innerText = item.precio.toLocaleString('es-CR');
            document.getElementById('mod-total-view').innerText = (item.precio * item.cantidad).toLocaleString('es-CR');
            
            // Limpiar input y mostrar pantalla
            document.getElementById('input-editor-activo').value = "";
            document.getElementById('input-editor-activo').placeholder = "Seleccione una acción para editar...";
            document.getElementById('input-editor-activo').readOnly = true;
            ocultarTecladoModificar();
            document.getElementById('pantalla-modificar-producto').style.display = "flex";
        }

        function cerrarPantallaModificar() {
            document.getElementById('pantalla-modificar-producto').style.display = "none";
            ocultarTecladoModificar();
            lineaActivaIndex = -1;
        }

        function ocultarTecladoModificar() {
            const teclado = document.getElementById('teclado-modificar-producto');
            const btn = document.getElementById('btn-toggle-teclado-modificar');
            if (teclado) teclado.classList.remove('visible');
            if (btn) {
                btn.classList.remove('activo');
                btn.innerHTML = '⌨️ Teclado';
            }
        }

        function toggleTecladoModificar() {
            const teclado = document.getElementById('teclado-modificar-producto');
            const btn = document.getElementById('btn-toggle-teclado-modificar');
            if (!teclado) return;
            const visible = teclado.classList.toggle('visible');
            if (btn) {
                btn.classList.toggle('activo', visible);
                btn.innerHTML = visible ? '⌨️ Ocultar teclado' : '⌨️ Teclado';
            }
        }

        let accionModificarActiva = "";
        let valorOriginalBackup = "";

        function accionModificar(accion) {
            if (lineaActivaIndex === -1) return;
            
            accionModificarActiva = accion;
            const item = cuentaMesaActual[lineaActivaIndex];
            
            document.getElementById('input-editor-activo').readOnly = false;
            document.getElementById('input-editor-activo').value = "";
            
            switch(accion) {
                case 'borrar':
                    item.cantidad = 0;
                    cuentaMesaActual.splice(lineaActivaIndex, 1);
                    actualizarTablaFactura();
                    cerrarPantallaModificar();
                    return;
                    
                case 'precio':
                    document.getElementById('input-editor-activo').value = item.precio.toString();
                    document.getElementById('input-editor-activo').focus();
                    break;
                    
                case 'cantidad':
                    document.getElementById('input-editor-activo').value = item.cantidad.toString();
                    document.getElementById('input-editor-activo').focus();
                    break;
                    
                case 'texto':
                    document.getElementById('input-editor-activo').value = item.nombre;
                    document.getElementById('input-editor-activo').focus();
                    break;
                    
                case 'descuento':
                    document.getElementById('input-editor-activo').placeholder = "Ingrese porcentaje de descuento...";
                    document.getElementById('input-editor-activo').focus();
                    break;
            }
        }

        function tecladoPresionar(caracter) {
            const input = document.getElementById('input-editor-activo');
            input.value += caracter;
        }

        function tecladoBorrar() {
            const input = document.getElementById('input-editor-activo');
            input.value = input.value.slice(0, -1);
        }

        function procesarAceptarCambios() {
            if (lineaActivaIndex === -1 || !accionModificarActiva) return;
            
            const input = document.getElementById('input-editor-activo').value;
            const item = cuentaMesaActual[lineaActivaIndex];
            
            switch(accionModificarActiva) {
                case 'precio':
                    const nuevoPrecio = parseFloat(input);
                    if (!isNaN(nuevoPrecio) && nuevoPrecio > 0) {
                        item.precio = nuevoPrecio;
                    }
                    break;
                    
                case 'cantidad':
                    const nuevaCantidad = parseInt(input);
                    if (!isNaN(nuevaCantidad) && nuevaCantidad > 0) {
                        item.cantidad = nuevaCantidad;
                    }
                    break;
                    
                case 'texto':
                    if (input.trim()) {
                        item.nombre = input.trim();
                    }
                    break;
                    
                case 'descuento':
                    const descuento = parseFloat(input);
                    if (!isNaN(descuento) && descuento > 0 && descuento <= 100) {
                        item.precio = item.precio * (1 - descuento / 100);
                    }
                    break;
                    
                case 'obs_cocina':
                    if (input.trim()) {
                        item.obs_cocina = input.trim();
                    }
                    break;
            }
            
            actualizarTablaFactura();
            cerrarPantallaModificar();
        }

        function enviarPedidoCocina() {
            if (lineaActivaIndex === -1) return;
            
            const item = cuentaMesaActual[lineaActivaIndex];
            
            contadorPedidosEnviados++;
            alert(`🚀 Pedido enviado a cocina: ${item.nombre} (x${item.cantidad})\nTotal enviado: ${contadorPedidosEnviados}`);
            
            cerrarPantallaModificar();
        }

        function enviarPedidoCocinaGlobal() {
            if (cuentaMesaActual.length === 0) {
                alert("No hay productos en la cuenta para enviar.");
                return;
            }
            
            contadorPedidosEnviados++;
            
            // Enviar todos los productos de la cuenta actual a cocina
            alert(`🚀 **TODA LA CUENTA ENVIADA A COCINA**\n\nMesa: ${mesaActiva}\nSalón: ${salonActivo}\nItems: ${cuentaMesaActual.length}\nTotal enviado: ${contadorPedidosEnviados}`);
            
            // Opcional: Limpiar la cuenta después de enviar
            // cuentaMesaActual = [];
            // actualizarTablaFactura();
        }

        function limpiarComandaCompleta() {
            if (cuentaMesaActual.length === 0) {
                alert("No hay productos en la comanda para borrar.");
                return;
            }
            
            if (confirm(`¿Está seguro de borrar TODA la comanda de la mesa ${mesaActiva}?`)) {
                cuentaMesaActual = [];
                actualizarTablaFactura();
                alert("Comanda completada eliminada.");
            }
        }

        function cerrarOverlaysActivos() {
            const pago = document.getElementById('pago-modal');
            if (pago) pago.classList.remove('activa');
            const modificar = document.getElementById('pantalla-modificar-producto');
            if (modificar) modificar.style.display = 'none';
            const obs = document.getElementById('pantalla-obs-real');
            if (obs) obs.style.display = 'none';
            const modalFamilia = document.getElementById('modal-tipo-familia');
            if (modalFamilia) modalFamilia.style.display = 'none';
            const menuConfig = document.getElementById('menu-configuracion');
            if (menuConfig) menuConfig.style.display = 'none';
            const menuMant = document.getElementById('menu-mantenimiento');
            if (menuMant) menuMant.style.display = 'none';
            const licencia = document.getElementById('pantalla-licencia');
            if (licencia) licencia.classList.remove('activa');
            const reportes = document.getElementById('modulo-reportes');
            if (reportes) reportes.classList.remove('activo');
            const gastos = document.getElementById('gastos-modal');
            if (gastos) gastos.classList.remove('activa');
            document.body.classList.remove('en-pantalla-reportes-mantenimiento');
            forzarSalirModoMinimizado();
        }

        function cerrarSesion() {
            try {
            cancelarRestauracionUI = true;
            restaurandoEstadoUI = false;
            if (guardarEstadoTimer) {
                clearTimeout(guardarEstadoTimer);
                guardarEstadoTimer = null;
            }

            empleadoActivo = "";
            salonActivo = "";
            mesaActiva = "";
            cuentaMesaActual = [];
            modoVentaExpres = false;
            subcuentaActiva = 1;
            subcuentasAbiertas = [1];
            window.subcuentaActiva = 1;
            limpiarEstadoUI();
            window.usuarioIdActivo = null;
            window.comandaIdActiva = null;
            window.mesaIdActiva = null;
            window.salonIdActivo = null;

            cerrarOverlaysActivos();

            const cambio = document.getElementById('pantalla-cambio-empleado');
            const contInicio = document.getElementById('contenedor-inicio-sistema');
            if (cambio) cambio.classList.add('oculta-inicio');
            if (contInicio) contInicio.classList.remove('oculta-inicio');

            document.body.classList.remove('en-pantalla-licencia', 'en-pantalla-productos-mantenimiento', 'en-pantalla-impresoras-mantenimiento');
            actualizarUIEmpleadoActivo();

            const selectUsuarios = document.getElementById('select-usuarios');
            if (selectUsuarios) {
                selectUsuarios.value = '';
                selectUsuarios.disabled = true;
            }

            cambiarModulo('empleados', document.getElementById('btn-nav-empleados'));
            mostrarSeleccionUsuarios();
            document.body.classList.add('en-pantalla-inicio');
            finalizarArranqueUI();
            } catch (e) {
                console.error('cerrarSesion', e);
                alert('No se pudo cerrar sesión. Pulse Ctrl+F5 para recargar.');
            }
        }

        var SANMY_VENTANA_ORIGINAL = null;
        var SANMY_MIN_BAR_ANCHO = 340;
        var SANMY_MIN_BAR_ALTO = 52;

        function actualizarBarraMinimizada() {
            const lbl = document.getElementById('sanmy-barra-min-usuario');
            if (!lbl) return;
            lbl.textContent = empleadoActivo ? empleadoActivo.split(' ')[0] : '';
        }

        function forzarSalirModoMinimizado() {
            document.body.classList.remove('sanmy-minimizado');
            SANMY_VENTANA_ORIGINAL = null;
        }

        function minimizarVentanaSanmy() {
            if (document.body.classList.contains('sanmy-minimizado')) return;

            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(function () {});
            }

            try {
                SANMY_VENTANA_ORIGINAL = {
                    width: window.outerWidth,
                    height: window.outerHeight,
                    left: window.screenX,
                    top: window.screenY
                };
                const ancho = SANMY_MIN_BAR_ANCHO;
                const alto = SANMY_MIN_BAR_ALTO;
                const left = Math.max(0, window.screen.availWidth - ancho - 12);
                const top = Math.max(0, window.screen.availHeight - alto - 12);
                window.resizeTo(ancho, alto);
                window.moveTo(left, top);
            } catch (e) {
                console.warn('minimizarVentanaSanmy resize', e);
            }

            document.body.classList.add('sanmy-minimizado');
            actualizarBarraMinimizada();
            if (typeof programarGuardarEstadoUI === 'function') programarGuardarEstadoUI();
        }

        function restaurarVentanaSanmy() {
            if (!document.body.classList.contains('sanmy-minimizado')) return;

            document.body.classList.remove('sanmy-minimizado');

            if (SANMY_VENTANA_ORIGINAL) {
                try {
                    window.resizeTo(
                        SANMY_VENTANA_ORIGINAL.width,
                        SANMY_VENTANA_ORIGINAL.height
                    );
                    window.moveTo(SANMY_VENTANA_ORIGINAL.left, SANMY_VENTANA_ORIGINAL.top);
                } catch (e) {
                    console.warn('restaurarVentanaSanmy resize', e);
                }
                SANMY_VENTANA_ORIGINAL = null;
            }

            if (typeof programarGuardarEstadoUI === 'function') programarGuardarEstadoUI();
        }

        window.minimizarVentanaSanmy = minimizarVentanaSanmy;
        window.restaurarVentanaSanmy = restaurarVentanaSanmy;

        let pantallaProductosOrigen = '';
        let pantallaImpresorasOrigen = '';

        function abrirMantenimiento() {
            cerrarMenuConfig();
            document.getElementById('menu-mantenimiento').style.display = 'flex';
            programarGuardarEstadoUI();
        }

        function cerrarMenuMantenimiento() {
            document.getElementById('menu-mantenimiento').style.display = 'none';
            programarGuardarEstadoUI();
        }

        function abrirConfiguracion() {
            cerrarMenuMantenimiento();
            document.getElementById('menu-configuracion').style.display = 'flex';
            programarGuardarEstadoUI();
        }

        function regresarAMenuConfiguracion() {
            abrirConfiguracion();
        }

        let licenciaDesdeConfig = false;

        function abrirLicenciaDesdeConfig() {
            licenciaDesdeConfig = true;
            cerrarMenuConfig();
            abrirPantallaActivacionLicencia();
        }

        function actualizarBotonesRegresarLicencia() {
            const esConfig = licenciaDesdeConfig;
            const texto = esConfig ? '↩️ Regresar' : '↩️ Salir';
            const btnTop = document.getElementById('btn-licencia-regresar-top');
            if (btnTop) {
                btnTop.textContent = texto;
                btnTop.className = esConfig ? 'btn-regresar-config' : 'btn-salir-pantalla';
            }
            const btnForm = document.getElementById('btn-licencia-regresar-form');
            if (btnForm) btnForm.textContent = texto;
        }

        function abrirPantallaProductosMantenimiento(origen, opciones) {
            opciones = opciones || {};
            const pantalla = document.getElementById('pantalla-productos');
            const pantallaConfig = document.getElementById('pantalla-configuracion');
            if (!pantalla) return;

            if (pantallaConfig) {
                pantallaConfig.classList.add('oculto');
                pantallaConfig.style.display = 'none';
            }

            pantallaProductosOrigen = origen === 'config' ? '' : (origen || 'mantenimiento');
            pantalla.classList.remove('oculto', 'modo-fullscreen-familia');
            pantalla.classList.add('activa', 'modo-compacto-mantenimiento');
            pantalla.style.removeProperty('display');

            const seccion = pantalla.querySelector('.seccion-hacienda');
            if (seccion) seccion.classList.remove('visible');
            const btnHacienda = document.getElementById('btn-toggle-hacienda');
            if (btnHacienda) btnHacienda.textContent = '📄 Mostrar datos Hacienda';

            const badge = document.getElementById('badge-familia-generica');
            if (badge) badge.style.display = 'none';

            const wrapper = document.getElementById('wrapper-tabla-productos');
            if (wrapper) wrapper.style.display = 'block';

            if (!opciones.skipInit) {
                productoMantenimientoEditandoId = null;
                initProductosMantenimiento();
            }

            if (typeof deshabilitarCamposProducto === 'function') deshabilitarCamposProducto();
            if (typeof ocultarTecladoProductos === 'function') ocultarTecladoProductos();
            document.body.classList.add('en-pantalla-productos-mantenimiento');

            const btnSalirTop = document.getElementById('btn-salir-productos-top');
            const btnSalirFoot = document.getElementById('btn-salir-productos');
            const esDesdeConfig = origen === 'configuracion';
            const textoVolver = esDesdeConfig ? '↩️ Regresar' : '↩️ Salir';
            if (btnSalirTop) btnSalirTop.textContent = textoVolver;
            if (btnSalirFoot) {
                const span = btnSalirFoot.querySelector('span');
                if (span) span.textContent = esDesdeConfig ? 'Regresar' : 'Salir';
            }

            programarGuardarEstadoUI();
        }

        function cerrarPantallaProductos() {
            const pantalla = document.getElementById('pantalla-productos');
            if (!pantalla) return;

            document.body.classList.remove('en-pantalla-productos-mantenimiento');

            pantalla.classList.remove('activa', 'modo-compacto-mantenimiento', 'modo-fullscreen-familia', 'edicion-activa');
            pantalla.classList.add('oculto');
            pantalla.style.removeProperty('display');

            const origen = pantallaProductosOrigen;
            pantallaProductosOrigen = '';

            if (typeof deshabilitarCamposProducto === 'function') deshabilitarCamposProducto();
            if (typeof ocultarTecladoProductos === 'function') ocultarTecladoProductos();
            if (typeof limpiarFormularioProducto === 'function') limpiarFormularioProducto();

            const seccion = pantalla.querySelector('.seccion-hacienda');
            if (seccion) seccion.classList.remove('visible');
            const btnHacienda = document.getElementById('btn-toggle-hacienda');
            if (btnHacienda) btnHacienda.textContent = '📄 Mostrar datos Hacienda';

            if (origen === 'mantenimiento') {
                abrirMantenimiento();
            } else if (origen === 'configuracion') {
                abrirConfiguracion();
            } else if (origen === 'herramientas') {
                abrirMantenimiento();
            } else if (origen === '' || origen === 'config') {
                const pantallaConfig = document.getElementById('pantalla-configuracion');
                if (pantallaConfig) {
                    pantallaConfig.classList.remove('oculto');
                    pantallaConfig.style.display = 'block';
                }
            }

            const wrapper = document.getElementById('wrapper-tabla-productos');
            if (wrapper) wrapper.style.display = 'none';
            productoMantenimientoEditandoId = null;
            programarGuardarEstadoUI();
        }

        // Sistema de navegación basado en eventos (DOMContentLoaded)
        document.addEventListener("DOMContentLoaded", function() {
            window.addEventListener('resize', programarAjusteLayoutViewport);
            programarAjusteLayoutViewport();
            // Cargar datos guardados desde localStorage al iniciar
            cargarSalonesDesdeLocalStorage();
            cargarProductosDesdeLocalStorage();
            actualizarSalonesDinamicos();
            actualizarTablaProductos();
            
            // 1. Obtener los elementos del DOM (Pantallas y Botones)
            const pantallaConfig = document.getElementById("pantalla-configuracion");
            const pantallaProductos = document.getElementById("pantalla-productos");
            
            const btnIrProductos = document.getElementById("btn-ir-productos");
            const btnIrSalones = document.getElementById("btn-ir-salones");
            const btnVolverConfig = document.getElementById("btn-volver-config");

            // 2. Evento: Al hacer clic en "Productos" desde Configuración
            if (btnIrProductos) {
                btnIrProductos.addEventListener("click", function() {
                    abrirPantallaProductosMantenimiento('config');
                });
            }

            if (btnIrSalones) {
                btnIrSalones.addEventListener("click", function() {
                    pantallaConfig.classList.add("oculto");
                    pantallaConfig.style.display = 'none';
                    abrirConfigSalones();
                });
            }

            // 3. Evento opcional: Para regresar a Configuración
            if (btnVolverConfig) {
                btnVolverConfig.addEventListener("click", function() {
                    cerrarPantallaProductos();
                });
            }
            
            // 4. Evento para volver desde productos
            const btnSalirProductos = document.getElementById("btn-salir-productos");
            if (btnSalirProductos) {
                btnSalirProductos.addEventListener("click", salirDesdePantallaProductos);
            }
            const btnSalirProductosTop = document.getElementById("btn-salir-productos-top");
            if (btnSalirProductosTop) {
                btnSalirProductosTop.addEventListener("click", salirDesdePantallaProductos);
            }
            
            // 5. Evento para botón Nuevo - Habilita campos para crear producto
            const btnNuevoProducto = document.getElementById("btn-nuevo-producto");
            if (btnNuevoProducto) {
                btnNuevoProducto.addEventListener("click", function() {
                    productoMantenimientoEditandoId = null;
                    const titulo = document.getElementById('titulo-pantalla-productos');
                    if (titulo) titulo.textContent = 'Nuevo producto';
                    habilitarCamposProducto();
                    limpiarFormularioProducto();
                });
            }
            
            // 6. Evento para botón Cancelar - Deshabilita campos y limpia
            const btnCancelarProducto = document.getElementById("btn-cancelar-producto");
            if (btnCancelarProducto) {
                btnCancelarProducto.addEventListener("click", function() {
                    deshabilitarCamposProducto();
                    limpiarFormularioProducto();
                });
            }
            
            // 7. Evento para botón Guardar
            const btnGuardarProducto = document.getElementById("btn-guardar-producto");
            if (btnGuardarProducto) {
                btnGuardarProducto.addEventListener("click", function() {
                    guardarProductoMantenimiento();
                });
            }

            const txtBuscarMant = document.getElementById('txt-buscar-producto-mant');
            if (txtBuscarMant) {
                txtBuscarMant.addEventListener('input', function() {
                    renderTablaProductosMantenimiento(txtBuscarMant.value.trim());
                });
            }

            initTecladoProductos();
            forzarSalirModoMinimizado();
            window.addEventListener('beforeunload', guardarEstadoUI);
            iniciarFlujoAplicacion();
        });
        
        // Funciones globales para el sistema de productos
        let campoActivoProducto = null;

        function setTecladoProductosActivo(activo) {
            document.querySelectorAll('#contenedor-teclados-productos .tecla').forEach(function(el) {
                if (activo) {
                    el.removeAttribute('disabled');
                    el.classList.remove('tecla-off');
                } else {
                    el.setAttribute('disabled', 'disabled');
                    el.classList.add('tecla-off');
                }
            });
            const btnTeclado = document.getElementById('btn-toggle-teclado-productos');
            if (btnTeclado) btnTeclado.disabled = !activo;
        }

        function ocultarTecladoProductos() {
            const cont = document.getElementById('contenedor-teclados-productos');
            const btn = document.getElementById('btn-toggle-teclado-productos');
            if (cont) cont.classList.remove('visible');
            if (btn) {
                btn.classList.remove('activo');
                const span = btn.querySelector('span');
                if (span) span.textContent = 'Teclado';
            }
        }

        function toggleTecladoProductos() {
            const cont = document.getElementById('contenedor-teclados-productos');
            const btn = document.getElementById('btn-toggle-teclado-productos');
            if (!cont || btn && btn.disabled) return;
            const visible = cont.classList.toggle('visible');
            if (btn) {
                btn.classList.toggle('activo', visible);
                const span = btn.querySelector('span');
                if (span) span.textContent = visible ? 'Ocultar' : 'Teclado';
            }
            if (visible && !campoActivoProducto) {
                const nombre = document.getElementById('txt-nombre');
                if (nombre && !nombre.disabled) {
                    nombre.focus();
                    campoActivoProducto = nombre;
                }
            }
        }

        function tecladoProductoPresionar(valor) {
            if (!campoActivoProducto || campoActivoProducto.disabled) {
                campoActivoProducto = document.getElementById('txt-nombre');
            }
            if (!campoActivoProducto || campoActivoProducto.disabled) return;
            campoActivoProducto.value += valor;
            campoActivoProducto.focus();
        }

        function tecladoProductoBorrar() {
            if (!campoActivoProducto || campoActivoProducto.disabled) return;
            campoActivoProducto.value = campoActivoProducto.value.slice(0, -1);
            campoActivoProducto.focus();
        }

        function tecladoProductoEspacio() {
            tecladoProductoPresionar(' ');
        }

        function initTecladoProductos() {
            document.querySelectorAll('#pantalla-productos input[type="text"], #pantalla-productos input[type="number"]').forEach(function(inp) {
                inp.addEventListener('focus', function() {
                    if (!inp.disabled) campoActivoProducto = inp;
                });
            });

            document.querySelectorAll('#contenedor-teclados-productos .tecla').forEach(function(tecla) {
                tecla.addEventListener('click', function() {
                    if (tecla.hasAttribute('disabled') || tecla.classList.contains('tecla-off')) return;
                    const id = tecla.id || '';
                    if (id === 'tecla-borrar') {
                        tecladoProductoBorrar();
                        return;
                    }
                    if (id === 'tecla-espacio') {
                        tecladoProductoEspacio();
                        return;
                    }
                    if (id === 'btn-ok') {
                        ocultarTecladoProductos();
                        return;
                    }
                    const texto = (tecla.textContent || '').trim();
                    if (texto && texto !== 'BORRAR' && texto !== 'ESPACIO' && texto !== 'OK') {
                        tecladoProductoPresionar(texto);
                    }
                });
            });
        }

        function habilitarCamposProducto() {
            const pantalla = document.getElementById('pantalla-productos');
            if (pantalla) pantalla.classList.add('edicion-activa');
            document.querySelectorAll('#pantalla-productos input, #pantalla-productos select').forEach(function(el) {
                if (el.id !== 'btn-salir-productos') el.disabled = false;
            });
            setTecladoProductosActivo(true);
            const btnGuardar = document.getElementById('btn-guardar-producto');
            const btnCancelar = document.getElementById('btn-cancelar-producto');
            const btnBuscar = document.getElementById('btn-buscar-producto');
            const txtBuscar = document.getElementById('txt-buscar-producto-mant');
            if (btnGuardar) btnGuardar.disabled = false;
            if (btnCancelar) btnCancelar.disabled = false;
            if (btnBuscar) btnBuscar.disabled = false;
            if (txtBuscar) txtBuscar.disabled = false;
            document.querySelectorAll('.btn-familia-nav').forEach(function(b) { b.disabled = false; });
            const nombre = document.getElementById('txt-nombre');
            if (nombre) {
                nombre.focus();
                campoActivoProducto = nombre;
            }
        }
        
        function deshabilitarCamposProducto() {
            const pantalla = document.getElementById('pantalla-productos');
            if (pantalla) pantalla.classList.remove('edicion-activa');
            document.querySelectorAll('#pantalla-productos input, #pantalla-productos select').forEach(function(el) {
                if (el.id !== 'btn-salir-productos') el.disabled = true;
            });
            setTecladoProductosActivo(false);
            ocultarTecladoProductos();
            campoActivoProducto = null;
            const btnGuardar = document.getElementById('btn-guardar-producto');
            const btnCancelar = document.getElementById('btn-cancelar-producto');
            const btnBuscar = document.getElementById('btn-buscar-producto');
            const txtBuscar = document.getElementById('txt-buscar-producto-mant');
            if (btnGuardar) btnGuardar.disabled = true;
            if (btnCancelar) btnCancelar.disabled = true;
            if (btnBuscar) btnBuscar.disabled = true;
            if (txtBuscar) txtBuscar.disabled = true;
            document.querySelectorAll('.btn-familia-nav').forEach(function(b) { b.disabled = true; });
        }

        function parseZonaFromDescripcion(desc) {
            if (!desc) return 'cocina';
            const m = String(desc).match(/Zona:\s*(barra|cocina)/i);
            return m ? m[1].toLowerCase() : 'cocina';
        }

        function initProductosMantenimiento() {
            return poblarFamiliasProductosMantenimiento().then(function() {
                return cargarListaProductosMantenimiento();
            }).then(function() {
                renderTablaProductosMantenimiento();
            });
        }

        async function poblarFamiliasProductosMantenimiento() {
            const lista = document.getElementById('lista-familias-texto');
            if (!lista) return;

            let familias = [{ id: null, nombre: 'Sin Asignar', icono: '—' }];
            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try {
                    const apiFamilias = await SanmyAPI.getFamilias();
                    if (apiFamilias && apiFamilias.length) {
                        familias = [{ id: null, nombre: 'Sin Asignar', icono: '—' }].concat(apiFamilias);
                    }
                } catch (e) { console.error(e); }
            }
            if (familias.length <= 1) {
                familias = familias.concat([
                    { id: 1, nombre: 'Bebidas', icono: '🥤' },
                    { id: 2, nombre: 'Entradas', icono: '🥗' },
                    { id: 3, nombre: 'Platos Fuertes', icono: '🍛' },
                    { id: 4, nombre: 'Postres', icono: '🍰' }
                ]);
            }

            lista.innerHTML = '';
            familias.forEach(function(f, index) {
                const span = document.createElement('span');
                span.className = 'familia-item' + (index === 0 ? ' activa' : '');
                span.dataset.familiaId = f.id != null ? String(f.id) : '';
                span.dataset.familiaNombre = f.nombre;
                span.textContent = (f.icono ? f.icono + ' ' : '') + f.nombre;
                span.addEventListener('click', function() {
                    if (!document.getElementById('pantalla-productos').classList.contains('edicion-activa')) return;
                    seleccionarFamiliaProducto({ id: f.id, nombre: f.nombre }, span);
                });
                lista.appendChild(span);
            });

            if (familias.length) {
                seleccionarFamiliaProducto({ id: familias[0].id, nombre: familias[0].nombre }, lista.querySelector('.familia-item'));
            }
        }

        function seleccionarFamiliaProducto(familia, spanEl) {
            familiaProductoSeleccionada = {
                id: familia && familia.id != null ? familia.id : null,
                nombre: familia ? familia.nombre : 'Sin Asignar'
            };
            const ft = document.getElementById('familia-texto');
            if (ft) ft.innerText = familiaProductoSeleccionada.nombre;
            document.querySelectorAll('#lista-familias-texto .familia-item').forEach(function(el) {
                el.classList.remove('activa');
            });
            if (spanEl) spanEl.classList.add('activa');
        }

        function scrollFamiliasProductos(dir) {
            const lista = document.getElementById('lista-familias-texto');
            if (!lista) return;
            lista.scrollBy({ left: dir * 140, behavior: 'smooth' });
        }

        function toggleBuscarProductosMant() {
            const txt = document.getElementById('txt-buscar-producto-mant');
            if (!txt || txt.disabled) return;
            txt.focus();
            txt.select();
        }

        async function cargarListaProductosMantenimiento() {
            productosMantenimientoLista = [];

            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try {
                    const apiProductos = await SanmyAPI.getProductos();
                    apiProductos.forEach(function(p) {
                        productosMantenimientoLista.push({
                            id: p.id,
                            nombre: p.nombre,
                            familia_id: p.familia_id,
                            familia: p.familia_nombre || 'Sin Asignar',
                            precioVenta: p.precio_venta || 0,
                            coste: 0,
                            impuesto: 13,
                            codigoBarras: p.codigo || '',
                            stockActual: p.stock_actual || 0,
                            stockMinimo: p.stock_minimo || 0,
                            zonaPreparacion: parseZonaFromDescripcion(p.descripcion),
                            fechaCreacion: 'BD',
                            localOnly: false
                        });
                    });
                } catch (e) { console.error(e); }
            }

            productosCreados.forEach(function(p) {
            const yaEnLista = productosMantenimientoLista.some(function(x) {
                return x.nombre === p.nombre;
            });
                if (!yaEnLista) {
                    productosMantenimientoLista.push({
                        localId: p.localId || ('local-' + p.nombre),
                        nombre: p.nombre,
                        familia_id: p.familia_id || null,
                        familia: p.familia || 'Sin Asignar',
                        precioVenta: p.precioVenta || 0,
                        coste: p.coste || 0,
                        impuesto: p.impuesto || 13,
                        codigoBarras: p.codigoBarras || '',
                        zonaPreparacion: p.zonaPreparacion || 'cocina',
                        fechaCreacion: p.fechaCreacion || 'Local',
                        localOnly: true
                    });
                }
            });
        }

        function renderTablaProductosMantenimiento(filtro) {
            const cont = document.getElementById('tabla-productos-generales');
            if (!cont) return;

            const filtroTxt = (filtro || '').toLowerCase();
            let lista = productosMantenimientoLista;
            if (filtroTxt) {
                lista = productosMantenimientoLista.filter(function(p) {
                    return p.nombre.toLowerCase().indexOf(filtroTxt) >= 0 ||
                        (p.familia || '').toLowerCase().indexOf(filtroTxt) >= 0;
                });
            }

            let html = '<table style="width:100%;border-collapse:collapse;font-size:11px;">';
            html += '<thead style="background:#A3C9A8;color:white;position:sticky;top:0;">';
            html += '<tr><th style="padding:4px;border:1px solid #888;">Familia</th>';
            html += '<th style="padding:4px;border:1px solid #888;">Producto</th>';
            html += '<th style="padding:4px;border:1px solid #888;">Precio</th>';
            html += '<th style="padding:4px;border:1px solid #888;">Zona</th></tr></thead><tbody>';

            lista.forEach(function(p) {
                const rowId = p.id || p.localId;
                const activo = String(productoMantenimientoEditandoId) === String(rowId);
                html += '<tr class="producto-mant-row' + (activo ? ' producto-mant-activo' : '') + '" data-id="' + rowId + '">';
                html += '<td style="padding:4px;border:1px solid #ddd;background:#f0f0f0;font-weight:bold;">' + (p.familia || 'Sin Asignar') + '</td>';
                html += '<td style="padding:4px;border:1px solid #ddd;">' + p.nombre + '</td>';
                html += '<td style="padding:4px;border:1px solid #ddd;">' + Number(p.precioVenta || 0).toFixed(2) + '</td>';
                html += '<td style="padding:4px;border:1px solid #ddd;">' + (p.zonaPreparacion === 'barra' ? 'Barra' : 'Cocina') + '</td>';
                html += '</tr>';
            });

            html += '</tbody></table>';
            if (!lista.length) {
                html = '<p style="text-align:center;color:#666;padding:8px;font-size:11px;">No hay productos. Pulse <strong>Nuevo</strong> para crear uno.</p>';
            }

            cont.innerHTML = html;
            cont.querySelectorAll('.producto-mant-row').forEach(function(tr) {
                tr.addEventListener('click', function() {
                    seleccionarProductoMantenimiento(tr.getAttribute('data-id'));
                });
            });
        }

        function seleccionarProductoMantenimiento(id) {
            const producto = productosMantenimientoLista.find(function(p) {
                return String(p.id) === String(id) || String(p.localId) === String(id);
            });
            if (!producto) return;

            productoMantenimientoEditandoId = producto.id || producto.localId;
            cargarProductoEnFormulario(producto);
            habilitarCamposProducto();

            const titulo = document.getElementById('titulo-pantalla-productos');
            if (titulo) titulo.textContent = 'Modificar producto';

            const txtBuscar = document.getElementById('txt-buscar-producto-mant');
            renderTablaProductosMantenimiento(txtBuscar ? txtBuscar.value.trim() : '');
            programarGuardarEstadoUI();
        }

        function cargarProductoEnFormulario(producto) {
            const txtNombre = document.getElementById('txt-nombre');
            const txtBarras = document.getElementById('txt-barras');
            const txtCoste = document.getElementById('txt-coste');
            const txtImpuesto = document.getElementById('txt-impuesto');
            const txtPrecio = document.getElementById('txt-precio-venta');
            const selectZona = document.getElementById('select-zona-preparacion');
            const txtStockActual = document.getElementById('txt-stock-actual');
            const txtStockMinimo = document.getElementById('txt-stock-minimo');

            if (txtNombre) txtNombre.value = producto.nombre || '';
            if (txtBarras) txtBarras.value = producto.codigoBarras || '';
            if (txtCoste) txtCoste.value = producto.coste || 0;
            if (txtImpuesto) txtImpuesto.value = producto.impuesto || 13;
            if (txtPrecio) txtPrecio.value = producto.precioVenta || 0;
            if (selectZona) selectZona.value = producto.zonaPreparacion || 'cocina';
            if (txtStockActual) txtStockActual.value = producto.stockActual != null ? producto.stockActual : 0;
            if (txtStockMinimo) txtStockMinimo.value = producto.stockMinimo != null ? producto.stockMinimo : 0;

            const lista = document.getElementById('lista-familias-texto');
            const nombreFamilia = producto.familia || 'Sin Asignar';
            let spanActivo = null;
            if (lista) {
                lista.querySelectorAll('.familia-item').forEach(function(el) {
                    const match = el.dataset.familiaNombre === nombreFamilia ||
                        el.textContent.indexOf(nombreFamilia) >= 0;
                    el.classList.toggle('activa', match);
                    if (match) spanActivo = el;
                });
            }
            seleccionarFamiliaProducto({
                id: producto.familia_id != null ? producto.familia_id : null,
                nombre: nombreFamilia
            }, spanActivo);
        }
        
        function limpiarFormularioProducto() {
            productoMantenimientoEditandoId = null;
            const titulo = document.getElementById('titulo-pantalla-productos');
            if (titulo) titulo.textContent = 'Gestión de Productos';

            const txtNombre = document.getElementById('txt-nombre');
            const txtBarras = document.getElementById('txt-barras');
            if (txtNombre) txtNombre.value = '';
            if (txtBarras) txtBarras.value = '';

            const txtCoste = document.getElementById('txt-coste');
            const txtImpuesto = document.getElementById('txt-impuesto');
            const txtPrecio = document.getElementById('txt-precio-venta');
            const txtStockActual = document.getElementById('txt-stock-actual');
            const txtStockMinimo = document.getElementById('txt-stock-minimo');
            if (txtCoste) txtCoste.value = '0';
            if (txtImpuesto) txtImpuesto.value = '13';
            if (txtPrecio) txtPrecio.value = '0';
            if (txtStockActual) txtStockActual.value = '0';
            if (txtStockMinimo) txtStockMinimo.value = '5';

            const selectZona = document.getElementById('select-zona-preparacion');
            if (selectZona) selectZona.value = '';

            const txtBuscar = document.getElementById('txt-buscar-producto-mant');
            if (txtBuscar) txtBuscar.value = '';

            const lista = document.getElementById('lista-familias-texto');
            if (lista && lista.querySelector('.familia-item')) {
                const primero = lista.querySelector('.familia-item');
                const fid = primero.dataset.familiaId;
                seleccionarFamiliaProducto({
                    id: fid && fid !== '' ? parseInt(fid, 10) : null,
                    nombre: primero.dataset.familiaNombre || 'Sin Asignar'
                }, primero);
            } else {
                const familiaTexto = document.getElementById('familia-texto');
                if (familiaTexto) familiaTexto.innerText = 'Sin Asignar';
                familiaProductoSeleccionada = { id: null, nombre: 'Sin Asignar' };
            }

            renderTablaProductosMantenimiento();
        }

        async function guardarProductoMantenimiento() {
            const txtNombre = document.getElementById('txt-nombre');
            const selectZona = document.getElementById('select-zona-preparacion');
            const txtPrecio = document.getElementById('txt-precio-venta');
            const txtCoste = document.getElementById('txt-coste');
            const txtImpuesto = document.getElementById('txt-impuesto');
            const txtBarras = document.getElementById('txt-barras');
            const txtStockActual = document.getElementById('txt-stock-actual');
            const txtStockMinimo = document.getElementById('txt-stock-minimo');

            const nombre = txtNombre ? txtNombre.value.trim() : '';
            const zonaPreparacion = selectZona ? selectZona.value : '';
            const familia = familiaProductoSeleccionada.nombre || 'Sin Asignar';
            const precioVenta = parseFloat(txtPrecio && txtPrecio.value ? txtPrecio.value : 0) || 0;
            const coste = parseFloat(txtCoste && txtCoste.value ? txtCoste.value : 0) || 0;
            const impuesto = parseFloat(txtImpuesto && txtImpuesto.value ? txtImpuesto.value : 13) || 13;
            const codigoBarras = txtBarras ? txtBarras.value.trim() : '';
            const stockActual = txtStockActual ? parseInt(txtStockActual.value, 10) : 0;
            const stockMinimo = txtStockMinimo ? parseInt(txtStockMinimo.value, 10) : 0;

            if (!nombre) {
                alert('Por favor ingrese el nombre del producto');
                return;
            }
            if (!zonaPreparacion) {
                alert('Por favor seleccione la zona de preparación (Barra o Cocina)');
                return;
            }
            if (precioVenta <= 0) {
                alert('Por favor ingrese el precio de venta');
                return;
            }

            const payloadApi = {
                nombre: nombre,
                familia_id: familiaProductoSeleccionada.id,
                precio_venta: precioVenta,
                precio_costo: coste,
                zona_preparacion: zonaPreparacion,
                descripcion: 'Zona: ' + zonaPreparacion,
                stock_actual: isNaN(stockActual) ? 0 : Math.max(0, stockActual),
                stock_minimo: isNaN(stockMinimo) ? 0 : Math.max(0, stockMinimo)
            };
            if (codigoBarras) payloadApi.codigo = codigoBarras;

            let idGuardado = productoMantenimientoEditandoId;

            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try {
                    if (productoMantenimientoEditandoId && !String(productoMantenimientoEditandoId).startsWith('local-')) {
                        await SanmyAPI.actualizarProducto(productoMantenimientoEditandoId, payloadApi);
                        idGuardado = productoMantenimientoEditandoId;
                    } else {
                        const resp = await SanmyAPI.crearProducto(payloadApi);
                        idGuardado = resp.id;
                    }
                } catch (e) {
                    alert('Error al guardar en la base de datos: ' + (e.message || e));
                    return;
                }
            }

            const registroLocal = {
                localId: String(idGuardado || '').startsWith('local-') ? idGuardado : ('local-' + Date.now()),
                nombre: nombre,
                familia: familia,
                familia_id: familiaProductoSeleccionada.id,
                zonaPreparacion: zonaPreparacion,
                codigoBarras: codigoBarras,
                coste: coste,
                impuesto: impuesto,
                precioVenta: precioVenta,
                fechaCreacion: new Date().toLocaleString()
            };

            if (!window.apiConectada || typeof SanmyAPI === 'undefined') {
                const idxLocal = productosCreados.findIndex(function(p) {
                    return String(p.localId) === String(productoMantenimientoEditandoId) ||
                        (productoMantenimientoEditandoId && p.nombre === nombre);
                });
                if (idxLocal >= 0) {
                    productosCreados[idxLocal] = Object.assign(productosCreados[idxLocal], registroLocal);
                } else {
                    productosCreados.push(registroLocal);
                }
                guardarProductosEnLocalStorage();
            }

            const accion = productoMantenimientoEditandoId ? 'actualizado' : 'creado';
            alert('✅ Producto ' + accion + ' correctamente.\n\nNombre: ' + nombre + '\nFamilia: ' + familia + '\nPrecio: ' + precioVenta);

            productoMantenimientoEditandoId = null;
            await cargarListaProductosMantenimiento();
            renderTablaProductosMantenimiento();
            deshabilitarCamposProducto();
            limpiarFormularioProducto();
        }
        
        function actualizarTablaProductos() {
            if (document.getElementById('pantalla-productos') &&
                document.getElementById('pantalla-productos').classList.contains('modo-compacto-mantenimiento')) {
                renderTablaProductosMantenimiento();
                return;
            }
            const wrapper = document.getElementById('wrapper-tabla-productos');
            let tablaExistente = document.getElementById('tabla-productos-generales');

            if (!tablaExistente && wrapper) {
                tablaExistente = document.createElement('div');
                tablaExistente.id = 'tabla-productos-generales';
                wrapper.appendChild(tablaExistente);
            }

            if (!tablaExistente) return;

            if (wrapper && pantallaProductosOrigen === 'familias') {
                wrapper.style.display = 'block';
            }
            
            // Agrupar productos por familia
            const productosPorFamilia = {};
            productosCreados.forEach(producto => {
                if (!productosPorFamilia[producto.familia]) {
                    productosPorFamilia[producto.familia] = [];
                }
                productosPorFamilia[producto.familia].push(producto);
            });
            
            // Generar HTML de la tabla
            let tablaHTML = '<table style="width: 100%; border-collapse: collapse; font-size: 12px;">';
            tablaHTML += '<thead style="background: #A3C9A8; color: white; position: sticky; top: 0;">';
            tablaHTML += '<tr><th style="padding: 6px; text-align: left; border: 1px solid #888;">Familia</th><th style="padding: 6px; text-align: left; border: 1px solid #888;">Producto</th><th style="padding: 6px; text-align: left; border: 1px solid #888;">Zona</th><th style="padding: 6px; text-align: left; border: 1px solid #888;">Fecha</th></tr>';
            tablaHTML += '</thead><tbody>';
            
            Object.keys(productosPorFamilia).forEach(familia => {
                productosPorFamilia[familia].forEach(producto => {
                    tablaHTML += '<tr style="border-bottom: 1px solid #ddd;">';
                    tablaHTML += '<td style="padding: 5px; border: 1px solid #ddd; font-weight: bold; background: #f0f0f0;">' + familia + '</td>';
                    tablaHTML += '<td style="padding: 5px; border: 1px solid #ddd;">' + producto.nombre + '</td>';
                    tablaHTML += '<td style="padding: 5px; border: 1px solid #ddd; color: ' + (producto.zonaPreparacion === 'barra' ? 'blue' : 'green') + ';">' + (producto.zonaPreparacion === 'barra' ? 'Barra' : 'Cocina') + '</td>';
                    tablaHTML += '<td style="padding: 5px; border: 1px solid #ddd; font-size: 10px; color: #666;">' + producto.fechaCreacion + '</td>';
                    tablaHTML += '</tr>';
                });
            });
            
            tablaHTML += '</tbody></table>';
            
            if (productosCreados.length === 0) {
                tablaHTML = '<p style="text-align: center; color: #666; padding: 8px; font-size: 11px;">No hay productos guardados todavía.</p>';
            }
            
            tablaExistente.innerHTML = tablaHTML;
        }
        
        function mostrarPantalla(pantallaId) {
            document.querySelectorAll('.seccion-pantalla').forEach(function(pantalla) {
                if (pantalla.id === 'pantalla-productos') {
                    pantalla.classList.remove('activa', 'modo-compacto-mantenimiento', 'modo-fullscreen-familia', 'edicion-activa');
                }
                pantalla.classList.add('oculto');
                pantalla.style.display = 'none';
            });

            if (pantallaId === 'pantalla-productos') {
                abrirPantallaProductosMantenimiento('config');
                return;
            }

            const pantalla = document.getElementById(pantallaId);
            if (pantalla) {
                pantalla.classList.remove('oculto');
                pantalla.style.display = 'block';
            }
        }
        
        function cerrarPantallaConfiguracion() {
            document.body.classList.remove('en-pantalla-productos-mantenimiento');
            const pantalla = document.getElementById('pantalla-productos');
            if (pantalla) {
                pantalla.classList.remove('activa', 'modo-compacto-mantenimiento', 'modo-fullscreen-familia', 'edicion-activa');
                pantalla.classList.add('oculto');
                pantalla.style.removeProperty('display');
            }
            pantallaProductosOrigen = '';
            document.getElementById('pantalla-configuracion').style.display = 'none';
            document.getElementById('pantalla-configuracion').classList.add('oculto');
        }

        async function abrirConfigSalones() {
            if (window.apiConectada && typeof window.refrescarSalonesDesdeApi === 'function') {
                await window.refrescarSalonesDesdeApi();
            }
            document.getElementById('modulo-config-salones').style.display = 'flex';
            renderConfigSalonesLista();
            if (!configSalonEditandoId) {
                nuevoSalonConfig();
            }
            programarGuardarEstadoUI();
        }

        function obtenerSalonesParaConfig() {
            if (window.apiConectada && window.salonesLista && window.salonesLista.length) {
                return window.salonesLista.map(function(s) {
                    return {
                        id: s.id,
                        nombre: s.nombre,
                        cantidad: s.cantidad_mesas || 0,
                        servicio: s.servicio || false
                    };
                });
            }

            const lista = [];
            SALONES_BASE_OFFLINE.forEach(function(nombre, i) {
                if (salonesOcultosOffline.includes(nombre)) return;
                const meta = salonesCreados.find(function(s) { return s.nombre === nombre; });
                const mesas = datosMesas[nombre] || [];
                lista.push({
                    id: meta && meta.id ? meta.id : 'base-' + i,
                    nombre: nombre,
                    cantidad: mesas.length,
                    servicio: meta ? meta.servicio : false,
                    isBase: true
                });
            });

            salonesCreados.forEach(function(s) {
                if (!SALONES_BASE_OFFLINE.includes(s.nombre)) {
                    lista.push({
                        id: s.id || s.nombre,
                        nombre: s.nombre,
                        cantidad: s.cantidad || (datosMesas[s.nombre] ? datosMesas[s.nombre].length : 0),
                        servicio: s.servicio || false
                    });
                }
            });
            return lista;
        }

        function renderConfigSalonesLista() {
            const cont = document.getElementById('config-salones-lista');
            const select = document.getElementById('config-salon-select');
            const salones = obtenerSalonesParaConfig();

            if (select) {
                const valorActual = select.value;
                select.innerHTML = '<option value="">— Seleccione un salón —</option>';
                salones.forEach(function(s) {
                    const opt = document.createElement('option');
                    opt.value = String(s.id);
                    opt.textContent = s.nombre + ' (' + s.cantidad + ' mesas)';
                    select.appendChild(opt);
                });
                if (configSalonEditandoId !== null) {
                    select.value = String(configSalonEditandoId);
                } else if (valorActual) {
                    select.value = valorActual;
                }
            }

            actualizarBotonesSalonConfig();

            if (!cont) return;
            cont.innerHTML = '';

            if (!salones.length) {
                cont.innerHTML = '<p style="padding:12px;color:#666;font-size:13px;">No hay salones. Pulse Nuevo.</p>';
                return;
            }

            salones.forEach(function(s) {
                const item = document.createElement('div');
                item.className = 'config-salon-item';
                if (configSalonEditandoId !== null && String(configSalonEditandoId) === String(s.id)) {
                    item.classList.add('activo');
                }
                item.innerHTML =
                    '<div class="nombre">🏛️ ' + s.nombre + '</div>' +
                    '<div class="meta">' + s.cantidad + ' mesas · Servicio 10%: ' + (s.servicio ? 'Sí' : 'No') + '</div>';
                item.onclick = function() {
                    if (select) select.value = String(s.id);
                    modificarSalonConfig();
                };
                cont.appendChild(item);
            });
        }

        function actualizarBotonesSalonConfig() {
            const btnMod = document.getElementById('btn-modificar-salon-config');
            const btnDel = document.getElementById('btn-eliminar-salon-config');
            const btnDelForm = document.getElementById('btn-eliminar-config-salon');
            const select = document.getElementById('config-salon-select');
            const tieneSeleccion = select && select.value;
            const enEdicion = configSalonEditandoId !== null;
            if (btnMod) btnMod.disabled = !tieneSeleccion;
            const puedeBorrar = tieneSeleccion || enEdicion;
            if (btnDel) btnDel.disabled = !puedeBorrar;
            if (btnDelForm) btnDelForm.disabled = !puedeBorrar;
        }

        function obtenerSalonSeleccionadoConfig() {
            if (configSalonEditandoId !== null) {
                const porId = obtenerSalonesParaConfig().find(function(s) {
                    return String(s.id) === String(configSalonEditandoId);
                });
                if (porId) return porId;
            }
            const select = document.getElementById('config-salon-select');
            const valor = select ? select.value : '';
            if (!valor) return null;
            return obtenerSalonesParaConfig().find(function(s) {
                return String(s.id) === valor;
            });
        }

        function eliminarSalonConfigOffline(salon) {
            if (datosMesas[salon.nombre]) {
                delete datosMesas[salon.nombre];
            }
            salonesCreados = salonesCreados.filter(function(s) {
                return String(s.id) !== String(salon.id) && s.nombre !== salon.nombre;
            });
            if (!salonesOcultosOffline.includes(salon.nombre)) {
                salonesOcultosOffline.push(salon.nombre);
            }
            guardarSalonesEnLocalStorage();
            actualizarSalonesDinamicos();
            if (salonActivo === salon.nombre) {
                const restantes = obtenerSalonesParaConfig();
                if (restantes.length) {
                    salonActivo = restantes[0].nombre;
                    cargarZonasMesas(salonActivo);
                } else {
                    salonActivo = '';
                }
            }
        }

        async function borrarSalonConfig() {
            const salon = obtenerSalonSeleccionadoConfig();
            if (!salon) {
                alert('Seleccione un salón para eliminar.');
                return;
            }

            const confirmar = confirm(
                '¿Eliminar el salón "' + salon.nombre + '"?\n\n' +
                'Se quitarán sus mesas del sistema. Si hay cuentas abiertas, no se permitirá eliminar.'
            );
            if (!confirmar) return;

            if (window.apiConectada && typeof salon.id === 'number' && typeof SanmyAPI !== 'undefined') {
                try {
                    await SanmyAPI.eliminarSalon(salon.id);
                    window.salonesLista = await SanmyAPI.getSalones();
                    window.actualizarSalonesDinamicos();
                    alert('✅ Salón eliminado: ' + salon.nombre);
                    nuevoSalonConfig();
                    renderConfigSalonesLista();
                } catch (e) {
                    alert('Error: ' + (e.message || 'No se pudo eliminar el salón'));
                }
                return;
            }

            eliminarSalonConfigOffline(salon);
            alert('✅ Salón eliminado: ' + salon.nombre);
            nuevoSalonConfig();
            renderConfigSalonesLista();
        }

        function onCambioSelectSalonConfig() {
            actualizarBotonesSalonConfig();
        }

        function modificarSalonConfig() {
            const select = document.getElementById('config-salon-select');
            const valor = select ? select.value : '';
            if (!valor) {
                alert('Seleccione un salón de la lista para modificar.');
                return;
            }
            const salon = obtenerSalonesParaConfig().find(function(s) {
                return String(s.id) === valor;
            });
            if (!salon) {
                alert('No se encontró el salón seleccionado.');
                return;
            }
            seleccionarSalonConfig(salon);
        }

        function seleccionarSalonConfig(salon) {
            configSalonEditandoId = salon.id;
            document.getElementById('config-nombre-salon').value = salon.nombre;
            document.getElementById('config-cantidad-mesas').value = salon.cantidad || '';
            document.getElementById('config-servicio').checked = salon.servicio || false;
            const select = document.getElementById('config-salon-select');
            if (select) select.value = String(salon.id);
            const titulo = document.getElementById('config-salon-form-titulo');
            const btnGuardar = document.getElementById('btn-guardar-config-salon');
            if (titulo) titulo.textContent = 'Editar salón: ' + salon.nombre;
            if (btnGuardar) btnGuardar.textContent = '💾 Guardar cambios';
            actualizarBotonesSalonConfig();
            renderConfigSalonesLista();
        }

        function nuevoSalonConfig() {
            configSalonEditandoId = null;
            document.getElementById('config-nombre-salon').value = '';
            document.getElementById('config-cantidad-mesas').value = '';
            document.getElementById('config-servicio').checked = false;
            const select = document.getElementById('config-salon-select');
            if (select) select.value = '';
            const titulo = document.getElementById('config-salon-form-titulo');
            const btnGuardar = document.getElementById('btn-guardar-config-salon');
            if (titulo) titulo.textContent = 'Nuevo salón';
            if (btnGuardar) btnGuardar.textContent = '✔️ Crear salón';
            actualizarBotonesSalonConfig();
            renderConfigSalonesLista();
        }

        function aplicarMesasSalonOffline(nombreSalon, cantidad, nombreAnterior) {
            const key = nombreSalon;
            if (nombreAnterior && nombreAnterior !== nombreSalon && datosMesas[nombreAnterior]) {
                datosMesas[key] = datosMesas[nombreAnterior];
                delete datosMesas[nombreAnterior];
            }
            const mesasActuales = datosMesas[key] || [];
            const nuevasMesas = [];
            for (let i = 1; i <= cantidad; i++) {
                if (i <= mesasActuales.length) {
                    nuevasMesas.push(mesasActuales[i - 1]);
                } else {
                    nuevasMesas.push({
                        numero: i,
                        estado: 'disponible',
                        texto: String(i)
                    });
                }
            }
            datosMesas[key] = nuevasMesas;
        }

        function guardarMetaSalonOffline(datos) {
            const idx = salonesCreados.findIndex(function(s) {
                return s.id === datos.id || s.nombre === datos.nombreAnterior;
            });
            const registro = {
                id: datos.id,
                nombre: datos.nombre,
                cantidad: datos.cantidad,
                servicio: datos.servicio
            };
            if (idx >= 0) {
                salonesCreados[idx] = registro;
            } else {
                salonesCreados.push(registro);
            }
            guardarSalonesEnLocalStorage();
        }

        function cerrarMenuConfig() {
            document.getElementById('menu-configuracion').style.display = 'none';
            programarGuardarEstadoUI();
        }

        function copiarTextoRed(texto) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(texto).then(function () {
                    alert('Copiado: ' + texto);
                }).catch(function () {
                    prompt('Copie esta URL:', texto);
                });
            } else {
                prompt('Copie esta URL:', texto);
            }
        }

        async function cargarPanelConfigRed() {
            const estado = document.getElementById('config-red-estado');
            const urlActual = document.getElementById('config-red-url-actual');
            const listaUrls = document.getElementById('config-red-urls-servidor');
            const inputIp = document.getElementById('config-red-ip-servidor');
            const hostnameEl = document.getElementById('config-red-hostname');

            if (urlActual && window.SanmyAPI) {
                urlActual.textContent = SanmyAPI.getBaseUrl();
            }

            const stored = window.SanmyAPI ? SanmyAPI.getStoredServerIp() : '';
            if (inputIp && stored && !inputIp.value) {
                inputIp.value = stored;
            }

            let ok = false;
            if (window.SanmyAPI) {
                ok = await SanmyAPI.checkHealth();
            }

            if (estado) {
                estado.textContent = ok ? '● Conectado al servidor' : '○ Sin conexión al servidor';
                estado.style.color = ok ? '#16a34a' : '#dc2626';
            }

            if (listaUrls) {
                listaUrls.innerHTML = '';
                if (ok && window.SanmyAPI) {
                    try {
                        const info = await SanmyAPI.getRedInfo();
                        if (hostnameEl) {
                            hostnameEl.textContent = info.hostname || '—';
                        }
                        if (inputIp && info.ip_preferida && !inputIp.value) {
                            inputIp.value = info.ip_preferida;
                        } else if (inputIp && info.ip_activa && !inputIp.value) {
                            inputIp.value = info.ip_activa;
                        }
                        actualizarVistaQrConfigRed(info.ip_activa || (info.ips && info.ips[0]) || '');
                        if (info.urls && info.urls.length) {
                            info.urls.forEach(function (url) {
                                const row = document.createElement('div');
                                row.className = 'config-red-url-row';
                                const code = document.createElement('code');
                                code.textContent = url;
                                const btn = document.createElement('button');
                                btn.type = 'button';
                                btn.className = 'btn-mini-copiar';
                                btn.textContent = 'Copiar';
                                btn.onclick = function () { copiarTextoRed(url); };
                                row.appendChild(code);
                                row.appendChild(btn);
                                listaUrls.appendChild(row);
                            });
                        } else {
                            listaUrls.innerHTML =
                                '<p style="color:#64748b;font-size:13px;">No se detectaron IPs de red. Use MOSTRAR-IP-SERVIDOR.bat en el servidor.</p>';
                        }
                    } catch (e) {
                        listaUrls.innerHTML =
                            '<p style="color:#64748b;font-size:13px;">No se pudo leer la información de red del servidor.</p>';
                    }
                } else {
                    if (hostnameEl) hostnameEl.textContent = '—';
                    listaUrls.innerHTML =
                        '<p style="color:#64748b;font-size:13px;">Inicie el servidor con <strong>ABRIR-SISTEMA.bat</strong> o <strong>CONFIGURAR-SERVIDOR-RED.bat</strong> en la PC principal.</p>';
                }
            }
        }

        async function abrirModuloRed() {
            const modulo = document.getElementById('modulo-config-red');
            if (!modulo) return;
            modulo.style.display = 'flex';
            await cargarPanelConfigRed();
            programarGuardarEstadoUI();
        }

        function cerrarModuloRed() {
            const modulo = document.getElementById('modulo-config-red');
            if (modulo) modulo.style.display = 'none';
            abrirConfiguracion();
        }

        function actualizarVistaQrConfigRed(ip) {
            const img = document.getElementById('config-red-qr-img');
            const urlEl = document.getElementById('config-red-qr-url');
            if (!img || !window.SanmyAPI) return;
            const url = ip ? SanmyAPI.buildServerUrl(ip) + '/' : '';
            if (urlEl) urlEl.textContent = url || 'Configure la IP arriba';
            if (url) {
                img.src = SanmyAPI.getQrTerminalUrl(ip) + '&t=' + Date.now();
                img.style.display = 'inline-block';
            } else {
                img.style.display = 'none';
            }
        }

        function abrirPaginaQrTerminal() {
            window.open('/qr-terminal.html', '_blank');
        }

        async function probarConexionRed() {
            const input = document.getElementById('config-red-ip-servidor');
            const ip = input ? input.value.trim() : '';
            if (!ip) {
                alert('Escriba la IP del servidor.');
                return;
            }
            const url = SanmyAPI.buildServerUrl(ip) + '/api/health';
            try {
                const res = await fetch(url);
                const data = await res.json().catch(function () { return {}; });
                if (res.ok && data.ok) {
                    alert('Conexión correcta con el servidor Sanmy.');
                } else {
                    alert('El servidor respondió pero no parece ser Sanmy TPV.');
                }
            } catch (e) {
                alert('No se pudo conectar. Revise: IP correcta, misma red Wi-Fi/LAN y firewall (PERMITIR-RED-FIREWALL.bat en el servidor).');
            }
        }

        async function guardarConfigRedTerminal() {
            const input = document.getElementById('config-red-ip-servidor');
            const ip = input ? input.value.trim() : '';
            if (!ip) {
                alert('Escriba la IP del servidor.');
                return;
            }
            SanmyAPI.setStoredServerIp(ip);
            try {
                if (window.SanmyAPI && SanmyAPI.setTerminalIp) {
                    await SanmyAPI.setTerminalIp(ip);
                }
            } catch (e) {
                console.warn('No se guardó IP en servidor para QR:', e);
            }
            if (typeof window.initSanmyAPI === 'function') {
                await window.initSanmyAPI();
            }
            const urlWeb = SanmyAPI.buildServerUrl(ip);
            actualizarVistaQrConfigRed(ip);
            alert('Configuración guardada.\n\nTablets/Android: escaneen el QR o abran:\n' + urlWeb + '\n\nTambién: MOSTRAR-QR-TERMINAL.bat');
            await cargarPanelConfigRed();
            programarGuardarEstadoUI();
        }

        function limpiarConfigRedTerminal() {
            SanmyAPI.setStoredServerIp('');
            const input = document.getElementById('config-red-ip-servidor');
            if (input) input.value = '';
            if (typeof window.initSanmyAPI === 'function') {
                window.initSanmyAPI();
            }
            cargarPanelConfigRed();
        }

        var configServidorTimer = null;

        function esPcServidorLocal() {
            const h = window.location.hostname;
            return h === 'localhost' || h === '127.0.0.1' || h === '';
        }

        function detenerTimerConfigServidor() {
            if (configServidorTimer) {
                clearInterval(configServidorTimer);
                configServidorTimer = null;
            }
        }

        async function cargarPanelConfigServidor() {
            const consola = document.getElementById('config-servidor-consola');
            const badge = document.getElementById('config-servidor-badge');
            const btnVentana = document.getElementById('btn-abrir-ventana-servidor');
            const btnIniciar = document.getElementById('btn-iniciar-servidor-config');
            const avisoTerminal = document.getElementById('config-servidor-aviso-terminal');

            if (avisoTerminal) {
                avisoTerminal.style.display = esPcServidorLocal() ? 'none' : 'block';
            }
            if (btnVentana) {
                btnVentana.style.display = esPcServidorLocal() ? 'inline-block' : 'none';
            }
            if (btnIniciar) {
                btnIniciar.style.display = esPcServidorLocal() ? 'inline-block' : 'none';
            }

            let html = '<div class="titulo-consola">SANMY TPV — SERVIDOR</div>';
            let activo = false;

            if (window.SanmyAPI) {
                activo = await SanmyAPI.checkHealth();
            }

            if (badge) {
                badge.textContent = activo ? '● SERVIDOR ACTIVO' : '○ SERVIDOR APAGADO';
                badge.className = 'config-servidor-badge ' + (activo ? 'activo' : 'apagado');
            }

            if (activo && window.SanmyAPI) {
                try {
                    const info = await SanmyAPI.getServidorEstado();
                    html += '<div>  PC:      ' + (info.hostname || '—') + '</div>';
                    html += '<div>  Local:   ' + (info.local_url || '—') + '</div>';
                    if (info.urls_red && info.urls_red.length) {
                        info.urls_red.forEach(function (url) {
                            html += '<div>  Red:     ' + url + '</div>';
                        });
                    }
                    html += '<div>  BD:      ' + (info.bd || '—') + '</div>';
                    html += '<div>  Versión: ' + (info.version || '1.0.0') + '</div>';
                    html += '<div style="margin-top:10px;color:#86efac;">  NO CIERRE LA VENTANA VERDE DEL SERVIDOR</div>';
                } catch (e) {
                    html += '<div class="linea-off">  Error leyendo estado.</div>';
                }
            } else {
                html += '<div class="linea-off">  El servidor no responde.</div>';
                html += '<div>  Ejecute ABRIR-SISTEMA.bat o INICIAR-SERVIDOR.bat</div>';
                html += '<div>  en la PC principal (caja).</div>';
            }

            if (consola) consola.innerHTML = html;
        }

        async function abrirModuloServidor() {
            const modulo = document.getElementById('modulo-config-servidor');
            if (!modulo) return;
            modulo.style.display = 'flex';
            await cargarPanelConfigServidor();
            detenerTimerConfigServidor();
            configServidorTimer = setInterval(cargarPanelConfigServidor, 15000);
            programarGuardarEstadoUI();
        }

        function cerrarModuloServidor() {
            detenerTimerConfigServidor();
            const modulo = document.getElementById('modulo-config-servidor');
            if (modulo) modulo.style.display = 'none';
            abrirConfiguracion();
        }

        async function abrirVentanaServidorDesdeConfig() {
            if (!esPcServidorLocal()) {
                alert('Abrir la ventana del servidor solo funciona en la PC principal (servidor).');
                return;
            }
            try {
                const res = await SanmyAPI.abrirVentanaServidor();
                alert(res.mensaje || 'Ventana del servidor abierta. Busque la consola verde "Sanmy TPV Servidor".');
            } catch (e) {
                alert('No se pudo abrir la ventana. Ejecute INICIAR-SERVIDOR.bat manualmente.');
            }
        }

        async function iniciarServidorDesdeConfig() {
            if (!esPcServidorLocal()) {
                alert('Iniciar el servidor solo desde la PC principal.');
                return;
            }
            try {
                await SanmyAPI.iniciarServidorVentana();
                alert('Se abrió la ventana del servidor. Espere unos segundos y pulse Actualizar.');
                setTimeout(cargarPanelConfigServidor, 5000);
            } catch (e) {
                alert('Use INICIAR-SERVIDOR.bat en la carpeta del programa.');
            }
        }

        function accederModuloMantenimiento(modulo) {
            cerrarMenuMantenimiento();
            if (modulo === 'productos') {
                abrirPantallaProductosMantenimiento('mantenimiento');
            } else if (modulo === 'impresoras') {
                abrirModuloImpresoras('mantenimiento');
            } else if (modulo === 'reportes') {
                abrirModuloReportes('mantenimiento');
            }
        }

        var reportesOrigen = '';
        var reporteTipoActivo = 'cierre-caja';

        function fechaLocalISO(d) {
            const dt = d || new Date();
            const y = dt.getFullYear();
            const m = String(dt.getMonth() + 1).padStart(2, '0');
            const day = String(dt.getDate()).padStart(2, '0');
            return y + '-' + m + '-' + day;
        }

        function formatearColonesReporte(n) {
            const num = parseFloat(n) || 0;
            return '₡' + num.toLocaleString('es-CR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        function etiquetaMetodoPago(m) {
            const map = {
                efectivo: 'Efectivo',
                tarjeta: 'Tarjeta',
                sinpe: 'SINPE',
                mixto: 'Mixto',
                cortesia: 'Cortesía'
            };
            return map[String(m || '').toLowerCase()] || m || '—';
        }

        function formatearFechaReporte(iso) {
            if (!iso) return '—';
            try {
                const d = new Date(iso);
                if (isNaN(d.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
                return d.toLocaleString('es-CR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                });
            } catch (e) {
                return iso;
            }
        }

        function obtenerFechasReporte() {
            const inputDesde = document.getElementById('reportes-fecha-desde');
            const inputHasta = document.getElementById('reportes-fecha-hasta');
            const hoy = fechaLocalISO();
            const desde = inputDesde && inputDesde.value ? inputDesde.value : hoy;
            const hasta = inputHasta && inputHasta.value ? inputHasta.value : desde;
            return { desde: desde, hasta: hasta };
        }

        function cambiarTabReporte(tipo) {
            reporteTipoActivo = tipo || 'cierre-caja';
            document.querySelectorAll('.reportes-tab').forEach(function (btn) {
                btn.classList.toggle('activo', btn.dataset.reporte === reporteTipoActivo);
            });
            document.querySelectorAll('.reportes-panel').forEach(function (panel) {
                panel.classList.toggle('activo', panel.id === 'reporte-panel-' + reporteTipoActivo);
            });
            const filtros = document.getElementById('reportes-filtros-bar');
            if (filtros) {
                filtros.classList.toggle('oculto-fechas', reporteTipoActivo === 'existencia');
            }
            cargarReporteActivo();
        }

        async function abrirModuloReportes(origen) {
            reportesOrigen = origen || 'mantenimiento';
            reporteTipoActivo = 'cierre-caja';
            const modulo = document.getElementById('modulo-reportes');
            if (!modulo) return;
            modulo.classList.add('activo');
            document.body.classList.add('en-pantalla-reportes-mantenimiento');

            const hoy = fechaLocalISO();
            const inputDesde = document.getElementById('reportes-fecha-desde');
            const inputHasta = document.getElementById('reportes-fecha-hasta');
            if (inputDesde) inputDesde.value = hoy;
            if (inputHasta) inputHasta.value = hoy;

            document.querySelectorAll('.reportes-tab').forEach(function (btn) {
                btn.classList.toggle('activo', btn.dataset.reporte === 'cierre-caja');
            });
            document.querySelectorAll('.reportes-panel').forEach(function (panel) {
                panel.classList.toggle('activo', panel.id === 'reporte-panel-cierre-caja');
            });
            const filtros = document.getElementById('reportes-filtros-bar');
            if (filtros) filtros.classList.remove('oculto-fechas');

            await cargarReporteActivo();
            programarGuardarEstadoUI();
        }

        function cerrarModuloReportes() {
            const modulo = document.getElementById('modulo-reportes');
            if (modulo) modulo.classList.remove('activo');
            document.body.classList.remove('en-pantalla-reportes-mantenimiento');
            const origen = reportesOrigen;
            reportesOrigen = '';
            if (origen === 'mantenimiento' || origen === 'herramientas') {
                abrirMantenimiento();
            } else if (origen === 'configuracion') {
                abrirConfiguracion();
            }
            programarGuardarEstadoUI();
        }

        function renderTablaReportes(id, filas, cols, rowClassFn) {
            const cont = document.getElementById(id);
            if (!cont) return;
            if (!filas || !filas.length) {
                cont.innerHTML = '<p class="reportes-estado">Sin datos en este periodo.</p>';
                return;
            }
            let html = '<table class="reportes-tabla"><thead><tr>';
            cols.forEach(function (c) {
                html += '<th' + (c.num ? ' style="text-align:right"' : '') + '>' + c.titulo + '</th>';
            });
            html += '</tr></thead><tbody>';
            filas.forEach(function (fila) {
                const cls = rowClassFn ? rowClassFn(fila) : '';
                html += '<tr' + (cls ? ' class="' + cls + '"' : '') + '>';
                cols.forEach(function (c) {
                    const val = c.render ? c.render(fila) : fila[c.campo];
                    html += '<td' + (c.num ? ' class="num"' : '') + '>' + val + '</td>';
                });
                html += '</tr>';
            });
            html += '</tbody></table>';
            cont.innerHTML = html;
        }

        function pintarTarjetasReporte(tarjetas) {
            tarjetas.forEach(function (t) {
                const el = document.getElementById(t.id);
                if (el) el.textContent = t.valor;
            });
        }

        async function cargarReporteActivo() {
            return cargarReportePorTipo(reporteTipoActivo);
        }

        async function cargarReporteResumen() {
            return cargarReporteActivo();
        }

        async function cargarReportePorTipo(tipo) {
            const estado = document.getElementById('reportes-estado-carga');
            const fechas = obtenerFechasReporte();

            if (estado) estado.textContent = 'Cargando…';

            if (!window.SanmyAPI) {
                if (estado) estado.textContent = 'API no disponible.';
                return;
            }

            try {
                const ok = await SanmyAPI.checkHealth();
                if (!ok) {
                    if (estado) estado.textContent = 'Servidor no disponible. Ejecute ABRIR-SISTEMA.bat.';
                    return;
                }

                const data = await SanmyAPI.getReporte(tipo, fechas);
                const r = data.resumen || {};

                if (tipo === 'cierre-caja') {
                    const d = data.desglose_caja || {};
                    const ef = d.efectivo || { total: r.total_efectivo, cantidad: r.cant_efectivo };
                    const tj = d.tarjeta || { total: r.total_tarjeta, cantidad: r.cant_tarjeta };
                    const sp = d.sinpe || { total: r.total_sinpe, cantidad: r.cant_sinpe };

                    pintarTarjetasReporte([
                        { id: 'reporte-cc-total', valor: formatearColonesReporte(r.total_ventas) },
                        { id: 'reporte-cc-pagos', valor: String(r.num_pagos || 0) },
                        { id: 'reporte-cc-efectivo', valor: formatearColonesReporte(ef.total) },
                        { id: 'reporte-cc-tarjeta', valor: formatearColonesReporte(tj.total) },
                        { id: 'reporte-cc-sinpe', valor: formatearColonesReporte(sp.total) },
                        { id: 'reporte-cc-cant-efectivo', valor: String(ef.cantidad || 0) + ' cobro(s)' },
                        { id: 'reporte-cc-cant-tarjeta', valor: String(tj.cantidad || 0) + ' cobro(s)' },
                        { id: 'reporte-cc-cant-sinpe', valor: String(sp.cantidad || 0) + ' cobro(s)' }
                    ]);

                    const metodosSiempre = [
                        { metodo_pago: 'efectivo', cantidad: ef.cantidad || 0, total: ef.total || 0 },
                        { metodo_pago: 'tarjeta', cantidad: tj.cantidad || 0, total: tj.total || 0 },
                        { metodo_pago: 'sinpe', cantidad: sp.cantidad || 0, total: sp.total || 0 }
                    ];
                    renderTablaReportes('reportes-cc-metodos', metodosSiempre, [
                        { titulo: 'Forma de pago', render: function (f) { return etiquetaMetodoPago(f.metodo_pago); } },
                        { titulo: 'Transacciones', campo: 'cantidad', num: true },
                        { titulo: 'Total', render: function (f) { return formatearColonesReporte(f.total); }, num: true }
                    ]);
                    renderTablaReportes('reportes-cc-usuarios', data.por_usuario, [
                        { titulo: 'Cajero', campo: 'nombre_completo' },
                        { titulo: 'Cobros', campo: 'cantidad', num: true },
                        { titulo: 'Total', render: function (f) { return formatearColonesReporte(f.total); }, num: true }
                    ]);
                    renderTablaReportes('reportes-cc-detalle', data.detalle_pagos, [
                        { titulo: 'Fecha', render: function (f) { return formatearFechaReporte(f.fecha_pago); } },
                        { titulo: 'Salón / Mesa', render: function (f) { return (f.salon || '') + ' · M' + (f.mesa || ''); } },
                        { titulo: 'Usuario', campo: 'usuario' },
                        { titulo: 'Método', render: function (f) { return etiquetaMetodoPago(f.metodo_pago); } },
                        { titulo: 'Monto', render: function (f) { return formatearColonesReporte(f.monto); }, num: true }
                    ]);
                } else if (tipo === 'ventas-salones') {
                    pintarTarjetasReporte([
                        { id: 'reporte-vs-total', valor: formatearColonesReporte(r.total_ventas) },
                        { id: 'reporte-vs-salones', valor: String(r.salones_con_venta || 0) }
                    ]);
                    renderTablaReportes('reportes-vs-tabla', data.filas, [
                        { titulo: 'Salón', campo: 'salon' },
                        { titulo: 'Transacciones', campo: 'transacciones', num: true },
                        { titulo: 'Mesas', campo: 'mesas_atendidas', num: true },
                        { titulo: 'Total ventas', render: function (f) { return formatearColonesReporte(f.total); }, num: true }
                    ]);
                } else if (tipo === 'ventas-cocina') {
                    pintarTarjetasReporte([
                        { id: 'reporte-vc-envios', valor: String(r.envios_cocina || 0) },
                        { id: 'reporte-vc-productos', valor: String(r.productos_enviados || 0) }
                    ]);
                    renderTablaReportes('reportes-vc-productos', data.por_producto, [
                        { titulo: 'Producto', campo: 'nombre' },
                        { titulo: 'Cant. enviada', campo: 'cantidad', num: true },
                        { titulo: 'En comandas', campo: 'envios', num: true }
                    ]);
                    renderTablaReportes('reportes-vc-envios', data.detalle_envios, [
                        { titulo: 'Fecha', render: function (f) { return formatearFechaReporte(f.fecha_envio); } },
                        { titulo: 'Salón', campo: 'salon' },
                        { titulo: 'Mesa', campo: 'mesa', num: true },
                        { titulo: 'Items', campo: 'items_count', num: true },
                        { titulo: 'Estado', campo: 'estado' },
                        { titulo: 'Obs.', campo: 'observaciones' }
                    ]);
                } else if (tipo === 'ventas-productos') {
                    pintarTarjetasReporte([
                        { id: 'reporte-vp-total', valor: formatearColonesReporte(r.total_ventas) },
                        { id: 'reporte-vp-unidades', valor: String(r.unidades_vendidas || 0) },
                        { id: 'reporte-vp-productos', valor: String(r.productos_distintos || 0) }
                    ]);
                    renderTablaReportes('reportes-vp-tabla', data.filas, [
                        { titulo: 'Código', campo: 'codigo' },
                        { titulo: 'Producto', campo: 'nombre' },
                        { titulo: 'Familia', render: function (f) { return f.familia || '—'; } },
                        { titulo: 'Cant.', campo: 'cantidad', num: true },
                        { titulo: 'Total', render: function (f) { return formatearColonesReporte(f.total); }, num: true }
                    ]);
                } else if (tipo === 'existencia') {
                    pintarTarjetasReporte([
                        { id: 'reporte-ex-activos', valor: String(r.productos_activos || 0) },
                        { id: 'reporte-ex-bajo', valor: String(r.bajo_minimo || 0) },
                        { id: 'reporte-ex-sin', valor: String(r.sin_stock || 0) }
                    ]);
                    renderTablaReportes('reportes-ex-tabla', data.filas, [
                        { titulo: 'Código', campo: 'codigo' },
                        { titulo: 'Producto', campo: 'nombre' },
                        { titulo: 'Familia', render: function (f) { return f.familia_nombre || '—'; } },
                        { titulo: 'Existencia', campo: 'stock_actual', num: true },
                        { titulo: 'Reservado', campo: 'stock_reservado', num: true },
                        { titulo: 'Disponible', campo: 'stock_disponible', num: true },
                        { titulo: 'Mínimo', campo: 'stock_minimo', num: true }
                    ], function (f) {
                        if (f.sin_stock) return 'reporte-fila-alerta';
                        if (f.bajo_minimo) return 'reporte-fila-advertencia';
                        return '';
                    });
                }

                if (estado && data.periodo) {
                    estado.textContent = 'Periodo: ' + data.periodo.desde +
                        (data.periodo.hasta !== data.periodo.desde ? ' — ' + data.periodo.hasta : '');
                } else if (estado && tipo === 'existencia') {
                    estado.textContent = 'Inventario al ' + formatearFechaReporte(new Date().toISOString());
                }
            } catch (e) {
                if (estado) estado.textContent = 'Error: ' + (e.message || 'no se pudo cargar');
            }
        }

        function formatearHoraGasto(iso) {
            if (!iso) return '—';
            try {
                const d = new Date(iso);
                if (isNaN(d.getTime())) return String(iso).slice(11, 16);
                return d.toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' });
            } catch (e) {
                return '—';
            }
        }

        function limpiarFormularioGasto() {
            const concepto = document.getElementById('gasto-input-concepto');
            const monto = document.getElementById('gasto-input-monto');
            const categoria = document.getElementById('gasto-select-categoria');
            const metodo = document.getElementById('gasto-select-metodo');
            const obs = document.getElementById('gasto-input-obs');
            if (concepto) concepto.value = '';
            if (monto) monto.value = '';
            if (categoria) categoria.value = 'general';
            if (metodo) metodo.value = 'efectivo';
            if (obs) obs.value = '';
        }

        function renderListaGastos(filas, total) {
            const tbody = document.getElementById('gastos-lista-body');
            const totalEl = document.getElementById('gastos-total-dia');
            if (totalEl) totalEl.textContent = formatearColonesReporte(total || 0);
            if (!tbody) return;

            if (!filas || !filas.length) {
                tbody.innerHTML = '<tr><td colspan="4" class="gastos-lista-vacia">Sin gastos registrados hoy</td></tr>';
                return;
            }

            tbody.innerHTML = filas.map(function (g) {
                const concepto = String(g.concepto || '').replace(/</g, '&lt;');
                return '<tr>' +
                    '<td>' + formatearHoraGasto(g.fecha) + '</td>' +
                    '<td>' + concepto + '</td>' +
                    '<td>' + etiquetaMetodoPago(g.metodo_pago) + '</td>' +
                    '<td class="num">' + formatearColonesReporte(g.monto) + '</td>' +
                    '</tr>';
            }).join('');
        }

        async function cargarListaGastos() {
            if (!window.SanmyAPI) return;
            const hoy = fechaLocalISO();
            const label = document.getElementById('gastos-fecha-label');
            if (label) {
                label.textContent = 'Fecha: ' + hoy.split('-').reverse().join('/');
            }

            try {
                const ok = await SanmyAPI.checkHealth();
                if (!ok) {
                    renderListaGastos([], 0);
                    return;
                }
                const data = await SanmyAPI.getGastos({ desde: hoy, hasta: hoy });
                renderListaGastos(data.filas || [], data.total_gastos || 0);
            } catch (e) {
                renderListaGastos([], 0);
            }
        }

        async function abrirModalGastos() {
            const modal = document.getElementById('gastos-modal');
            if (!modal) return;
            limpiarFormularioGasto();
            modal.classList.add('activa');
            await cargarListaGastos();
            const concepto = document.getElementById('gasto-input-concepto');
            if (concepto) concepto.focus();
        }

        function cerrarModalGastos() {
            const modal = document.getElementById('gastos-modal');
            if (modal) modal.classList.remove('activa');
        }

        async function registrarGasto() {
            const conceptoEl = document.getElementById('gasto-input-concepto');
            const montoEl = document.getElementById('gasto-input-monto');
            const categoriaEl = document.getElementById('gasto-select-categoria');
            const metodoEl = document.getElementById('gasto-select-metodo');
            const obsEl = document.getElementById('gasto-input-obs');
            const btn = document.getElementById('btn-registrar-gasto');

            const concepto = conceptoEl ? conceptoEl.value.trim() : '';
            const monto = parseMontoPago(montoEl ? montoEl.value : '');
            const categoria = categoriaEl ? categoriaEl.value : 'general';
            const metodo_pago = metodoEl ? metodoEl.value : 'efectivo';
            const observaciones = obsEl ? obsEl.value.trim() : '';

            if (!concepto) {
                alert('Indique el concepto del gasto.');
                if (conceptoEl) conceptoEl.focus();
                return;
            }
            if (!monto || monto <= 0) {
                alert('Indique un monto válido mayor a cero.');
                if (montoEl) montoEl.focus();
                return;
            }
            if (!window.SanmyAPI) {
                alert('API no disponible.');
                return;
            }

            if (btn) btn.disabled = true;
            try {
                const ok = await SanmyAPI.checkHealth();
                if (!ok) {
                    alert('Servidor no disponible. Ejecute ABRIR-SISTEMA.bat.');
                    return;
                }
                await SanmyAPI.crearGasto({
                    concepto: concepto,
                    monto: monto,
                    categoria: categoria,
                    metodo_pago: metodo_pago,
                    observaciones: observaciones,
                    usuario_id: window.usuarioIdActivo || null
                });
                limpiarFormularioGasto();
                await cargarListaGastos();
                if (conceptoEl) conceptoEl.focus();
            } catch (e) {
                alert('No se pudo registrar el gasto: ' + (e.message || 'error'));
            } finally {
                if (btn) btn.disabled = false;
            }
        }

        function accederModulo(modulo) {
            cerrarMenuConfig();
            
            if(modulo === 'salones') {
                abrirConfigSalones();
            } else if(modulo === 'productos') {
                abrirPantallaProductosMantenimiento('configuracion');
            } else if(modulo === 'familias') {
                abrirModalTipoFamilia('config');
            } else if(modulo === 'impresoras') {
                abrirModuloImpresoras('configuracion');
            } else if(modulo === 'red') {
                abrirModuloRed();
            } else if(modulo === 'servidor') {
                abrirModuloServidor();
            } else if(modulo === 'empleados') {
                abrirModuloEnDesarrollo('empleados', '👤 Empleados', 'Gestión de usuarios, permisos y turnos del personal.');
            } else if(modulo === 'formas_pago') {
                abrirModuloEnDesarrollo('formas_pago', '💳 Formas de Pago', 'Configure efectivo, tarjeta, SINPE y otros métodos de cobro.');
            } else if(modulo === 'stock') {
                abrirModuloEnDesarrollo('stock', '📊 Stock', 'Control de existencias, alertas de mínimo y movimientos.');
            } else if(modulo === 'inventario') {
                abrirModuloEnDesarrollo('inventario', '📋 Inventario', 'Conteos, ajustes y reportes de inventario.');
            } else if(modulo === 'diseño_ticket') {
                abrirModuloEnDesarrollo('diseño_ticket', '🎫 Diseño de Ticket', 'Personalice el formato de tickets y facturas impresas.');
            } else if(modulo === 'factura_electronica') {
                abrirModuloFacturaElectronica();
            } else {
                abrirModuloEnDesarrollo(modulo, '🔧 Módulo', 'Esta funcionalidad está en desarrollo.');
            }
        }

        function abrirModuloEnDesarrollo(id, titulo, descripcion) {
            const modulo = document.getElementById('modulo-en-desarrollo');
            if (!modulo) return;
            const tit = document.getElementById('modulo-desarrollo-titulo');
            const desc = document.getElementById('modulo-desarrollo-desc');
            if (tit) tit.textContent = titulo;
            if (desc) desc.textContent = descripcion || 'Esta funcionalidad está en desarrollo y estará disponible próximamente.';
            modulo.classList.add('activo');
            programarGuardarEstadoUI();
        }

        function cerrarModuloEnDesarrollo() {
            const modulo = document.getElementById('modulo-en-desarrollo');
            if (modulo) modulo.classList.remove('activo');
            abrirConfiguracion();
            programarGuardarEstadoUI();
        }

        function salirDesdePantallaProductos() {
            if (pantallaProductosOrigen === 'familias') {
                cerrarPantallaFamiliaGenerica();
                return;
            }
            cerrarPantallaProductos();
        }

        function guardarConfigSalon() {
            const nombre = document.getElementById('config-nombre-salon').value.trim();
            const cantidad = parseInt(document.getElementById('config-cantidad-mesas').value, 10);
            const servicio = document.getElementById('config-servicio').checked;

            if (!nombre || !cantidad || cantidad < 1) {
                alert('Complete nombre y cantidad de mesas (mínimo 1).');
                return;
            }

            const editando = configSalonEditandoId !== null;
            const salonAnterior = editando
                ? obtenerSalonesParaConfig().find(function(s) { return String(s.id) === String(configSalonEditandoId); })
                : null;
            const nombreAnterior = salonAnterior ? salonAnterior.nombre : null;

            if (!editando) {
                const existe = obtenerSalonesParaConfig().some(function(s) {
                    return s.nombre.toLowerCase() === nombre.toLowerCase();
                });
                if (existe) {
                    alert('Ya existe un salón con ese nombre.');
                    return;
                }
            }

            if (editando) {
                const duplicado = obtenerSalonesParaConfig().some(function(s) {
                    return String(s.id) !== String(configSalonEditandoId) && s.nombre.toLowerCase() === nombre.toLowerCase();
                });
                if (duplicado) {
                    alert('Ya existe otro salón con ese nombre.');
                    return;
                }

                const nuevoId = configSalonEditandoId;
                aplicarMesasSalonOffline(nombre, cantidad, nombreAnterior);
                guardarMetaSalonOffline({
                    id: nuevoId,
                    nombre: nombre,
                    cantidad: cantidad,
                    servicio: servicio,
                    nombreAnterior: nombreAnterior
                });
                actualizarSalonesDinamicos();
                if (salonActivo === nombreAnterior) {
                    salonActivo = nombre;
                    document.getElementById('lbl-nombre-salon-texto').innerText = '🏛️ Salón: ' + nombre;
                }
                alert('✅ Salón actualizado:\n\n' + nombre + '\nMesas: ' + cantidad);
            } else {
                const nuevoSalon = {
                    id: Date.now(),
                    nombre: nombre,
                    cantidad: cantidad,
                    servicio: servicio
                };
                salonesCreados.push(nuevoSalon);
                aplicarMesasSalonOffline(nombre, cantidad, null);
                guardarSalonesEnLocalStorage();
                actualizarSalonesDinamicos();
                alert('✅ Salón creado:\n\n' + nombre + '\nMesas: ' + cantidad);
            }

            cerrarConfigSalon();
        }
        
        function guardarSalonesEnLocalStorage() {
            localStorage.setItem('salonesCreados', JSON.stringify(salonesCreados));
            localStorage.setItem('datosMesas', JSON.stringify(datosMesas));
            localStorage.setItem('salonesOcultosOffline', JSON.stringify(salonesOcultosOffline));
        }
        
        function guardarProductosEnLocalStorage() {
            localStorage.setItem('productosCreados', JSON.stringify(productosCreados));
        }
        
        function cargarSalonesDesdeLocalStorage() {
            const salonesGuardados = localStorage.getItem('salonesCreados');
            const mesasGuardadas = localStorage.getItem('datosMesas');
            const ocultosGuardados = localStorage.getItem('salonesOcultosOffline');

            if (salonesGuardados) {
                salonesCreados = JSON.parse(salonesGuardados);
            }

            if (mesasGuardadas) {
                const mesasParseadas = JSON.parse(mesasGuardadas);
                Object.keys(mesasParseadas).forEach(function(key) {
                    datosMesas[key] = mesasParseadas[key];
                });
            }

            if (ocultosGuardados) {
                try {
                    salonesOcultosOffline = JSON.parse(ocultosGuardados);
                } catch (e) {
                    salonesOcultosOffline = [];
                }
            }
        }
        
        function cargarProductosDesdeLocalStorage() {
            const productosGuardados = localStorage.getItem('productosCreados');
            if (productosGuardados) {
                productosCreados = JSON.parse(productosGuardados);
            }
        }
        
        // ================= SISTEMA DE LICENCIAS SEGURAS =================
        async function inicializarIdEquipo() {
            if (typeof SanmyLicencia === 'undefined') return;
            idEquipoActual = await SanmyLicencia.detectarIdEquipo();
            actualizarVistaIdEquipo();
        }

        function actualizarVistaIdEquipo() {
            const el = document.getElementById('txt-id-equipo');
            if (!el) return;
            if (idEquipoActual) {
                const formateado = SanmyLicencia.formatearCodigoPCID(idEquipoActual) || idEquipoActual;
                el.textContent = formateado;
            } else {
                el.textContent = 'No detectado — abra PCID y pegue el CODE';
            }
        }

        function aplicarCodigoPCID() {
            const texto = document.getElementById('input-pegar-pcid').value;
            const code = SanmyLicencia.extraerCodigoPCID(texto) || SanmyLicencia.extraerIdDesdeTextoGetID(texto);
            if (!code) {
                alert('No se encontró el CODE de PCID. Pegue la línea bajo ---CODE---');
                return;
            }
            idEquipoActual = SanmyLicencia.guardarIdEquipoLocal(code);
            actualizarVistaIdEquipo();
            alert('CODE de PCID registrado correctamente.');
        }

        function abrirPCID() {
            alert('Ejecute el archivo ABRIR-PCID.bat o PCID.exe en la carpeta del TPV, copie el CODE y péguelo arriba.');
        }

        function copiarIdEquipo() {
            if (!idEquipoActual) {
                alert('No hay CODE detectado. Abra PCID, copie la línea bajo ---CODE--- y péguela arriba.');
                return;
            }
            const texto = SanmyLicencia.formatearCodigoPCID(idEquipoActual) || idEquipoActual;
            navigator.clipboard.writeText(texto).then(() => alert('CODE copiado al portapapeles'));
        }

        function licenciaEsFormatoNuevo(clave) {
            return /^SANMY-\d{8}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(String(clave || '').trim().toUpperCase());
        }

        function limpiarLicenciaObsoleta() {
            if (!licenciaInfo.clave || !licenciaEsFormatoNuevo(licenciaInfo.clave)) {
                if (licenciaInfo.activa) {
                    licenciaInfo.activa = false;
                    licenciaInfo.tipo = 'none';
                    licenciaInfo.clave = null;
                    guardarLicenciaEnLocalStorage();
                }
            }
        }

        function ocultarPantallaLicencia() {
            document.getElementById('pantalla-licencia').classList.remove('activa');
            document.body.classList.remove('en-pantalla-licencia');
            const cont = document.getElementById('contenedor-inicio-sistema');
            if (cont) cont.classList.remove('oculta-inicio');
        }

        function configurarUILicencia() {
            const btnPrueba = document.getElementById('btn-activar-prueba');
            if (btnPrueba && typeof SanmyLicencia !== 'undefined') {
                btnPrueba.style.display = SanmyLicencia.permitirPruebaGratis() ? 'block' : 'none';
            }
        }

        function aplicarLicenciaValidada(resultado) {
            licenciaInfo.activa = true;
            licenciaInfo.tipo = resultado.tipo;
            licenciaInfo.clave = resultado.clave;
            licenciaInfo.codigoCliente = resultado.codigoCliente;
            licenciaInfo.idEquipo = resultado.idEquipo;
            licenciaInfo.fechaInicio = new Date().toISOString();
            licenciaInfo.fechaExpiracion = resultado.fechaExpiracionISO;
            guardarLicenciaEnLocalStorage();
        }

        function revalidarLicenciaGuardada() {
            if (!licenciaInfo.activa || !licenciaInfo.clave) return false;
            if (typeof SanmyLicencia === 'undefined') return false;

            const resultado = SanmyLicencia.validar(licenciaInfo.clave, idEquipoActual || licenciaInfo.idEquipo);
            if (!resultado.valida) {
                licenciaInfo.activa = false;
                guardarLicenciaEnLocalStorage();
                return false;
            }

            licenciaInfo.tipo = resultado.tipo;
            licenciaInfo.codigoCliente = resultado.codigoCliente;
            licenciaInfo.idEquipo = resultado.idEquipo;
            licenciaInfo.fechaExpiracion = resultado.fechaExpiracionISO;
            guardarLicenciaEnLocalStorage();
            return true;
        }

        function puedeSaltarLicenciaAlLogin() {
            if (esEntornoDesarrolloLocal()) return true;
            if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
                return true;
            }
            return window.location.port === '3000' || window.location.port === '';
        }

        function esEntornoDesarrolloLocal() {
            const host = (window.location.hostname || '').toLowerCase();
            const protocol = window.location.protocol;
            if (protocol === 'file:') return true;
            return host === 'localhost' || host === '127.0.0.1' || host === '';
        }

        function prepararPantallaInicio() {
            forzarSalirModoMinimizado();
            document.body.classList.add('en-pantalla-inicio');
            document.body.classList.remove('en-pantalla-licencia');
            const licencia = document.getElementById('pantalla-licencia');
            if (licencia) licencia.classList.remove('activa');
            const cont = document.getElementById('contenedor-inicio-sistema');
            if (cont) cont.classList.remove('oculta-inicio');
            const cambio = document.getElementById('pantalla-cambio-empleado');
            if (cambio) cambio.classList.add('oculta-inicio');
            const splash = document.getElementById('pantalla-bienvenida');
            const usuarios = document.getElementById('pantalla-seleccion-usuarios');
            if (splash) splash.classList.add('oculta-inicio');
            if (usuarios) usuarios.classList.remove('oculta-inicio');
            finalizarArranqueUI();
        }

        function continuarDesdeSplash() {
            if (splashTimerInicio) {
                clearTimeout(splashTimerInicio);
                splashTimerInicio = null;
            }
            mostrarSeleccionUsuarios();
        }

        async function continuarInicioTrasLicencia() {
            try {
                cancelarRestauracionUI = false;
                if (esRecargaPagina() && haySesionTrabajoGuardada()) {
                    const restaurado = await restaurarEstadoUI();
                    if (restaurado && !cancelarRestauracionUI) return;
                } else {
                    limpiarEstadoUI();
                }
                prepararPantallaInicio();
                mostrarSeleccionUsuarios();
            } catch (e) {
                console.warn('continuarInicioTrasLicencia', e);
                limpiarEstadoUI();
                prepararPantallaInicio();
                mostrarSeleccionUsuarios();
            }
        }

        async function verificarLicenciaAlInicio() {
            try {
                configurarUILicencia();
                await inicializarIdEquipo();
                cargarLicenciaDesdeLocalStorage();
                limpiarLicenciaObsoleta();

                if (esEntornoDesarrolloLocal()) {
                    ocultarPantallaLicencia();
                    return true;
                }

                if (!licenciaInfo.activa) {
                    return false;
                }

                if (!revalidarLicenciaGuardada()) {
                    return false;
                }

                if (licenciaEstaExpirada()) {
                    licenciaInfo.activa = false;
                    guardarLicenciaEnLocalStorage();
                    return false;
                }

                ocultarPantallaLicencia();
                return true;
            } catch (e) {
                console.warn('verificarLicenciaAlInicio', e);
                ocultarPantallaLicencia();
                return true;
            }
        }
        
        function mostrarPantallaLicencia() {
            if (estaEnModoTrabajo()) return;
            document.body.classList.add('en-pantalla-licencia', 'en-pantalla-inicio');
            const cont = document.getElementById('contenedor-inicio-sistema');
            if (cont) cont.classList.add('oculta-inicio');
            document.getElementById('pantalla-licencia').classList.add('activa');
            const btnLogin = document.getElementById('btn-ir-login-licencia');
            if (btnLogin) btnLogin.style.display = 'block';
            actualizarBotonesRegresarLicencia();
            inicializarIdEquipo();
            actualizarEstadoLicenciaUI();
            setTimeout(function() {
                const inp = document.getElementById('input-licencia');
                if (inp) inp.focus();
            }, 300);
        }
        
        function actualizarEstadoLicenciaUI() {
            const estadoElemento = document.getElementById('estado-licencia');
            const infoElemento = document.getElementById('licencia-info');
            
            if (licenciaInfo.activa) {
                const cliente = licenciaInfo.codigoCliente ? ` (${licenciaInfo.codigoCliente})` : '';
                if (licenciaInfo.tipo === 'trial') {
                    const diasRestantes = calcularDiasRestantes();
                    estadoElemento.innerText = `🎁 Versión de Prueba${cliente} - ${diasRestantes} días restantes`;
                    infoElemento.className = 'licencia-valida';
                } else if (licenciaInfo.tipo === 'anual') {
                    const diasRestantes = calcularDiasRestantes();
                    estadoElemento.innerText = `✅ Licencia Activa${cliente} - Expira en ${diasRestantes} días`;
                    infoElemento.className = 'licencia-valida';
                } else {
                    estadoElemento.innerText = `✅ Licencia Perpetua Activa${cliente}`;
                    infoElemento.className = 'licencia-valida';
                }
            } else {
                estadoElemento.innerText = '❌ Sin licencia activa';
                infoElemento.className = 'licencia-expirada';
            }
        }
        
        function validarLicencia() {
            const claveIngresada = document.getElementById('input-licencia').value;

            if (!claveIngresada || claveIngresada.trim() === '') {
                alert('Por favor ingresa una clave de licencia');
                return;
            }

            if (typeof SanmyLicencia === 'undefined') {
                alert('Error: no se cargó el módulo de licencias (licencia-sanmy.js)');
                return;
            }

            const resultado = SanmyLicencia.validar(claveIngresada, idEquipoActual);
            if (resultado.valida) {
                aplicarLicenciaValidada(resultado);
                alert('✅ Licencia activada exitosamente');
                ocultarPantallaLicencia();
                mostrarPantallaBienvenida();
            } else {
                alert('❌ ' + (resultado.error || 'Clave de licencia inválida'));
            }
        }

        function activarPrueba() {
            if (typeof SanmyLicencia === 'undefined' || !SanmyLicencia.permitirPruebaGratis()) {
                alert('La versión de prueba no está disponible. Contacte al proveedor para obtener una licencia.');
                return;
            }

            const prueba = SanmyLicencia.generarClavePruebaInterna(idEquipoActual);
            if (!prueba) return;

            const resultado = SanmyLicencia.validar(prueba.clave);
            if (!resultado.valida) return;

            aplicarLicenciaValidada(resultado);
            alert('✅ Versión de prueba activada por 15 días');
            ocultarPantallaLicencia();
            mostrarPantallaBienvenida();
        }
        function calcularDiasRestantes() {
            if (!licenciaInfo.fechaExpiracion) return 0;
            
            const fechaExpiracion = new Date(licenciaInfo.fechaExpiracion);
            const fechaActual = new Date();
            const diferencia = fechaExpiracion - fechaActual;
            const dias = Math.ceil(diferencia / (1000 * 60 * 60 * 24));
            return Math.max(0, dias);
        }
        
        function licenciaEstaExpirada() {
            const diasRestantes = calcularDiasRestantes();
            return diasRestantes <= 0;
        }
        
        function guardarLicenciaEnLocalStorage() {
            localStorage.setItem('licenciaInfo', JSON.stringify(licenciaInfo));
        }
        
        function cargarLicenciaDesdeLocalStorage() {
            const licenciaGuardada = localStorage.getItem('licenciaInfo');
            if (licenciaGuardada) {
                licenciaInfo = JSON.parse(licenciaGuardada);
            }
        }

        function actualizarSalonesDinamicos() {
            const tabsSalones = document.querySelector('.tabs-salones');
            if (!tabsSalones) return;
            tabsSalones.innerHTML = '';

            const clases = ['btn-principal', 'btn-terraza', 'btn-privada'];
            obtenerSalonesParaConfig().forEach(function(salon, index) {
                const btn = document.createElement('button');
                btn.className = 'zone-btn ' + (clases[index] || '');
                if (!clases[index]) {
                    btn.style.backgroundColor = '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
                }
                btn.textContent = salon.nombre;
                btn.onclick = function() { cargarZonasMesas(salon.nombre, typeof salon.id === 'number' ? salon.id : null); };
                tabsSalones.appendChild(btn);
            });
        }

        function cerrarConfigSalon() {
            document.getElementById('modulo-config-salones').style.display = 'none';
            configSalonEditandoId = null;
            document.getElementById('config-nombre-salon').value = '';
            document.getElementById('config-cantidad-mesas').value = '';
            document.getElementById('config-servicio').checked = false;
            const select = document.getElementById('config-salon-select');
            if (select) select.value = '';
            const titulo = document.getElementById('config-salon-form-titulo');
            const btnGuardar = document.getElementById('btn-guardar-config-salon');
            if (titulo) titulo.textContent = 'Nuevo salón';
            if (btnGuardar) btnGuardar.textContent = '✔️ Crear salón';
            actualizarBotonesSalonConfig();
            abrirConfiguracion();
            programarGuardarEstadoUI();
        }

        function actualizarTextoVolverImpresoras() {
            const esConfig = pantallaImpresorasOrigen === 'configuracion';
            const cls = esConfig ? 'btn-regresar-config' : 'btn-salir-pantalla';
            const btnTop = document.getElementById('btn-volver-impresoras');
            if (btnTop) {
                btnTop.textContent = esConfig ? '↩️ Regresar' : '↩️ Salir';
                btnTop.className = cls;
            }
            const btnFoot = document.getElementById('btn-volver-impresoras-foot');
            if (btnFoot) {
                btnFoot.textContent = esConfig ? '↩️ Regresar a Configuración' : '↩️ Salir';
                btnFoot.className = cls;
            }
        }

        const IMPRESORA_ROL_LABELS = {
            recibo: 'Recibo / ticket',
            factura: 'Factura',
            cocina: 'Cocina',
            bar: 'Bar',
            general: 'General (todas)'
        };

        async function cargarDatosImpresoras() {
            if (window.apiConectada && typeof SanmyAPI.getImpresoras === 'function') {
                try {
                    const data = await SanmyAPI.getImpresoras();
                    impresorasLista = data.impresoras || [];
                    configImpresionGeneral = data.config || {};
                    if (window.SanmyPrint) {
                        SanmyPrint.setCache(impresorasLista, configImpresionGeneral);
                    }
                    try {
                        impresorasSistemaLista = await SanmyAPI.getImpresorasSistema();
                    } catch (e) {
                        impresorasSistemaLista = [];
                    }
                    return;
                } catch (e) {
                    console.warn('cargarDatosImpresoras', e);
                }
            }
            try {
                const raw = localStorage.getItem('sanmy_impresoras_local');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    impresorasLista = parsed.impresoras || [];
                    configImpresionGeneral = parsed.config || {};
                    if (window.SanmyPrint) {
                        SanmyPrint.setCache(impresorasLista, configImpresionGeneral);
                    }
                }
            } catch (e) {
                console.warn('cargarDatosImpresoras local', e);
            }
        }

        function poblarSelectImpresorasSistema() {
            const select = document.getElementById('config-imp-nombre-sistema');
            if (!select) return;
            const valorActual = select.value;
            select.innerHTML = '<option value="">— Predeterminada de Windows —</option>';
            impresorasSistemaLista.forEach(function(nombre) {
                const opt = document.createElement('option');
                opt.value = nombre;
                opt.textContent = nombre;
                select.appendChild(opt);
            });
            if (valorActual) select.value = valorActual;
        }

        async function refrescarImpresorasSistema() {
            if (!window.apiConectada || typeof SanmyAPI.getImpresorasSistema !== 'function') {
                alert('Conecte el servidor Sanmy en esta PC para detectar impresoras de Windows.');
                return;
            }
            try {
                impresorasSistemaLista = await SanmyAPI.getImpresorasSistema();
                poblarSelectImpresorasSistema();
                alert(
                    impresorasSistemaLista.length
                        ? 'Se encontraron ' + impresorasSistemaLista.length + ' impresora(s) en Windows.'
                        : 'No se detectaron impresoras en Windows. Verifique que estén instaladas en esta PC.'
                );
            } catch (e) {
                alert('Error al leer impresoras: ' + e.message);
            }
        }

        function onCambioConexionImpresora() {
            const conexion = document.getElementById('config-imp-conexion').value;
            const campoSistema = document.getElementById('campo-conexion-sistema');
            const campoRed = document.getElementById('campo-conexion-red');
            const campoPuerto = document.getElementById('campo-conexion-puerto');
            if (conexion === 'red') {
                if (campoSistema) campoSistema.classList.add('oculto');
                if (campoRed) campoRed.classList.add('visible');
                if (campoPuerto) campoPuerto.classList.add('visible');
            } else {
                if (campoSistema) campoSistema.classList.remove('oculto');
                if (campoRed) campoRed.classList.remove('visible');
                if (campoPuerto) campoPuerto.classList.remove('visible');
            }
        }

        function renderListaImpresoras() {
            const lista = document.getElementById('config-impresoras-lista');
            if (!lista) return;
            lista.innerHTML = '';
            impresorasLista.forEach(function(imp) {
                const div = document.createElement('div');
                div.className = 'config-salon-item';
                if (impresoraEditandoId !== null && String(impresoraEditandoId) === String(imp.id)) {
                    div.classList.add('activo');
                }
                div.onclick = function() { seleccionarImpresoraConfig(imp.id); };
                const rolLabel = IMPRESORA_ROL_LABELS[imp.rol] || imp.rol;
                const estado = imp.activa ? 'Activa' : 'Inactiva';
                const ancho = imp.ancho_mm || 80;
                div.innerHTML =
                    '<div class="nombre">' + imp.nombre + '</div>' +
                    '<div class="meta">' + rolLabel + ' · ' + ancho + 'mm · ' + estado +
                    (imp.predeterminada ? ' · ★' : '') + '</div>';
                lista.appendChild(div);
            });
        }

        function rellenarFormImpresora(imp) {
            document.getElementById('config-imp-nombre').value = imp ? imp.nombre : '';
            document.getElementById('config-imp-rol').value = imp ? imp.rol : 'recibo';
            document.getElementById('config-imp-conexion').value = imp ? imp.conexion || 'sistema' : 'sistema';
            document.getElementById('config-imp-nombre-sistema').value = imp ? imp.nombre_sistema || '' : '';
            document.getElementById('config-imp-ip').value = imp ? imp.ip || '' : '';
            document.getElementById('config-imp-puerto').value = imp ? imp.puerto || 9100 : 9100;
            document.getElementById('config-imp-ancho').value = imp ? imp.ancho_mm || 80 : 80;
            document.getElementById('config-imp-copias').value = imp ? imp.copias || 1 : 1;
            document.getElementById('config-imp-activa').checked = imp ? !!imp.activa : true;
            document.getElementById('config-imp-predeterminada').checked = imp ? !!imp.predeterminada : false;
            onCambioConexionImpresora();
        }

        function seleccionarImpresoraConfig(id) {
            impresoraEditandoId = id;
            const imp = impresorasLista.find(function(p) { return String(p.id) === String(id); });
            rellenarFormImpresora(imp);
            const titulo = document.getElementById('config-imp-form-titulo');
            const btnGuardar = document.getElementById('btn-guardar-config-imp');
            const btnEliminar = document.getElementById('btn-eliminar-config-imp');
            if (titulo) titulo.textContent = 'Editar impresora';
            if (btnGuardar) btnGuardar.textContent = '✔️ Guardar cambios';
            if (btnEliminar) btnEliminar.disabled = false;
            renderListaImpresoras();
        }

        function nuevoImpresoraConfig() {
            impresoraEditandoId = null;
            rellenarFormImpresora(null);
            const titulo = document.getElementById('config-imp-form-titulo');
            const btnGuardar = document.getElementById('btn-guardar-config-imp');
            const btnEliminar = document.getElementById('btn-eliminar-config-imp');
            if (titulo) titulo.textContent = 'Nueva impresora';
            if (btnGuardar) btnGuardar.textContent = '✔️ Crear impresora';
            if (btnEliminar) btnEliminar.disabled = true;
            renderListaImpresoras();
        }

        function rellenarConfigGeneralImpresion() {
            document.getElementById('config-imp-nombre-negocio').value =
                configImpresionGeneral.nombre_negocio || 'Sanmy Restaurantes';
            document.getElementById('config-imp-pie-ticket').value =
                configImpresionGeneral.pie_ticket || 'Gracias por su visita';
            document.getElementById('config-imp-auto-recibo').checked =
                !!configImpresionGeneral.auto_recibo;
            document.getElementById('config-imp-auto-cocina').checked =
                !!configImpresionGeneral.auto_cocina;
        }

        async function abrirModuloImpresoras(origen, opciones) {
            opciones = opciones || {};
            pantallaImpresorasOrigen = origen || 'configuracion';
            await cargarDatosImpresoras();
            poblarSelectImpresorasSistema();
            const modulo = document.getElementById('modulo-config-impresoras');
            modulo.style.display = 'flex';
            if (pantallaImpresorasOrigen === 'mantenimiento' || pantallaImpresorasOrigen === 'herramientas') {
                modulo.classList.add('modo-pantalla-herramientas');
                document.body.classList.add('en-pantalla-impresoras-mantenimiento');
            } else if (pantallaImpresorasOrigen === 'configuracion') {
                modulo.classList.add('modo-pantalla-herramientas');
                document.body.classList.add('en-pantalla-impresoras-mantenimiento');
            } else {
                modulo.classList.remove('modo-pantalla-herramientas');
                document.body.classList.remove('en-pantalla-impresoras-mantenimiento');
            }
            renderListaImpresoras();
            rellenarConfigGeneralImpresion();
            actualizarTextoVolverImpresoras();
            if (!opciones.skipInit && !impresoraEditandoId) {
                nuevoImpresoraConfig();
            }
            programarGuardarEstadoUI();
        }

        function cerrarModuloImpresoras() {
            const modulo = document.getElementById('modulo-config-impresoras');
            modulo.style.display = 'none';
            modulo.classList.remove('modo-pantalla-herramientas');
            document.body.classList.remove('en-pantalla-impresoras-mantenimiento');
            const origen = pantallaImpresorasOrigen;
            pantallaImpresorasOrigen = '';
            impresoraEditandoId = null;
            if (origen === 'mantenimiento' || origen === 'herramientas') {
                abrirMantenimiento();
            } else if (origen === 'configuracion') {
                abrirConfiguracion();
            }
            programarGuardarEstadoUI();
        }

        async function guardarImpresoraConfig() {
            const nombre = document.getElementById('config-imp-nombre').value.trim();
            const rol = document.getElementById('config-imp-rol').value;
            const conexion = document.getElementById('config-imp-conexion').value;
            const nombreSistema = document.getElementById('config-imp-nombre-sistema').value;
            const ip = document.getElementById('config-imp-ip').value.trim();
            const puerto = parseInt(document.getElementById('config-imp-puerto').value, 10) || 9100;
            const anchoMm = parseInt(document.getElementById('config-imp-ancho').value, 10) || 80;
            const copias = Math.max(1, parseInt(document.getElementById('config-imp-copias').value, 10) || 1);
            const activa = document.getElementById('config-imp-activa').checked;
            const predeterminada = document.getElementById('config-imp-predeterminada').checked;

            if (!nombre) {
                alert('Indique el nombre de la impresora.');
                return;
            }

            const payload = {
                nombre: nombre,
                rol: rol,
                conexion: conexion,
                nombre_sistema: nombreSistema,
                ip: ip,
                puerto: puerto,
                ancho_mm: anchoMm,
                copias: copias,
                activa: activa,
                predeterminada: predeterminada
            };

            if (window.apiConectada) {
                try {
                    if (impresoraEditandoId !== null) {
                        await SanmyAPI.actualizarImpresora(impresoraEditandoId, payload);
                    } else {
                        await SanmyAPI.crearImpresora(payload);
                    }
                    await cargarDatosImpresoras();
                    poblarSelectImpresorasSistema();
                    renderListaImpresoras();
                    alert('Impresora guardada correctamente.');
                    return;
                } catch (e) {
                    alert('Error: ' + e.message);
                    return;
                }
            }

            if (impresoraEditandoId !== null) {
                const idx = impresorasLista.findIndex(function(p) {
                    return String(p.id) === String(impresoraEditandoId);
                });
                if (idx >= 0) {
                    impresorasLista[idx] = { ...impresorasLista[idx], ...payload, id: impresoraEditandoId };
                }
            } else {
                impresorasLista.push({
                    id: 'local-' + Date.now(),
                    ...payload
                });
            }
            localStorage.setItem(
                'sanmy_impresoras_local',
                JSON.stringify({ impresoras: impresorasLista, config: configImpresionGeneral })
            );
            if (window.SanmyPrint) {
                SanmyPrint.setCache(impresorasLista, configImpresionGeneral);
            }
            renderListaImpresoras();
            alert('Impresora guardada (modo local).');
        }

        async function eliminarImpresoraConfig() {
            if (impresoraEditandoId === null) return;
            if (!confirm('¿Eliminar esta impresora?')) return;

            if (window.apiConectada) {
                try {
                    await SanmyAPI.eliminarImpresora(impresoraEditandoId);
                    await cargarDatosImpresoras();
                    nuevoImpresoraConfig();
                    renderListaImpresoras();
                    alert('Impresora eliminada.');
                    return;
                } catch (e) {
                    alert('Error: ' + e.message);
                    return;
                }
            }

            impresorasLista = impresorasLista.filter(function(p) {
                return String(p.id) !== String(impresoraEditandoId);
            });
            localStorage.setItem(
                'sanmy_impresoras_local',
                JSON.stringify({ impresoras: impresorasLista, config: configImpresionGeneral })
            );
            nuevoImpresoraConfig();
            renderListaImpresoras();
        }

        async function guardarConfigGeneralImpresion() {
            const nombreNegocio = document.getElementById('config-imp-nombre-negocio').value.trim();
            const pieTicket = document.getElementById('config-imp-pie-ticket').value.trim();
            const autoRecibo = document.getElementById('config-imp-auto-recibo').checked;
            const autoCocina = document.getElementById('config-imp-auto-cocina').checked;
            const payload = {
                nombre_negocio: nombreNegocio,
                pie_ticket: pieTicket,
                auto_recibo: autoRecibo,
                auto_cocina: autoCocina
            };

            if (window.apiConectada) {
                try {
                    configImpresionGeneral = await SanmyAPI.guardarConfigImpresion(payload);
                    if (window.SanmyPrint) {
                        SanmyPrint.setCache(impresorasLista, configImpresionGeneral);
                    }
                    alert('Configuración de impresión guardada.');
                    return;
                } catch (e) {
                    alert('Error: ' + e.message);
                    return;
                }
            }

            configImpresionGeneral = {
                nombre_negocio: nombreNegocio,
                pie_ticket: pieTicket,
                auto_recibo: autoRecibo,
                auto_cocina: autoCocina
            };
            localStorage.setItem(
                'sanmy_impresoras_local',
                JSON.stringify({ impresoras: impresorasLista, config: configImpresionGeneral })
            );
            if (window.SanmyPrint) {
                SanmyPrint.setCache(impresorasLista, configImpresionGeneral);
            }
            alert('Configuración guardada (modo local).');
        }

        async function probarImpresoraConfig() {
            const imp =
                impresoraEditandoId !== null
                    ? impresorasLista.find(function(p) {
                          return String(p.id) === String(impresoraEditandoId);
                      })
                    : null;
            const datosForm = {
                nombre: document.getElementById('config-imp-nombre').value.trim() || 'Prueba',
                rol: document.getElementById('config-imp-rol').value,
                conexion: document.getElementById('config-imp-conexion').value,
                nombre_sistema: document.getElementById('config-imp-nombre-sistema').value,
                ip: document.getElementById('config-imp-ip').value.trim(),
                puerto: parseInt(document.getElementById('config-imp-puerto').value, 10) || 9100,
                ancho_mm: parseInt(document.getElementById('config-imp-ancho').value, 10) || 80,
                copias: 1,
                activa: true
            };
            const paraProbar = imp ? Object.assign({}, imp, datosForm) : datosForm;
            if (window.SanmyPrint) {
                const ok = await SanmyPrint.imprimirPrueba(paraProbar);
                if (ok && window.apiConectada) {
                    alert('Ticket de prueba enviado a la impresora.');
                }
            } else {
                alert('Módulo de impresión no cargado.');
            }
        }

        function irAEmpleados() {
            cambiarModulo('empleados', document.getElementById('btn-nav-empleados'));
            if (estaEnModoTrabajo()) {
                mostrarPantallaCambioEmpleado();
            } else {
                mostrarSeleccionUsuarios();
                document.body.classList.add('en-pantalla-inicio');
            }
        }

        function irASalones() {
            modoVentaExpres = false;
            cambiarModulo('salones', document.getElementById('btn-nav-salones'));
        }

        function irAProductos() {
            abrirModalTipoFamilia();
        }

        let tipoFamiliaSeleccionado = '';

        const familiasTipoMenu = [
            { id: 'menu-dia', nombre: 'Menú del Día', icono: '📋', descripcion: 'Platos del día con precio fijo' },
            { id: 'menu-ejecutivo', nombre: 'Menú Ejecutivo', icono: '🍽️', descripcion: 'Entrada + plato + bebida' },
            { id: 'menu-infantil', nombre: 'Menú Infantil', icono: '🧒', descripcion: 'Opciones para niños' },
            { id: 'menu-familiar', nombre: 'Combo Familiar', icono: '👨‍👩‍👧‍👦', descripcion: 'Paquetes para compartir' },
            { id: 'carta-vinos', nombre: 'Carta de Vinos', icono: '🍷', descripcion: 'Bebidas y maridaje' }
        ];

        let gfEntradaFamiliasDesde = 'nav';

        function abrirModalTipoFamilia(origen) {
            if (origen) gfEntradaFamiliasDesde = origen;
            document.getElementById('modal-tipo-familia').style.display = 'flex';
            actualizarBotonesRegresarFamilias();
            programarGuardarEstadoUI();
        }

        function actualizarBotonesRegresarFamilias() {
            const esConfig = gfEntradaFamiliasDesde === 'config';
            const texto = esConfig ? '↩️ Regresar' : '↩️ Salir';
            const textoFoot = esConfig ? 'Regresar' : 'Salir';
            const cls = esConfig ? 'btn-regresar-config' : 'btn-salir-pantalla';
            ['btn-modal-familia-regresar', 'btn-familias-tipo-regresar', 'btn-gf-regresar-top'].forEach(function(id) {
                const btn = document.getElementById(id);
                if (!btn) return;
                btn.textContent = texto;
                btn.className = cls;
            });
            const btnModalFoot = document.getElementById('btn-modal-familia-regresar-foot');
            if (btnModalFoot) btnModalFoot.textContent = texto;
            const gfFoot = document.getElementById('btn-gf-regresar-foot');
            if (gfFoot) {
                const span = gfFoot.querySelector('span:last-child');
                if (span) span.textContent = textoFoot;
            }
        }

        function cerrarModalTipoFamilia() {
            document.getElementById('modal-tipo-familia').style.display = 'none';
            if (gfEntradaFamiliasDesde === 'config') {
                abrirConfiguracion();
                gfEntradaFamiliasDesde = 'nav';
            }
            programarGuardarEstadoUI();
        }

        async function seleccionarTipoFamilia(tipo) {
            tipoFamiliaSeleccionado = tipo;
            document.getElementById('modal-tipo-familia').style.display = 'none';
            if (tipo === 'generica') {
                await abrirPantallaFamiliaGenerica();
            } else {
                await abrirPantallaFamiliasPorTipo(tipo);
            }
            programarGuardarEstadoUI();
        }

        function togglePanelFamiliasLista() {
            const panel = document.getElementById('panel-familias-registradas');
            const btn = document.getElementById('btn-toggle-panel-familias');
            if (!panel || !btn) return;
            const visible = panel.style.display !== 'none';
            panel.style.display = visible ? 'none' : 'block';
            btn.textContent = visible ? '📋 Mostrar familias registradas' : '📋 Ocultar familias registradas';
        }

        function toggleSeccionHacienda() {
            const seccion = document.querySelector('#pantalla-productos .seccion-hacienda');
            const btn = document.getElementById('btn-toggle-hacienda');
            if (!seccion || !btn) return;
            const visible = seccion.classList.contains('visible');
            seccion.classList.toggle('visible', !visible);
            btn.textContent = visible ? '📄 Mostrar datos Hacienda' : '📄 Ocultar datos Hacienda';
        }

        const GF_IMG_BASE = 'assets/imagenes/familias/';
        const GF_IMG_FAMILIAS = {
            'Entrantes': GF_IMG_BASE + 'entrantes.jpg',
            'Entradas': GF_IMG_BASE + 'entrantes.jpg',
            'Arroces': GF_IMG_BASE + 'arroces.jpg',
            'Pescados': GF_IMG_BASE + 'pescados.jpg',
            'Carnes': GF_IMG_BASE + 'carnes.jpg',
            'Pastas': GF_IMG_BASE + 'pastas.jpg',
            'Bebidas': GF_IMG_BASE + 'bebidas.jpg',
            'Platos Fuertes': GF_IMG_BASE + 'carnes.jpg',
            'Sopas': GF_IMG_BASE + 'sopas.jpg',
            'Postres': GF_IMG_BASE + 'postres.jpg'
        };

        let gfFamilias = [];
        let gfFamiliaActivaId = null;
        let gfCampoActivo = null;
        let gfModoEdicion = false;
        let gfImagenPendiente = null;

        const GF_LOCAL_KEY = 'sanmy_familias_guardadas';

        function gfImagenFamilia(f) {
            if (f && f.imagen_url) return f.imagen_url;
            if (f && f.nombre && GF_IMG_FAMILIAS[f.nombre]) return GF_IMG_FAMILIAS[f.nombre];
            return '';
        }

        function gfInitTeclado() {
            const cont = document.getElementById('gf-teclados');
            if (!cont || cont.dataset.inited) return;
            cont.dataset.inited = '1';

            const letras = [
                ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'BORRAR'],
                ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ', '-'],
                ['Z', 'X', 'C', 'V', 'B', 'N', 'M', 'ESPACIO', '@', '-', 'OK']
            ];
            const nums = [
                ['7', '8', '9'],
                ['4', '5', '6'],
                ['1', '2', '3'],
                ['0', ',', '']
            ];

            let qwertyHtml = '<div class="gf-teclado-qwerty">';
            letras.forEach(function(fila) {
                qwertyHtml += '<div class="gf-fila-teclado">';
                fila.forEach(function(k) {
                    let cls = 'gf-tecla';
                    if (k === 'BORRAR') cls += ' gf-tecla-borrar gf-tecla-larga';
                    else if (k === 'ESPACIO') cls += ' gf-tecla-larga';
                    else if (k === 'OK') cls += ' gf-tecla-azul gf-tecla-larga';
                    qwertyHtml += '<button type="button" class="' + cls + '" data-key="' + k + '">' + (k === 'ESPACIO' ? 'ESPACIO' : k) + '</button>';
                });
                qwertyHtml += '</div>';
            });
            qwertyHtml += '</div>';

            let numHtml = '<div class="gf-teclado-num">';
            nums.forEach(function(fila, fi) {
                fila.forEach(function(k, ki) {
                    if (!k) return;
                    let cls = 'gf-tecla gf-tecla-azul';
                    if (k === '0') cls += ' gf-tecla-num-0';
                    numHtml += '<button type="button" class="' + cls + '" data-key="' + k + '">' + k + '</button>';
                });
            });
            numHtml += '</div>';

            cont.innerHTML = qwertyHtml + numHtml;
            cont.querySelectorAll('[data-key]').forEach(function(btn) {
                btn.onclick = function() { gfTeclaPulsada(btn.getAttribute('data-key')); };
            });
        }

        function gfSetCampoActivo(input) {
            document.querySelectorAll('.gf-input-activo').forEach(function(el) { el.classList.remove('gf-focus'); });
            gfCampoActivo = input;
            if (input) input.classList.add('gf-focus');
        }

        function gfTeclaPulsada(key) {
            if (!gfModoEdicion || !gfCampoActivo) return;
            if (key === 'BORRAR') {
                gfCampoActivo.value = gfCampoActivo.value.slice(0, -1);
            } else if (key === 'OK') {
                gfCampoActivo.blur();
            } else if (key === 'ESPACIO') {
                gfCampoActivo.value += ' ';
            } else {
                gfCampoActivo.value += key;
            }
            gfCampoActivo.focus();
        }

        function gfCarouselScroll(dir) {
            const track = document.getElementById('gf-carousel-track');
            if (!track) return;
            track.scrollBy({ left: dir * 200, behavior: 'smooth' });
        }

        function gfMostrarImagenPreview(url, iconoFallback) {
            const img = document.getElementById('gf-imagen-familia');
            const ph = document.getElementById('gf-imagen-placeholder');
            if (url) {
                img.src = url;
                img.style.display = 'block';
                ph.style.display = 'none';
            } else {
                img.style.display = 'none';
                img.src = '';
                ph.style.display = 'flex';
                ph.textContent = iconoFallback || '🍽️';
            }
        }

        function gfAbrirSelectorImagen() {
            if (!gfModoEdicion) {
                alert('Pulse Editar o Nuevo para cambiar la imagen.');
                return;
            }
            const input = document.getElementById('gf-input-imagen-file');
            if (input) input.click();
        }

        function gfImagenArchivoSeleccionado(event) {
            const file = event.target.files && event.target.files[0];
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                alert('Seleccione un archivo de imagen (JPG, PNG, etc.).');
                event.target.value = '';
                return;
            }
            if (file.size > 2 * 1024 * 1024) {
                alert('La imagen es muy grande. Use una imagen menor a 2 MB.');
                event.target.value = '';
                return;
            }
            const reader = new FileReader();
            reader.onload = function(e) {
                gfImagenPendiente = e.target.result;
                gfMostrarImagenPreview(gfImagenPendiente, '🍽️');
            };
            reader.readAsDataURL(file);
            event.target.value = '';
        }

        function gfLeerDatosFormulario() {
            const colorBox = document.getElementById('gf-color-box');
            const familiaActual = gfFamilias.find(function(f) { return f.id === gfFamiliaActivaId; });
            let imagenUrl = '';
            if (gfImagenPendiente) {
                imagenUrl = gfImagenPendiente;
            } else if (familiaActual && familiaActual.imagen_url) {
                imagenUrl = familiaActual.imagen_url;
            }
            return {
                nombre: document.getElementById('gf-nombre-familia').value.trim(),
                descripcion: document.getElementById('gf-desc-numerica').value.trim(),
                orden: parseInt(document.getElementById('gf-pos-pantalla').value, 10) || 0,
                mostrar_caja: document.getElementById('gf-mostrar-caja').checked ? 1 : 0,
                color: colorBox ? (colorBox.style.background || colorBox.style.backgroundColor || '#FFFEC4') : '#FFFEC4',
                icono: familiaActual ? (familiaActual.icono || '🏷️') : '🏷️',
                imagen_url: imagenUrl
            };
        }

        function gfGuardarFamiliasLocal() {
            try {
                localStorage.setItem(GF_LOCAL_KEY, JSON.stringify(gfFamilias));
            } catch (e) {
                console.warn('No se pudo guardar familias en localStorage', e);
            }
        }

        function gfCargarFamiliasLocal() {
            try {
                const raw = localStorage.getItem(GF_LOCAL_KEY);
                if (raw) return JSON.parse(raw);
            } catch (e) { console.warn(e); }
            return null;
        }

        async function gfGuardarCambios() {
            if (!gfModoEdicion) {
                alert('Pulse Editar o Nuevo antes de guardar.');
                return;
            }

            const datos = gfLeerDatosFormulario();
            if (!datos.nombre) {
                alert('El nombre de la familia es obligatorio.');
                return;
            }

            try {
                let guardada = null;

                if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                    if (gfFamiliaActivaId) {
                        guardada = await SanmyAPI.actualizarFamilia(gfFamiliaActivaId, datos);
                    } else {
                        guardada = await SanmyAPI.crearFamilia(datos);
                    }
                } else {
                    if (gfFamiliaActivaId) {
                        const idx = gfFamilias.findIndex(function(f) { return f.id === gfFamiliaActivaId; });
                        if (idx >= 0) {
                            guardada = Object.assign({}, gfFamilias[idx], datos, { id: gfFamiliaActivaId });
                            gfFamilias[idx] = guardada;
                        }
                    } else {
                        const newId = Date.now();
                        guardada = Object.assign({ id: newId }, datos);
                        gfFamilias.push(guardada);
                        gfFamiliaActivaId = newId;
                    }
                    gfGuardarFamiliasLocal();
                }

                if (guardada) {
                    const idx = gfFamilias.findIndex(function(f) { return f.id === guardada.id; });
                    if (idx >= 0) {
                        gfFamilias[idx] = guardada;
                    } else {
                        gfFamilias.push(guardada);
                    }
                    gfFamiliaActivaId = guardada.id;
                    window.familiasLista = gfFamilias.slice();
                    if (typeof renderGridFamiliasFacturacion === 'function') renderGridFamiliasFacturacion();
                    gfImagenPendiente = null;
                    gfRenderCarousel();
                    gfSeleccionarFamilia(guardada);
                    gfHabilitarEdicion(false);
                    gfGuardarFamiliasLocal();
                    alert('✅ Cambios guardados correctamente.');
                }
            } catch (e) {
                console.error(e);
                alert('Error al guardar: ' + (e.message || 'intente de nuevo'));
            }
        }

        function gfQuitarImagenFamilia() {
            gfImagenPendiente = '';
            gfMostrarImagenPreview('', '🍽️');
        }

        function gfMostrarAyuda() {
            alert('Gestión de Familias Genérica\n\n• Nuevo / Editar: modificar datos\n• Buscar imagen: elegir foto del equipo\n• Guardar cambios: guarda en el sistema\n• ⌨️ Teclado: escribir en los campos');
        }

        function ocultarGfTeclado() {
            const cont = document.getElementById('gf-teclados');
            const btn = document.getElementById('gf-btn-teclado');
            if (cont) cont.classList.remove('visible');
            if (btn) {
                btn.classList.remove('activo');
                const span = btn.querySelector('span:last-child');
                if (span) span.textContent = 'Teclado';
            }
        }

        function toggleGfTeclado() {
            const cont = document.getElementById('gf-teclados');
            const btn = document.getElementById('gf-btn-teclado');
            if (!cont || (btn && btn.disabled)) return;
            const visible = cont.classList.toggle('visible');
            if (btn) {
                btn.classList.toggle('activo', visible);
                const span = btn.querySelector('span:last-child');
                if (span) span.textContent = visible ? 'Ocultar' : 'Teclado';
            }
            if (visible && !gfCampoActivo) {
                const nombre = document.getElementById('gf-nombre-familia');
                if (nombre && !nombre.disabled) gfSetCampoActivo(nombre);
            }
        }

        function gfHabilitarEdicion(on) {
            gfModoEdicion = on;
            ['gf-nombre-familia', 'gf-desc-numerica', 'gf-pos-pantalla', 'gf-buscar-producto'].forEach(function(id) {
                const el = document.getElementById(id);
                if (el) el.disabled = !on;
            });
            const chk = document.getElementById('gf-mostrar-caja');
            if (chk) chk.disabled = !on;
            document.getElementById('gf-btn-editar').disabled = !gfFamiliaActivaId || on;
            const btnTeclado = document.getElementById('gf-btn-teclado');
            const btnGuardar = document.getElementById('gf-btn-guardar');
            const btnImagen = document.getElementById('gf-btn-cambiar-imagen');
            const btnGuardarFooter = document.getElementById('gf-btn-guardar-footer');
            if (btnTeclado) btnTeclado.disabled = !on;
            if (btnGuardar) btnGuardar.disabled = !on;
            if (btnGuardarFooter) btnGuardarFooter.disabled = !on;
            if (btnImagen) btnImagen.disabled = !on;
            if (!on) ocultarGfTeclado();
        }

        function gfModoNuevo() {
            gfFamiliaActivaId = null;
            gfImagenPendiente = null;
            document.getElementById('gf-nombre-familia').value = '';
            document.getElementById('gf-desc-numerica').value = '1';
            document.getElementById('gf-pos-pantalla').value = '1';
            document.getElementById('gf-buscar-producto').value = '';
            document.getElementById('gf-color-box').style.background = '#FFFEC4';
            gfQuitarImagenFamilia();
            document.querySelectorAll('.gf-familia-thumb').forEach(function(t) { t.classList.remove('activa'); });
            gfHabilitarEdicion(true);
            gfSetCampoActivo(document.getElementById('gf-nombre-familia'));
        }

        function gfModoEditar() {
            if (!gfFamiliaActivaId) return;
            gfHabilitarEdicion(true);
            gfSetCampoActivo(document.getElementById('gf-nombre-familia'));
        }

        function gfSeleccionarFamilia(f) {
            gfFamiliaActivaId = f.id;
            gfImagenPendiente = null;
            gfHabilitarEdicion(false);

            document.getElementById('gf-nombre-familia').value = f.nombre || '';
            document.getElementById('gf-desc-numerica').value = String(f.descripcion != null && f.descripcion !== '' ? f.descripcion : (f.orden || f.id || 1));
            document.getElementById('gf-pos-pantalla').value = String(f.orden != null ? f.orden : 1);
            document.getElementById('gf-mostrar-caja').checked = f.mostrar_caja === undefined || f.mostrar_caja === 1 || f.mostrar_caja === true;
            document.getElementById('gf-buscar-producto').value = '';
            document.getElementById('gf-color-box').style.background = f.color || '#FFFEC4';

            const imgUrl = gfImagenFamilia(f);
            gfMostrarImagenPreview(imgUrl, f.icono || '🍽️');

            document.querySelectorAll('.gf-familia-thumb').forEach(function(t) {
                t.classList.toggle('activa', String(t.dataset.id) === String(f.id));
            });
        }

        function gfRenderCarousel() {
            const track = document.getElementById('gf-carousel-track');
            if (!track) return;
            track.innerHTML = '';
            gfFamilias.forEach(function(f) {
                const div = document.createElement('div');
                div.className = 'gf-familia-thumb' + (f.id === gfFamiliaActivaId ? ' activa' : '');
                div.dataset.id = f.id;
                const imgUrl = gfImagenFamilia(f);
                if (imgUrl) {
                    div.innerHTML = '<img src="' + imgUrl + '" alt="' + f.nombre + '"><span>' + f.nombre + '</span>';
                } else {
                    div.innerHTML = '<div class="gf-thumb-placeholder">' + (f.icono || '🍽️') + '</div><span>' + f.nombre + '</span>';
                }
                div.onclick = function() { gfSeleccionarFamilia(f); };
                track.appendChild(div);
            });
        }

        async function gfCargarDatos() {
            gfFamilias = [];

            if (window.familiasLista && window.familiasLista.length) {
                gfFamilias = window.familiasLista.slice();
            }

            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try {
                    gfFamilias = await SanmyAPI.getFamilias();
                } catch (e) { console.error(e); }
            }

            const local = gfCargarFamiliasLocal();
            if (local && local.length && !window.apiConectada) {
                gfFamilias = local;
            }

            if (!gfFamilias.length) {
                gfFamilias = [
                    { id: 1, nombre: 'Entrantes', icono: '🥗', color: '#FFFEC4', orden: 1 },
                    { id: 2, nombre: 'Arroces', icono: '🍚', color: '#FFFEC4', orden: 2 },
                    { id: 3, nombre: 'Pescados', icono: '🐟', color: '#FFFEC4', orden: 3 },
                    { id: 4, nombre: 'Carnes', icono: '🥩', color: '#FFFEC4', orden: 4 },
                    { id: 5, nombre: 'Pastas', icono: '🍝', color: '#FFFEC4', orden: 5 },
                    { id: 6, nombre: 'Bebidas', icono: '🥤', color: '#FFFEC4', orden: 6 }
                ];
            }

            gfFamiliaActivaId = gfFamilias[0] ? gfFamilias[0].id : null;
            gfRenderCarousel();
            if (gfFamilias[0]) gfSeleccionarFamilia(gfFamilias[0]);
        }

        function gfBindInputs() {
            if (document.getElementById('pantalla-gestion-familias').dataset.inputsBound) return;
            document.getElementById('pantalla-gestion-familias').dataset.inputsBound = '1';
            document.querySelectorAll('.gf-input-activo').forEach(function(inp) {
                inp.addEventListener('focus', function() { if (gfModoEdicion) gfSetCampoActivo(inp); });
            });
        }

        async function abrirPantallaFamiliaGenerica() {
            pantallaProductosOrigen = 'familias';
            cerrarPantallaFamiliasTipo();

            document.querySelectorAll('.module-section').forEach(function(sec) { sec.classList.remove('active'); });
            document.querySelectorAll('.nav-btn').forEach(function(btn) { btn.classList.remove('active'); });
            document.getElementById('btn-nav-productos').classList.add('active');

            const pantalla = document.getElementById('pantalla-gestion-familias');
            pantalla.classList.add('activa');

            gfInitTeclado();
            gfBindInputs();
            await gfCargarDatos();
            gfHabilitarEdicion(false);
            actualizarBotonesRegresarFamilias();
            programarGuardarEstadoUI();
        }

        function cerrarPantallaFamiliaGenerica() {
            const pantalla = document.getElementById('pantalla-gestion-familias');
            if (pantalla) pantalla.classList.remove('activa');

            pantallaProductosOrigen = '';
            gfModoEdicion = false;
            gfImagenPendiente = null;
            ocultarGfTeclado();
            gfHabilitarEdicion(false);

            if (gfEntradaFamiliasDesde === 'config') {
                abrirConfiguracion();
                gfEntradaFamiliasDesde = 'nav';
            } else {
                document.getElementById('btn-nav-productos').classList.add('active');
                abrirModalTipoFamilia();
            }
            programarGuardarEstadoUI();
        }

        async function poblarCarouselFamiliasGenericas() {
            const lista = document.getElementById('lista-familias-texto');
            if (!lista) return;

            let familias = [];
            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try { familias = await SanmyAPI.getFamilias(); } catch (e) { console.error(e); }
            }
            if (!familias.length) {
                familias = [
                    { id: 0, nombre: 'Sin Asignar', icono: '—' },
                    { id: 1, nombre: 'Bebidas', icono: '🥤' },
                    { id: 2, nombre: 'Entradas', icono: '🥗' },
                    { id: 3, nombre: 'Sopas', icono: '🍲' },
                    { id: 4, nombre: 'Platos Fuertes', icono: '🍛' },
                    { id: 5, nombre: 'Postres', icono: '🍰' }
                ];
            }

            lista.innerHTML = '';
            familias.forEach(function(f, index) {
                const span = document.createElement('span');
                span.className = 'familia-item' + (index === 0 ? ' activa' : '');
                span.id = 'familia-dyn-' + (f.id || index);
                span.textContent = (f.icono ? f.icono + ' ' : '') + f.nombre;
                span.onclick = function() {
                    lista.querySelectorAll('.familia-item').forEach(function(el) { el.classList.remove('activa'); });
                    span.classList.add('activa');
                    const ft = document.getElementById('familia-texto');
                    if (ft) ft.innerText = f.nombre;
                    filtrarFamiliaEnTabla(f.nombre);
                };
                lista.appendChild(span);
            });

            const ft = document.getElementById('familia-texto');
            if (ft && familias.length) ft.innerText = familias[0].nombre;
        }

        async function renderTablaFamiliasGenericas() {
            const tbody = document.getElementById('tbody-familias-genericas');
            if (!tbody) return;

            let familias = [];
            if (window.apiConectada && typeof SanmyAPI !== 'undefined') {
                try { familias = await SanmyAPI.getFamilias(); } catch (e) { console.error(e); }
            }
            if (!familias.length) {
                familias = [
                    { nombre: 'Bebidas', icono: '🥤', color: '#28a745', descripcion: 'Todas las bebidas' },
                    { nombre: 'Entradas', icono: '🥗', color: '#ffc107', descripcion: 'Platos de entrada' },
                    { nombre: 'Sopas', icono: '🍲', color: '#fd7e14', descripcion: 'Sopas y cremas' },
                    { nombre: 'Platos Fuertes', icono: '🍛', color: '#dc3545', descripcion: 'Platos principales' },
                    { nombre: 'Postres', icono: '🍰', color: '#6f42c1', descripcion: 'Postres y dulces' }
                ];
            }

            tbody.innerHTML = '';
            familias.forEach(function(f) {
                const tr = document.createElement('tr');
                tr.innerHTML =
                    '<td>' + (f.icono || '🏷️') + '</td>' +
                    '<td><strong>' + f.nombre + '</strong></td>' +
                    '<td>' + (f.descripcion || '—') + '</td>' +
                    '<td><span style="display:inline-block;width:24px;height:16px;background:' + (f.color || '#ccc') + ';border:1px solid #999;border-radius:3px;"></span></td>';
                tr.onclick = function() {
                    tbody.querySelectorAll('tr').forEach(function(r) { r.classList.remove('familia-activa'); });
                    tr.classList.add('familia-activa');
                    document.getElementById('familia-texto').innerText = f.nombre;
                    var listaEl = document.getElementById('lista-familias-texto');
                    if (listaEl) {
                        listaEl.querySelectorAll('.familia-item').forEach(function(el) {
                            el.classList.toggle('activa', el.textContent.indexOf(f.nombre) >= 0);
                        });
                    }
                    filtrarFamiliaEnTabla(f.nombre);
                };
                tbody.appendChild(tr);
            });
        }

        function filtrarFamiliaEnTabla(nombreFamilia) {
            const cont = document.getElementById('tabla-productos-generales');
            if (!cont) return;
            cont.querySelectorAll('tbody tr').forEach(function(tr) {
                if (!tr.cells || !tr.cells.length) return;
                const familiaRow = tr.cells[0].textContent.trim();
                tr.style.display = familiaRow === nombreFamilia ? '' : 'none';
            });
        }

        async function actualizarTablaProductosDesdeAPI() {
            if (!window.apiConectada || typeof SanmyAPI === 'undefined') return;
            try {
                const productos = await SanmyAPI.getProductos();
                productos.forEach(function(p) {
                    const existe = productosCreados.find(function(x) { return x.nombre === p.nombre; });
                    if (!existe) {
                        productosCreados.push({
                            nombre: p.nombre,
                            familia: p.familia_nombre || 'Sin Asignar',
                            zonaPreparacion: 'cocina',
                            precioVenta: p.precio_venta,
                            fechaCreacion: 'BD'
                        });
                    }
                });
            } catch (e) { console.error(e); }
        }

        async function abrirPantallaFamiliasPorTipo(tipo) {
            tipoFamiliaSeleccionado = tipo;
            const pantalla = document.getElementById('pantalla-familias-tipo');
            const titulo = document.getElementById('titulo-familias-tipo');
            const badge = document.getElementById('badge-familias-tipo');
            const grid = document.getElementById('grid-familias-tipo');
            const hint = document.getElementById('hint-familias-tipo');

            titulo.innerText = 'Familias Tipo Menú';
            badge.innerText = 'Familia Tipo Menú';
            hint.innerText = 'Menús compuestos, combos y cartas especiales del restaurante.';

            grid.innerHTML = '<p style="padding:20px;color:#666;">Cargando...</p>';

            document.querySelectorAll('.module-section').forEach(function(sec) { sec.classList.remove('active'); });
            document.querySelectorAll('.nav-btn').forEach(function(btn) { btn.classList.remove('active'); });
            document.getElementById('btn-nav-productos').classList.add('active');
            pantalla.style.display = 'flex';

            const familias = familiasTipoMenu;

            grid.innerHTML = '';
            familias.forEach(function(f) {
                const card = document.createElement('div');
                card.className = 'card-familia-tipo';
                card.innerHTML =
                    '<div class="icono">' + (f.icono || '🏷️') + '</div>' +
                    '<div class="nombre">' + f.nombre + '</div>' +
                    '<div class="desc">' + (f.descripcion || 'Toca para usar en facturación') + '</div>';
                card.onclick = function() { usarFamiliaEnFacturacion(f); };
                grid.appendChild(card);
            });
            actualizarBotonesRegresarFamilias();
            programarGuardarEstadoUI();
        }

        function usarFamiliaEnFacturacion(familia) {
            cerrarPantallaFamiliasTipo();

            if (!mesaActiva) {
                alert('Seleccione una mesa en Salones para facturar productos de: ' + familia.nombre);
                cambiarModulo('salones', document.getElementById('btn-nav-salones'));
                return;
            }

            cambiarModulo('productos', document.getElementById('btn-nav-productos'));
            if (typeof filtrarProductos === 'function') {
                filtrarProductos(familia.nombre, familia.id);
            }
        }

        function cerrarPantallaFamiliasTipo() {
            document.getElementById('pantalla-familias-tipo').style.display = 'none';
            programarGuardarEstadoUI();
        }

        function volverDesdePantallaFamiliasTipo() {
            cerrarPantallaFamiliasTipo();
            if (gfEntradaFamiliasDesde === 'config') {
                abrirConfiguracion();
                gfEntradaFamiliasDesde = 'nav';
            } else {
                document.getElementById('btn-nav-productos').classList.add('active');
                abrirModalTipoFamilia();
            }
        }

        function abrirModuloCompletoObs() {
            if (cuentaMesaActual.length === 0) {
                alert("No hay productos en la cuenta para agregar observaciones.");
                return;
            }
            abrirPantallaObservacionesCocina();
        }

        function interactuarConSamy() {
            const chatBox = document.getElementById('samy-chat');
            if (chatBox.style.display === "flex") {
                cerrarSamyChat();
            } else {
                chatBox.style.display = "flex";
            }
        }

        function cerrarSamyChat() {
            const chatBox = document.getElementById('samy-chat');
            if (chatBox) chatBox.style.display = "none";
        }

        function volverPantallaBienvenida() {
            mostrarPantallaBienvenida();
        }

        /* ==================================================== */
        /* FUNCIONES DE PANTALLA OBSERVACIONES COCINA        */
        /* ==================================================== */
        let pedidoActivo = [];
        let itemSeleccionadoIndex = null;
        let campoFocoActivo = "form-input-texto";

        function ocultarTecladoObs() {
            const teclado = document.getElementById('teclado-obs-cocina');
            const btn = document.getElementById('btn-toggle-teclado-obs');
            if (teclado) teclado.classList.remove('visible');
            if (btn) {
                btn.classList.remove('activo');
                btn.innerHTML = '⌨️ Teclado';
            }
        }

        function toggleTecladoObs() {
            const teclado = document.getElementById('teclado-obs-cocina');
            const btn = document.getElementById('btn-toggle-teclado-obs');
            if (!teclado) return;
            const visible = teclado.classList.toggle('visible');
            if (btn) {
                btn.classList.toggle('activo', visible);
                btn.innerHTML = visible ? '⌨️ Ocultar teclado' : '⌨️ Teclado';
            }
        }

        function abrirPantallaObservacionesCocina() {
            ocultarTecladoObs();
            // Preparar datos de la cuenta actual para la pantalla de observaciones
            pedidoActivo = cuentaMesaActual.map((item, index) => ({
                id: index,
                cantidad: item.cantidad,
                nombre: item.nombre,
                precio: item.precio,
                orden_servicio: "",
                obs_predefinida: "",
                nota_manual: "",
                posicion: 0,
                precio_suplemento: 0
            }));

            document.getElementById('pantalla-obs-real').style.display = 'flex';
            renderizarGrillaObs();
            itemSeleccionadoIndex = null;
        }

        function renderizarGrillaObs() {
            const tbody = document.getElementById("lista-pedido-obs-tbody");
            tbody.innerHTML = "";

            pedidoActivo.forEach((item, index) => {
                const fila = document.createElement("tr");
                fila.className = "fila-clic-producto";
                if(index === itemSeleccionadoIndex) fila.className += " active";

                fila.onclick = () => seleccionarPlato(index);

                fila.innerHTML = `
                    <td>${item.cantidad}</td>
                    <td>${item.nombre}</td>
                    <td>${item.precio.toFixed(2)}</td>
                    <td>${(item.cantidad * item.precio).toFixed(2)}</td>
                `;
                tbody.appendChild(fila);
            });
        }

        function seleccionarPlato(index) {
            itemSeleccionadoIndex = index;
            const item = pedidoActivo[index];

            renderizarGrillaObs();

            document.getElementById("tit-orden-servicio").innerText = `1.- Orden de servicio = ${item.nombre}`;
            document.getElementById("tit-obs-plato").innerText = `2.- Observaciones del plato = ${item.nombre}`;
            
            document.getElementById("view-txt-producto").innerText = item.nombre;
            
            document.getElementById("form-input-texto").value = item.nota_manual;
            document.getElementById("form-input-posicion").value = item.posicion;
            document.getElementById("form-input-precio").value = item.precio_suplemento;

            construirStringObservacionFinal(item);
            
            document.getElementById("form-input-texto").onclick = () => campoFocoActivo = "form-input-texto";
            document.getElementById("form-input-posicion").onclick = () => campoFocoActivo = "form-input-posicion";
            document.getElementById("form-input-precio").onclick = () => campoFocoActivo = "form-input-precio";
        }

        function setOrdenServicio(valor) {
            if(itemSeleccionadoIndex === null) return;
            pedidoActivo[itemSeleccionadoIndex].orden_servicio = valor;
            construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
        }

        function setObsPredefinida(valor) {
            if(itemSeleccionadoIndex === null) return;
            pedidoActivo[itemSeleccionadoIndex].obs_predefinida = valor;
            construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
        }

        function escribirTeclado(caracter) {
            if(itemSeleccionadoIndex === null) return;
            const input = document.getElementById(campoFocoActivo);
            input.value += caracter;
            
            if(campoFocoActivo === "form-input-texto") {
                pedidoActivo[itemSeleccionadoIndex].nota_manual = input.value;
            } else if(campoFocoActivo === "form-input-posicion") {
                pedidoActivo[itemSeleccionadoIndex].posicion = parseInt(input.value) || 0;
            } else if(campoFocoActivo === "form-input-precio") {
                pedidoActivo[itemSeleccionadoIndex].precio_suplemento = parseFloat(input.value) || 0;
            }

            construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
        }

        function borrarTeclado() {
            if(itemSeleccionadoIndex === null) return;
            const input = document.getElementById(campoFocoActivo);
            input.value = input.value.slice(0, -1);

            if(campoFocoActivo === "form-input-texto") {
                pedidoActivo[itemSeleccionadoIndex].nota_manual = input.value;
            }
            construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
        }

        function construirStringObservacionFinal(item) {
            let partes = [];
            if(item.orden_servicio) partes.push(`[${item.orden_servicio}]`);
            if(item.obs_predefinida) partes.push(item.obs_predefinida);
            if(item.nota_manual) partes.push(item.nota_manual);
            
            const stringFinal = partes.join(" - ") || "-";
            
            document.getElementById("view-txt-observacion").innerText = stringFinal;
            document.getElementById("input-grilla-preview").value = stringFinal;
        }

        function limpiarCampoTextoManual() {
            if(itemSeleccionadoIndex === null) return;
            document.getElementById("form-input-texto").value = "";
            pedidoActivo[itemSeleccionadoIndex].nota_manual = "";
            campoFocoActivo = "form-input-texto";
            construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
        }

        function borrarObservacionPlato() {
            if(itemSeleccionadoIndex === null) return;
            pedidoActivo[itemSeleccionadoIndex].orden_servicio = "";
            pedidoActivo[itemSeleccionadoIndex].obs_predefinida = "";
            pedidoActivo[itemSeleccionadoIndex].nota_manual = "";
            pedidoActivo[itemSeleccionadoIndex].posicion = 0;
            pedidoActivo[itemSeleccionadoIndex].precio_suplemento = 0;
            
            seleccionarPlato(itemSeleccionadoIndex);
        }

        function guardarTodoElEstadoPlato() {
            if(itemSeleccionadoIndex === null) return;
            
            // Actualizar el ítem en la cuenta principal
            if(itemSeleccionadoIndex < cuentaMesaActual.length) {
                cuentaMesaActual[itemSeleccionadoIndex].obs_cocina = construirStringObservacionFinal(pedidoActivo[itemSeleccionadoIndex]);
            }
            
            alert("Observaciones de cocina guardadas correctamente.");
            actualizarTablaFactura();
        }

        function cerrarModuloCompleto() {
            ocultarTecladoObs();
            document.getElementById('pantalla-obs-real').style.display = 'none';
        }

        window.cambiarModulo = cambiarModulo;
        window.cerrarSesion = cerrarSesion;
        window.irAEmpleados = irAEmpleados;
        window.irASalones = irASalones;
        window.cerrarPantallaCobroModal = cerrarPantallaCobroModal;
        window.cerrarPantallaModificar = cerrarPantallaModificar;
        window.volverTrasCambioEmpleado = volverTrasCambioEmpleado;
        window.cerrarOverlaysActivos = cerrarOverlaysActivos;
        window.abrirModuloReportes = abrirModuloReportes;
        window.cerrarModuloReportes = cerrarModuloReportes;
        window.cargarReporteResumen = cargarReporteResumen;
        window.cargarReporteActivo = cargarReporteActivo;
        window.cambiarTabReporte = cambiarTabReporte;
        window.abrirModalGastos = abrirModalGastos;
        window.cerrarModalGastos = cerrarModalGastos;
        window.registrarGasto = registrarGasto;