// Datos de productos organizados por familias
const productos = {
    todos: [
        { id: 1, nombre: 'Coca Cola', precio: 1200, icono: '🥤', familia: 'bebidas' },
        { id: 2, nombre: 'Agua', precio: 800, icono: '💧', familia: 'bebidas' },
        { id: 3, nombre: 'Hamburguesa', precio: 4500, icono: '🍔', familia: 'comidas' },
        { id: 4, nombre: 'Pizza', precio: 5500, icono: '🍕', familia: 'comidas' },
        { id: 5, nombre: 'Pastel', precio: 2500, icono: '🍰', familia: 'postres' },
        { id: 6, nombre: 'Helado', precio: 1800, icono: '🍦', familia: 'postres' },
        { id: 7, nombre: 'Ensalada', precio: 3200, icono: '🥗', familia: 'entradas' },
        { id: 8, nombre: 'Sopa', precio: 2800, icono: '🍲', familia: 'entradas' },
        { id: 9, nombre: 'Cerveza', precio: 2000, icono: '🍺', familia: 'bebidas' },
        { id: 10, nombre: 'Café', precio: 1000, icono: '☕', familia: 'bebidas' },
    ],
    bebidas: [
        { id: 1, nombre: 'Coca Cola', precio: 1200, icono: '🥤', familia: 'bebidas' },
        { id: 2, nombre: 'Agua', precio: 800, icono: '💧', familia: 'bebidas' },
        { id: 9, nombre: 'Cerveza', precio: 2000, icono: '🍺', familia: 'bebidas' },
        { id: 10, nombre: 'Café', precio: 1000, icono: '☕', familia: 'bebidas' },
    ],
    comidas: [
        { id: 3, nombre: 'Hamburguesa', precio: 4500, icono: '🍔', familia: 'comidas' },
        { id: 4, nombre: 'Pizza', precio: 5500, icono: '🍕', familia: 'comidas' },
    ],
    postres: [
        { id: 5, nombre: 'Pastel', precio: 2500, icono: '🍰', familia: 'postres' },
        { id: 6, nombre: 'Helado', precio: 1800, icono: '🍦', familia: 'postres' },
    ],
    entradas: [
        { id: 7, nombre: 'Ensalada', precio: 3200, icono: '🥗', familia: 'entradas' },
        { id: 8, nombre: 'Sopa', precio: 2800, icono: '🍲', familia: 'entradas' },
    ]
};

// Datos de mesas
const mesas = [
    { id: 1, numero: 1, estado: 'libre', clientes: 0, tiempo: 0 },
    { id: 2, numero: 2, estado: 'ocupada', clientes: 4, tiempo: 45 },
    { id: 3, numero: 3, estado: 'libre', clientes: 0, tiempo: 0 },
    { id: 4, numero: 4, estado: 'reservada', clientes: 0, tiempo: 0 },
    { id: 5, numero: 5, estado: 'ocupada', clientes: 2, tiempo: 30 },
    { id: 6, numero: 6, estado: 'libre', clientes: 0, tiempo: 0 },
    { id: 7, numero: 7, estado: 'libre', clientes: 0, tiempo: 0 },
    { id: 8, numero: 8, estado: 'cuenta', clientes: 3, tiempo: 60 },
];

// Estado del TPV
let mesaActual = null;
let comandaActual = [];
let familiaActual = 'todos';

// Inicializar el sistema
document.addEventListener('DOMContentLoaded', function() {
    actualizarFechaHora();
    setInterval(actualizarFechaHora, 1000);
    cargarProductos('todos');
    cargarMesas();
    configurarEventos();
});

// Actualizar fecha y hora
function actualizarFechaHora() {
    const ahora = new Date();
    const opcionesFecha = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
    const fecha = ahora.toLocaleDateString('es-ES', opcionesFecha);
    const hora = ahora.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    
    document.getElementById('fecha-actual').textContent = fecha;
    document.getElementById('hora-actual').textContent = hora;
}

// Configurar eventos
function configurarEventos() {
    // Pestañas de familias
    document.querySelectorAll('.familia-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.familia-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            const familia = this.dataset.familia;
            cargarProductos(familia);
        });
    });

    // Pestañas de gestión
    document.querySelectorAll('.gestion-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.gestion-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.gestion-panel').forEach(p => p.classList.remove('active'));
            this.classList.add('active');
            const tabName = this.dataset.tab;
            document.getElementById(`panel-${tabName}`).classList.add('active');
        });
    });

    // Búsqueda de productos
    document.getElementById('search-producto').addEventListener('input', function() {
        const termino = this.value.toLowerCase();
        filtrarProductos(termino);
    });
}

// Cargar productos
function cargarProductos(familia) {
    familiaActual = familia;
    const grid = document.getElementById('productos-grid');
    grid.innerHTML = '';
    
    const productosFamilia = productos[familia] || productos.todos;
    
    productosFamilia.forEach(producto => {
        const card = crearProductoCard(producto);
        grid.appendChild(card);
    });
}

// Crear tarjeta de producto
function crearProductoCard(producto) {
    const div = document.createElement('div');
    div.className = 'producto-card';
    div.innerHTML = `
        <div class="producto-icon">${producto.icono}</div>
        <div class="producto-nombre">${producto.nombre}</div>
        <div class="producto-precio">₡${producto.precio.toLocaleString('es-CR')}</div>
    `;
    
    div.addEventListener('click', () => agregarProductoComanda(producto));
    
    return div;
}

// Filtrar productos
function filtrarProductos(termino) {
    const grid = document.getElementById('productos-grid');
    grid.innerHTML = '';
    
    const productosFiltrados = productos[familiaActual]?.filter(p => 
        p.nombre.toLowerCase().includes(termino)
    ) || productos.todos.filter(p => p.nombre.toLowerCase().includes(termino));
    
    productosFiltrados.forEach(producto => {
        const card = crearProductoCard(producto);
        grid.appendChild(card);
    });
}

// Cargar mesas
function cargarMesas() {
    const grid = document.getElementById('mesas-grid');
    grid.innerHTML = '';
    
    mesas.forEach(mesa => {
        const miniMesa = document.createElement('div');
        miniMesa.className = `mesa-mini ${mesa.estado}`;
        miniMesa.textContent = mesa.numero;
        miniMesa.addEventListener('click', () => seleccionarMesa(mesa));
        grid.appendChild(miniMesa);
    });
}

// Seleccionar mesa
function seleccionarMesa(mesa) {
    mesaActual = mesa;
    
    // Actualizar visualmente
    document.querySelectorAll('.mesa-mini').forEach(el => el.classList.remove('selected'));
    event.target.classList.add('selected');
    
    // Actualizar información
    document.getElementById('mesa-actual-num').textContent = mesa.numero;
    document.getElementById('mesa-actual-estado').textContent = traducirEstado(mesa.estado);
    document.getElementById('comanda-mesa').textContent = mesa.numero;
    document.getElementById('comanda-clientes') = mesa.clientes;
    document.getElementById('comanda-tiempo').textContent = mesa.tiempo > 0 ? formatearTiempo(mesa.tiempo) : '-';
    
    // Cargar comanda existente si hay
    if (mesa.estado === 'ocupada' || mesa.estado === 'cuenta') {
        cargarComandaMesa(mesa.id);
    }
}

// Traducir estado
function traducirEstado(estado) {
    const estados = {
        'libre': '🟢 Libre',
        'ocupada': '🔴 Ocupada',
        'reservada': '🟡 Reservada',
        'cuenta': '🟠 Cuenta'
    };
    return estados[estado] || estado;
}

// Formatear tiempo
function formatearTiempo(minutos) {
    if (minutos < 60) {
        return `${minutos}m`;
    }
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    return mins > 0 ? `${horas}h ${mins}m` : `${horas}h`;
}

// Agregar producto a la comanda
function agregarProductoComanda(producto) {
    if (!mesaActual) {
        alert('⚠️ Selecciona una mesa primero');
        return;
    }
    
    if (mesaActual.estado === 'reservada') {
        alert('⚠️ Esta mesa está reservada');
        return;
    }
    
    // Actualizar estado de la mesa si está libre
    if (mesaActual.estado === 'libre') {
        const numClientes = prompt('¿Cuántos clientes?', '2');
        if (numClientes && numClientes >= 1) {
            mesaActual.estado = 'ocupada';
            mesaActual.clientes = parseInt(numClientes);
            mesaActual.tiempo = 0;
            actualizarMesaVisual(mesaActual);
        } else {
            return;
        }
    }
    
    // Verificar si el producto ya está en la comanda
    const existe = comandaActual.find(item => item.id === producto.id);
    if (existe) {
        existe.cantidad++;
    } else {
        comandaActual.push({
            ...producto,
            cantidad: 1
        });
    }
    
    actualizarComanda();
}

// Actualizar comanda visualmente
function actualizarComanda() {
    const container = document.getElementById('comanda-items');
    
    if (comandaActual.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span>📋</span>
                <p>Selecciona una mesa y agrega productos</p>
            </div>
        `;
    } else {
        container.innerHTML = '';
        comandaActual.forEach((item, index) => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'comanda-item';
            itemDiv.innerHTML = `
                <div class="item-info">
                    <div class="item-nombre">${item.icono} ${item.nombre}</div>
                    <div class="item-cantidad">Cantidad: ${item.cantidad}</div>
                </div>
                <div class="item-precio">₡${(item.precio * item.cantidad).toLocaleString('es-CR')}</div>
                <button class="item-eliminar" onclick="eliminarItem(${index})">❌</button>
            `;
            container.appendChild(itemDiv);
        });
    }
    
    calcularTotales();
}

// Eliminar item de la comanda
function eliminarItem(index) {
    comandaActual.splice(index, 1);
    actualizarComanda();
}

// Calcular totales
function calcularTotales() {
    const subtotal = comandaActual.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
    const iva = subtotal * 0.13;
    const total = subtotal + iva;
    
    document.getElementById('subtotal').textContent = `₡${subtotal.toLocaleString('es-CR')}`;
    document.getElementById('iva').textContent = `₡${iva.toLocaleString('es-CR')}`;
    document.getElementById('total-comanda').textContent = `₡${total.toLocaleString('es-CR')}`;
    document.getElementById('total-general').textContent = `₡${total.toLocaleString('es-CR')}`;
}

// Actualizar visualmente la mesa
function actualizarMesaVisual(mesa) {
    document.getElementById('mesa-actual-estado').textContent = traducirEstado(mesa.estado);
    document.getElementById('comanda-clientes').textContent = mesa.clientes;
    cargarMesas(); // Recargar para mostrar el estado actualizado
}

// Acciones del TPV
function nuevaComanda() {
    comandaActual = [];
    mesaActual = null;
    document.getElementById('mesa-actual-num').textContent = '-';
    document.getElementById('mesa-actual-estado').textContent = 'Sin seleccionar';
    document.getElementById('comanda-mesa').textContent = '-';
    document.getElementById('comanda-clientes').textContent = '-';
    document.getElementById('comanda-tiempo').textContent = '-';
    actualizarComanda();
    
    // Limpiar selección visual
    document.querySelectorAll('.mesa-mini').forEach(el => el.classList.remove('selected'));
}

function abrirMesa() {
    if (!mesaActual) {
        alert('⚠️ Selecciona una mesa primero');
        return;
    }
    
    if (mesaActual.estado === 'libre') {
        const numClientes = prompt('¿Cuántos clientes?', '2');
        if (numClientes && numClientes >= 1) {
            mesaActual.estado = 'ocupada';
            mesaActual.clientes = parseInt(numClientes);
            mesaActual.tiempo = 0;
            actualizarMesaVisual(mesaActual);
        }
    } else {
        alert('⚠️ La mesa ya está abierta');
    }
}

function cerrarMesa() {
    if (!mesaActual || !mesaActual) {
        alert('⚠️ Selecciona una mesa primero');
        return;
    }
    
    const total = document.getElementById('total-comanda').textContent;
    if (confirm(`¿Cerrar cuenta de la mesa ${mesaActual.numero}?\nTotal: ${total}`)) {
        // Simular cobro
        alert(`✅ Cuenta cerrada\nTotal: ${total}`);
        
        // Liberar mesa
        mesaActual.estado = 'libre';
        mesaActual.clientes = 0;
        mesaActual.tiempo = 0;
        comandaActual = [];
        
        actualizarMesaVisual(mesaActual);
        actualizarComanda();
        nuevaComanda();
    }
}

function enviarCocina() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ Agrega productos a la comanda primero');
        return;
    }
    
    const observaciones = document.getElementById('observaciones-cocina').value;
    alert(`👨‍🍳 Enviando a cocina:\n\nMesa: ${mesaActual.numero}\nProductos: ${comandaActual.length}\nObservaciones: ${observaciones}\n\n✅ Pedido enviado a cocina`);
}

function cobrar() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ No hay productos para cobrar');
        return;
    }
    
    const total = document.getElementById('total-comanda').textContent;
    alert(`💳 Cobrando:\nTotal: ${total}\n\nMétodos de pago:\n💵 Efectivo\n💳 Tarjeta\n💰+💳 Mixto`);
}

function dividirCuenta() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ No hay productos para dividir');
        return;
    }
    
    const numPersonas = prompt('¿Entre cuántas personas dividir?', mesaActual.clientes);
    if (numPersonas && numPersonas > 0) {
        const total = comandaActual.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
        const porPersona = total / parseInt(numPersonas);
        alert(`➗ División de cuenta:\n\nTotal: ₡${total.toLocaleString('es-CR')}\nPersonas: ${numPersonas}\nCada persona paga: ₡${porPersona.toLocaleString('es-CR')}`);
    }
}

function unirMesas() {
    alert('🔗 Función para unir cuentas de múltiples mesas\n\nSelecciona las mesas que deseas unir');
}

// Acciones rápidas
function cambiarMesa() {
    alert('🔄 Cambiar productos a otra mesa');
}

function transferirMesa() {
    alert('➡️ Transferir cuenta a otro mesero');
}

function reservarMesa() {
    if (!mesaActual) {
        alert('⚠️ Selecciona una mesa primero');
        return;
    }
    
    if (mesaActual.estado === 'libre') {
        mesaActual.estado = 'reservada';
        actualizarMesaVisual(mesaActual);
        alert(`📅 Mesa ${mesaActual.numero} reservada`);
    } else {
        alert('⚠️ La mesa no está disponible');
    }
}

function liberarMesa() {
    if (!mesaActual) {
        alert('⚠️ Selecciona una mesa primero');
        return;
    }
    
    if (confirm(`¿Liberar la mesa ${mesaActual.numero}?`)) {
        mesaActual.estado = 'libre';
        mesaActual.clientes = 0;
        mesaActual.tiempo = 0;
        comandaActual = [];
        
        actualizarMesaVisual(mesaActual);
        actualizarComanda();
    }
}

function cobroEfectivo() {
    const total = document.getElementById('total-comanda').textContent;
    alert(`💵 Cobro en efectivo:\nTotal: ${total}`);
}

function cobroTarjeta() {
    const total = document.getElementById('total-comanda').textContent;
    alert(`💳 Cobro con tarjeta:\nTotal: ${total}\n\nProcesando tarjeta...`);
}

function cobroMixto() {
    alert(`💰+💳 Cobro mixto:\nEfectivo: ₡____\nTarjeta: ₡____`);
}

function cobroCortesia() {
    alert(`🎁 Cortesía:\n\nAutorizar descuento del 100%`);
}

function imprimirComanda() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ No hay comanda para imprimir');
        return;
    }
    
    alert(`🖨️ Imprimiendo comanda:\nMesa: ${mesaActual.numero}\nProductos: ${comandaActual.length}`);
}

function cancelarItem() {
    alert('❌ Selecciona un item para cancelar');
}

function modificarItem() {
    alert('✏️ Selecciona un item para modificar');
}

function descuento() {
    alert('🏷️ Aplicar descuento:\n\nPorcentaje: ____%\nMonto: ₡____');
}

function corteCaja() {
    alert(`📊 Corte de caja:\n\nVentas del día: ₡____\nTransacciones: ____`);
}

function abrirCajon() {
    alert('🔓 Abriendo cajón portamonedas...');
}

function sincronizar() {
    alert('🔄 Sincronizando con servidor...\n✅ Sincronización completada');
    document.getElementById('ultima-sync').textContent = 'Ahora mismo';
}

function configuracion() {
    alert('⚙️ Panel de configuración:\n\n• Usuarios\n• Salones\n• Productos\n• Impresoras\n• Sistema');
}

// Simular carga de comanda de mesa (placeholder)
function cargarComandaMesa(mesaId) {
    // Aquí cargarías la comanda real de la base de datos
    comandaActual = [];
    actualizarComanda();
}

// Simular paso del tiempo
setInterval(() => {
    mesas.forEach(mesa => {
        if (mesa.estado === 'ocupada' || mesa.estado === 'cuenta') {
            mesa.tiempo++;
            
            if (mesaActual && mesaActual.id === mesa.id) {
                document.getElementById('comanda-tiempo').textContent = formatearTiempo(mesa.tiempo);
            }
        }
    });
}, 60000);