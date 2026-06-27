/**
 * Créditos y apartados — UI Sanmy Restaurante (contado vs crédito separado)
 */
(function () {
  let modoCobroRest = 'contado';
  let filtroCreditos = 'all';
  let clientesRest = [];
  let creditoAbonoId = null;
  let creditoAbonoSaldo = 0;
  let metodoCreditoRest = 'efectivo';

  function fc(n) {
    if (typeof window.formatearColones === 'function') {
      return window.formatearColones(n);
    }
    return '₡' + Number(n || 0).toLocaleString('es-CR', { minimumFractionDigits: 2 });
  }

  function parseNum(v) {
    if (typeof window.parseMontoPago === 'function') return window.parseMontoPago(v);
    const s = String(v || '').replace(/[^\d.,]/g, '').replace(',', '.');
    return parseFloat(s) || 0;
  }

  function fechaHoy() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function injectStyles() {
    if (document.getElementById('sanmy-creditos-styles')) return;
    const st = document.createElement('style');
    st.id = 'sanmy-creditos-styles';
    st.textContent =
      '.modo-cobro-rest { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }' +
      '.btn-modo-rest { border:2px solid #e2e8f0; background:#f8fafc; padding:8px; border-radius:8px; font-weight:800; font-size:12px; cursor:pointer; }' +
      '.btn-modo-rest.active.contado { border-color:#16a34a; background:#dcfce7; color:#166534; }' +
      '.btn-modo-rest.active.credito { border-color:#7c3aed; background:#ede9fe; color:#5b21b6; }' +
      '.btn-credito-rest { background:linear-gradient(135deg,#7c3aed,#8b5cf6); color:#fff; border:none; }' +
      '.btn-apartado-rest { background:linear-gradient(135deg,#ea580c,#f97316); color:#fff; border:none; }' +
      '.btn-creditos-header { background:#fff7ed; border:2px solid #fdba74; padding:6px 12px; border-radius:8px; font-weight:700; cursor:pointer; font-size:13px; }' +
      '.sanmy-modal-overlay { display:none; position:fixed; inset:0; background:rgba(0,0,0,.55); z-index:12000; align-items:center; justify-content:center; padding:16px; }' +
      '.sanmy-modal-overlay.activa { display:flex; }' +
      '.sanmy-modal-box { background:#fff; border-radius:16px; width:min(720px,100%); max-height:90dvh; overflow:auto; padding:20px; box-shadow:0 20px 50px rgba(0,0,0,.3); }' +
      '.sanmy-modal-box h3 { margin:0 0 12px; color:#1e3a5f; }' +
      '.sanmy-cred-tabs { display:flex; gap:6px; margin-bottom:12px; flex-wrap:wrap; }' +
      '.sanmy-cred-tabs button { border:2px solid #e2e8f0; background:#f8fafc; padding:8px 12px; border-radius:8px; font-weight:700; cursor:pointer; }' +
      '.sanmy-cred-tabs button.active { border-color:#fdba74; background:#fff7ed; }' +
      '.badge-tipo-rest { display:inline-block; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; }' +
      '.badge-tipo-rest.apartado { background:#ffedd5; color:#c2410c; }' +
      '.badge-tipo-rest.credito { background:#ede9fe; color:#6d28d9; }';
    document.head.appendChild(st);
  }

  function injectModals() {
    if (document.getElementById('modal-credito-rest')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML =
      '<div id="modal-credito-rest" class="sanmy-modal-overlay" onclick="if(event.target===this)SanmyCreditos.cerrarModalCredito()">' +
      '<div class="sanmy-modal-box" style="max-width:420px" onclick="event.stopPropagation()">' +
      '<h3 id="titulo-modal-credito-rest">📝 Registrar crédito</h3>' +
      '<p style="color:#64748b;font-size:13px;margin-bottom:12px">Cliente paga después. Abono inicial opcional.</p>' +
      '<div class="modal-field"><label>Cliente *</label><select id="select-cliente-credito-rest"></select></div>' +
      '<div style="margin:8px 0;font-weight:700">Total: <span id="credito-rest-total">₡0</span></div>' +
      '<div class="modal-field"><label>Abono inicial (₡)</label><input type="text" id="input-abono-credito-rest" placeholder="0 si no paga hoy" oninput="SanmyCreditos.actualizarSaldoPreview()"></div>' +
      '<div style="margin:8px 0">Saldo pendiente: <strong id="credito-rest-saldo">₡0</strong></div>' +
      '<div class="modal-field"><label>Fecha límite (opcional)</label><input type="date" id="input-vence-credito-rest"></div>' +
      '<div style="display:flex;gap:8px;margin-top:16px">' +
      '<button type="button" class="btn-cancelar" style="flex:1;padding:12px" onclick="SanmyCreditos.cerrarModalCredito()">Cancelar</button>' +
      '<button type="button" id="btn-confirmar-credito-rest" style="flex:1;padding:12px;border:none;border-radius:8px;font-weight:700;color:#fff;background:#7c3aed" onclick="SanmyCreditos.confirmarCredito()">Confirmar</button>' +
      '</div></div></div>' +
      '<div id="modal-creditos-pendientes" class="sanmy-modal-overlay" onclick="if(event.target===this)SanmyCreditos.cerrarListaCreditos()">' +
      '<div class="sanmy-modal-box" onclick="event.stopPropagation()">' +
      '<h3>📋 Créditos y apartados pendientes</h3>' +
      '<div class="sanmy-cred-tabs">' +
      '<button type="button" class="active" id="tab-cred-all" onclick="SanmyCreditos.filtrarCreditos(\'all\')">Todos</button>' +
      '<button type="button" id="tab-cred-apartado" onclick="SanmyCreditos.filtrarCreditos(\'apartado\')">📦 Apartados</button>' +
      '<button type="button" id="tab-cred-credito" onclick="SanmyCreditos.filtrarCreditos(\'credito\')">📝 Créditos</button>' +
      '</div>' +
      '<table class="invoice-table" style="width:100%;font-size:13px"><thead><tr>' +
      '<th>Tipo</th><th>Cliente</th><th>Mesa</th><th>Total</th><th>Saldo</th><th></th></tr></thead>' +
      '<tbody id="tbody-creditos-pendientes"></tbody></table>' +
      '<button type="button" style="width:100%;margin-top:16px;padding:12px" onclick="SanmyCreditos.cerrarListaCreditos()">Cerrar</button>' +
      '</div></div>' +
      '<div id="modal-abono-credito-rest" class="sanmy-modal-overlay" onclick="if(event.target===this)SanmyCreditos.cerrarAbono()">' +
      '<div class="sanmy-modal-box" style="max-width:420px" onclick="event.stopPropagation()">' +
      '<h3>💰 Registrar abono</h3>' +
      '<p id="abono-credito-cliente" style="font-weight:700"></p>' +
      '<p id="abono-credito-info" style="color:#64748b;font-size:13px"></p>' +
      '<div style="margin:12px 0">Saldo: <strong id="abono-credito-saldo">₡0</strong></div>' +
      '<div class="modal-field"><label>Abono (₡)</label><input type="text" id="input-abono-credito-pend"></div>' +
      '<div style="display:flex;gap:8px;margin-top:16px">' +
      '<button type="button" style="flex:1;padding:12px" onclick="SanmyCreditos.cerrarAbono()">Cancelar</button>' +
      '<button type="button" style="flex:1;padding:12px;border:none;border-radius:8px;font-weight:700;color:#fff;background:#ea580c" onclick="SanmyCreditos.confirmarAbono()">Registrar abono</button>' +
      '</div></div></div>';
    document.body.appendChild(wrap);
  }

  function setModoCobroRest(modo) {
    modoCobroRest = modo;
    const btnContado = document.getElementById('btn-modo-contado-rest');
    const btnCredito = document.getElementById('btn-modo-credito-rest');
    const btnCobrar = document.getElementById('btn-cobrar-cuenta');
    const btnApartado = document.getElementById('btn-apartado-rest');
    const btnCreditoAct = document.getElementById('btn-credito-rest');
    if (btnContado) btnContado.classList.toggle('active', modo === 'contado');
    if (btnCredito) btnCredito.classList.toggle('active', modo === 'credito');
    if (btnCobrar) btnCobrar.style.display = modo === 'contado' ? '' : 'none';
    if (btnApartado) btnApartado.style.display = modo === 'credito' ? '' : 'none';
    if (btnCreditoAct) btnCreditoAct.style.display = modo === 'credito' ? '' : 'none';
  }

  async function cargarClientes() {
    if (!window.SanmyAPI) return;
    try {
      clientesRest = await SanmyAPI.getClientes();
    } catch (e) {
      clientesRest = [];
    }
  }

  function poblarSelectClientes() {
    const sel = document.getElementById('select-cliente-credito-rest');
    if (!sel) return;
    sel.innerHTML = '';
    clientesRest.forEach(function (c) {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.nombre;
      sel.appendChild(opt);
    });
  }

  let tipoCreditoModal = 'credito';

  function abrirModalCredito(tipo) {
    tipoCreditoModal = tipo === 'apartado' ? 'apartado' : 'credito';
    const total = window.totalNumericoActual || 0;
    document.getElementById('titulo-modal-credito-rest').textContent =
      tipoCreditoModal === 'apartado' ? '📦 Registrar apartado' : '📝 Registrar crédito';
    document.getElementById('credito-rest-total').textContent = fc(total);
    document.getElementById('input-abono-credito-rest').value = '';
    document.getElementById('input-vence-credito-rest').value = '';
    document.getElementById('btn-confirmar-credito-rest').textContent =
      tipoCreditoModal === 'apartado' ? 'Confirmar apartado' : 'Confirmar crédito';
    poblarSelectClientes();
    actualizarSaldoPreview();
    document.getElementById('modal-credito-rest').classList.add('activa');
  }

  function cerrarModalCredito() {
    document.getElementById('modal-credito-rest').classList.remove('activa');
  }

  function actualizarSaldoPreview() {
    const total = window.totalNumericoActual || 0;
    const abono = parseNum(document.getElementById('input-abono-credito-rest').value);
    const saldo = Math.max(0, Math.round((total - abono) * 100) / 100);
    document.getElementById('credito-rest-saldo').textContent = fc(saldo);
  }

  async function confirmarCredito() {
    if (!window.comandaIdActiva || !window.usuarioIdActivo) {
      alert('No hay comanda activa o usuario.');
      return;
    }
    const clienteId = parseInt(document.getElementById('select-cliente-credito-rest').value, 10);
    const abono = parseNum(document.getElementById('input-abono-credito-rest').value);
    const metodoMap = { Efectivo: 'efectivo', Tarjeta: 'tarjeta', SINPE: 'sinpe' };
    const metodo =
      metodoMap[window.metodoPagoSeleccionado] || metodoCreditoRest || 'efectivo';
    try {
      const res = await SanmyAPI.creditoComanda(window.comandaIdActiva, {
        tipo_venta: tipoCreditoModal,
        cliente_id: clienteId,
        monto_abono: abono,
        metodo_pago: metodo,
        subcuenta: window.subcuentaActiva || 1,
        usuario_id: window.usuarioIdActivo,
        fecha_vencimiento: document.getElementById('input-vence-credito-rest').value
      });
      cerrarModalCredito();
      alert(
        (tipoCreditoModal === 'apartado' ? 'Apartado' : 'Crédito') +
          ' registrado.\nAbono: ' + fc(res.cuenta.monto_pagado) +
          '\nSaldo pendiente: ' + fc(res.cuenta.saldo_pendiente)
      );
      window.cuentaMesaActual = [];
      window.comandaIdActiva = null;
      if (typeof window.actualizarTablaFactura === 'function') window.actualizarTablaFactura();
      if (res.mesa_cerrada) {
        if (window.modoVentaExpres && typeof window.irAModuloExpres === 'function') {
          window.irAModuloExpres();
        } else if (typeof window.cambiarModulo === 'function') {
          window.cambiarModulo('salones', document.getElementById('btn-nav-salones'));
          if (window.salonIdActivo && typeof window.cargarZonasMesas === 'function') {
            window.cargarZonasMesas(window.salonActivo, window.salonIdActivo);
          }
        }
      } else if (typeof window.refrescarComandaActiva === 'function') {
        await window.refrescarComandaActiva();
      }
      actualizarResumenCreditosHeader();
    } catch (e) {
      alert(e.message || 'Error al registrar');
    }
  }

  function labelTipo(tipo) {
    if (tipo === 'apartado') {
      return '<span class="badge-tipo-rest apartado">Apartado</span>';
    }
    return '<span class="badge-tipo-rest credito">Crédito</span>';
  }

  async function refrescarListaCreditos() {
    const rows = await SanmyAPI.getCreditosPendientes(filtroCreditos);
    const tbody = document.getElementById('tbody-creditos-pendientes');
    if (!tbody) return;
    tbody.innerHTML = '';
    rows.forEach(function (r) {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + labelTipo(r.tipo_venta) + '</td>' +
        '<td>' + (r.cliente_nombre || '—') + '</td>' +
        '<td>' + (r.salon_nombre || '') + ' Mesa ' + (r.mesa_numero || '—') + '</td>' +
        '<td>' + fc(r.total) + '</td>' +
        '<td><strong>' + fc(r.saldo_pendiente) + '</strong></td>' +
        '<td><button type="button" onclick="SanmyCreditos.abrirAbono(' +
        r.id + ',' + r.saldo_pendiente + ',\'' +
        String(r.cliente_nombre || '').replace(/'/g, "\\'") + '\',\'' +
        r.tipo_venta + '\')">💰 Abono</button></td>';
      tbody.appendChild(tr);
    });
  }

  async function mostrarListaCreditos() {
    await refrescarListaCreditos();
    document.getElementById('modal-creditos-pendientes').classList.add('activa');
  }

  function cerrarListaCreditos() {
    document.getElementById('modal-creditos-pendientes').classList.remove('activa');
  }

  function filtrarCreditos(tipo) {
    filtroCreditos = tipo;
    document.getElementById('tab-cred-all').classList.toggle('active', tipo === 'all');
    document.getElementById('tab-cred-apartado').classList.toggle('active', tipo === 'apartado');
    document.getElementById('tab-cred-credito').classList.toggle('active', tipo === 'credito');
    refrescarListaCreditos();
  }

  function abrirAbono(id, saldo, cliente, tipo) {
    creditoAbonoId = id;
    creditoAbonoSaldo = saldo;
    document.getElementById('abono-credito-cliente').textContent = 'Cliente: ' + cliente;
    document.getElementById('abono-credito-info').textContent =
      (tipo === 'apartado' ? 'Apartado' : 'Crédito') + ' — saldo pendiente';
    document.getElementById('abono-credito-saldo').textContent = fc(saldo);
    document.getElementById('input-abono-credito-pend').value = saldo.toLocaleString('es-CR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    document.getElementById('modal-abono-credito-rest').classList.add('activa');
  }

  function cerrarAbono() {
    creditoAbonoId = null;
    document.getElementById('modal-abono-credito-rest').classList.remove('activa');
  }

  async function confirmarAbono() {
    if (!creditoAbonoId) return;
    const monto = parseNum(document.getElementById('input-abono-credito-pend').value);
    if (monto <= 0) {
      alert('Indique el monto del abono.');
      return;
    }
    if (monto > creditoAbonoSaldo) {
      alert('El abono no puede ser mayor al saldo.');
      return;
    }
    const metodoMap = { Efectivo: 'efectivo', Tarjeta: 'tarjeta', SINPE: 'sinpe' };
    try {
      const res = await SanmyAPI.abonarCredito(creditoAbonoId, {
        monto: monto,
        metodo_pago: metodoMap[window.metodoPagoSeleccionado] || 'efectivo',
        usuario_id: window.usuarioIdActivo
      });
      cerrarAbono();
      alert(
        'Abono registrado: ' + fc(monto) +
          (res.cuenta.estado === 'saldada' ? '\n✅ Cuenta saldada.' : '\nSaldo: ' + fc(res.cuenta.saldo_pendiente))
      );
      if (res.cuenta.estado === 'saldada') cerrarListaCreditos();
      else await refrescarListaCreditos();
      actualizarResumenCreditosHeader();
    } catch (e) {
      alert(e.message || 'Error al abonar');
    }
  }

  async function actualizarResumenCreditosHeader() {
    const el = document.getElementById('lbl-resumen-creditos-rest');
    if (!el || !window.SanmyAPI) return;
    try {
      const r = await SanmyAPI.getCreditosResumenHoy();
      el.textContent =
        'Contado hoy: ' + fc(r.cobrado_contado_hoy) +
        ' · Abonos: ' + fc(r.cobrado_creditos_hoy) +
        ' · Pend: ' + fc(r.saldo_total_creditos);
    } catch (e) {
      el.textContent = '';
    }
  }

  function wireBillingUI() {
    const actions = document.querySelector('.billing-actions');
    if (!actions || document.getElementById('btn-modo-contado-rest')) return;

    const modo = document.createElement('div');
    modo.className = 'modo-cobro-rest';
    modo.innerHTML =
      '<button type="button" class="btn-modo-rest contado active" id="btn-modo-contado-rest" onclick="SanmyCreditos.setModo(\'contado\')">💵 Contado</button>' +
      '<button type="button" class="btn-modo-rest credito" id="btn-modo-credito-rest" onclick="SanmyCreditos.setModo(\'credito\')">📋 Crédito / Apartado</button>';
    actions.parentNode.insertBefore(modo, actions);

    const btnApartado = document.createElement('button');
    btnApartado.type = 'button';
    btnApartado.className = 'action-btn btn-apartado-rest';
    btnApartado.id = 'btn-apartado-rest';
    btnApartado.style.display = 'none';
    btnApartado.textContent = '📦 Apartado';
    btnApartado.onclick = function () { abrirModalCredito('apartado'); };

    const btnCredito = document.createElement('button');
    btnCredito.type = 'button';
    btnCredito.className = 'action-btn btn-credito-rest';
    btnCredito.id = 'btn-credito-rest';
    btnCredito.style.display = 'none';
    btnCredito.textContent = '📝 Crédito';
    btnCredito.onclick = function () { abrirModalCredito('credito'); };

    actions.appendChild(btnApartado);
    actions.appendChild(btnCredito);
    actions.style.gridTemplateColumns = 'repeat(3, 1fr)';
  }

  function wireSalonHeader() {
    const acciones = document.querySelector('.salon-header-acciones');
    if (!acciones || document.getElementById('btn-creditos-rest')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-creditos-header';
    btn.id = 'btn-creditos-rest';
    btn.title = 'Créditos y apartados';
    btn.textContent = '📋 Créditos';
    btn.onclick = function () { mostrarListaCreditos(); };
    acciones.insertBefore(btn, acciones.firstChild);

    const lbl = document.createElement('span');
    lbl.id = 'lbl-resumen-creditos-rest';
    lbl.style.cssText = 'font-size:12px;color:#64748b;margin-right:8px';
    const parent = acciones.parentElement;
    if (parent) parent.insertBefore(lbl, acciones);
  }

  function init() {
    injectStyles();
    injectModals();
    wireBillingUI();
    wireSalonHeader();
    cargarClientes();
    actualizarResumenCreditosHeader();
    setInterval(actualizarResumenCreditosHeader, 120000);
  }

  window.SanmyCreditos = {
    setModo: setModoCobroRest,
    abrirModalCredito: abrirModalCredito,
    cerrarModalCredito: cerrarModalCredito,
    actualizarSaldoPreview: actualizarSaldoPreview,
    confirmarCredito: confirmarCredito,
    mostrarListaCreditos: mostrarListaCreditos,
    cerrarListaCreditos: cerrarListaCreditos,
    filtrarCreditos: filtrarCreditos,
    abrirAbono: abrirAbono,
    cerrarAbono: cerrarAbono,
    confirmarAbono: confirmarAbono
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
