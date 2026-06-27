// Datos del sistema
const empleados = [
    { id: 1, nombre: 'Carlos Rodríguez', rol: 'Mesero', avatar: '👨‍🍳' },
    { id: 2, nombre: 'María González', rol: 'Mesera', avatar: '👩‍🍳' },
    { id: 3, nombre: 'Juan Pérez', rol: 'Cocinero', avatar: '👨‍🍳' },
    { id: 4, nombre: 'Ana Martínez', rol: 'Mesera', avatar: '👩‍🍳' },
    { id: 5, nombre: 'Pedro López', rol: 'Mesero', avatar: '👨‍🍳' },
    { id: 6, nombre: 'Laura Sánchez', rol: 'Mesera', avatar: '👩‍🍳' },
];

console.log('Script cargado. Empleados disponibles:', empleados.length);

// Función simple para click en empleado (llamada desde HTML onclick)
function seleccionarEmpleadoClick(nombreEmpleado) {
    alert('Función llamada: ' + nombreEmpleado);
    console.log('Empleado seleccionado:', nombreEmpleado);
    
    // FASE 2: Ocultar pantalla de login, mostrar POS workspace
    const loginScreen = document.getElementById('login-screen');
    const posWorkspace = document.getElementById('main-pos-workspace');
    
    if (loginScreen && posWorkspace) {
        loginScreen.style.display = 'none';
        posWorkspace.style.display = 'block';
        console.log('Transición: Login oculto, POS visible');
    }
    
    // Programáticamente hacer click en tab "Salones"
    const salonesTab = document.querySelector('[data-section="salones"]');
    if (salonesTab) {
        setTimeout(() => {
            salonesTab.click();
            console.log('Click programático en tab Salones');
        }, 100);
    }
}

const salones = {
    salon1: { id: 'salon1', nombre: 'Salón Principal', icono: '🏛️' },
    salon2: { id: 'salon2', nombre: 'Terraza', icono: '☀️' },
    salon3: { id: 'salon3', nombre: 'Sala Privada', icono: '🎉' },
};

// Datos de mesas por salón
const mesasPorSalon = {
    salon1: [
        { id: 1, numero: 1, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 2, numero: 2, estado: 'ocupada', clientes: 4, tiempo: 45, total: 25000 },
        { id: 3, numero: 3, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 4, numero: 4, estado: 'reservada', clientes: 0, tiempo: 0, total: 0 },
        { id: 5, numero: 5, estado: 'ocupada', clientes: 2, tiempo: 30, total: 15000 },
        { id: 6, numero: 6, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 7, numero: 7, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 8, numero: 8, estado: 'cuenta', clientes: 3, tiempo: 60, total: 35000 },
        { id: 9, numero: 9, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 10, numero: 10, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 11, numero: 11, estado: 'ocupada', clientes: 6, tiempo: 25, total: 42000 },
        { id: 12, numero: 12, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    ],
    salon2: [
        { id: 13, numero: 13, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 14, numero: 14, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 15, numero: 15, estado: 'ocupada', clientes: 2, tiempo: 20, total: 12000 },
        { id: 16, numero: 16, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 17, numero: 17, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 18, numero: 18, estado: 'reservada', clientes: 0, tiempo: 0, total: 0 },
        { id: 19, numero: 19, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 20, numero: 20, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    ],
    salon3: [
        { id: 21, numero: 21, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 22, numero: 22, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
        { id: 23, numero: 23, estado: 'ocupada', clientes: 8, tiempo: 50, total: 55000 },
        { id: 24, numero: 24, estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    ],
    salon4: []
};

// Productos por familias
const productosPorFamilia = {
    todos: [
        { id: 1, nombre: 'Coca Cola', precio: 1200, icono: '🥤', familia: 'bebidas' },
        { id: 2, nombre: 'Agua', precio: 800, icono: '💧', familia: 'bebidas' },
        { id: 3, nombre: 'Cerveza', precio: 2000, icono: '🍺', familia: 'bebidas' },
        { id: 4, nombre: 'Café', precio: 1000, icono: '☕', familia: 'bebidas' },
        { id: 5, nombre: 'Ensalada César', precio: 3200, icono: '🥗', familia: 'entradas' },
        { id: 6, nombre: 'Bruschetta', precio: 2800, icono: '🍅', familia: 'entradas' },
        { id: 7, nombre: 'Sopa de Verduras', precio: 2500, icono: '🥣', familia: 'sopas' },
        { id: 8, nombre: 'Sopa de Pollo', precio: 3000, icono: '🍲', familia: 'sopas' },
        { id: 9, nombre: 'Crema de Champiñones', precio: 2800, icono: '🍄', familia: 'sopas' },
        { id: 10, nombre: 'Sopa Mariscos', precio: 4500, icono: '🦐', familia: 'sopas' },
        { id: 11, nombre: 'Hamburguesa', precio: 4500, icono: '🍔', familia: 'platos' },
        { id: 12, nombre: 'Pizza', precio: 5500, icono: '🍕', familia: 'platos' },
        { id: 13, nombre: 'Pasta', precio: 4000, icono: '🍝', familia: 'platos' },
        { id: 14, nombre: 'Bife', precio: 6500, icono: '🥩', familia: 'platos' },
        { id: 15, nombre: 'Pastel', precio: 2500, icono: '🍰', familia: 'postres' },
        { id: 16, nombre: 'Helado', precio: 1800, icono: '🍦', familia: 'postres' },
        { id: 17, nombre: 'Tiramisú', precio: 3000, icono: '🧁', familia: 'postres' },
    ],
    bebidas: [
        { id: 1, nombre: 'Coca Cola', precio: 1200, icono: '🥤', familia: 'bebidas' },
        { id: 2, nombre: 'Agua', precio: 800, icono: '💧', familia: 'bebidas' },
        { id: 3, nombre: 'Cerveza', precio: 2000, icono: '🍺', familia: 'bebidas' },
        { id: 4, nombre: 'Café', precio: 1000, icono: '☕', familia: 'bebidas' },
    ],
    entradas: [
        { id: 5, nombre: 'Ensalada César', precio: 3200, icono: '🥗', familia: 'entradas' },
        { id: 6, nombre: 'Bruschetta', precio: 2800, icono: '🍅', familia: 'entradas' },
    ],
    sopas: [
        { id: 7, nombre: 'Sopa de Verduras', precio: 2500, icono: '🥣', familia: 'sopas' },
        { id: 8, nombre: 'Sopa de Pollo', precio: 3000, icono: '🍲', familia: 'sopas' },
        { id: 9, nombre: 'Crema de Champiñones', precio: 2800, icono: '🍄', familia: 'sopas' },
        { id: 10, nombre: 'Sopa Mariscos', precio: 4500, icono: '🦐', familia: 'sopas' },
    ],
    platos: [
        { id: 11, nombre: 'Hamburguesa', precio: 4500, icono: '🍔', familia: 'platos' },
        { id: 12, nombre: 'Pizza', precio: 5500, icono: '🍕', familia: 'platos' },
        { id: 13, nombre: 'Pasta', precio: 4000, icono: '🍝', familia: 'platos' },
        { id: 14, nombre: 'Bife', precio: 6500, icono: '🥩', familia: 'platos' },
    ],
    postres: [
        { id: 15, nombre: 'Pastel', precio: 2500, icono: '🍰', familia: 'postres' },
        { id: 16, nombre: 'Helado', precio: 1800, icono: '🍦', familia: 'postres' },
        { id: 17, nombre: 'Tiramisú', precio: 3000, icono: '🧁', familia: 'postres' },
    ]
};

// Estado del sistema
let empleadoActual = null;
let salonActual = 'salon1';
let mesaActual = null;
let comandaActual = [];
let familiaActual = 'todos';

// Inicializar el sistema
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM cargado, inicializando sistema...');
    console.log('Datos de empleados:', empleados);
    console.log('Cantidad de empleados:', empleados.length);
    
    cargarEmpleados();
    configurarEventos();
    
    // Actualizar fecha y hora solo si existen los elementos (en el workspace POS)
    const fechaElement = document.getElementById('fecha-actual');
    const horaElement = document.getElementById('hora-actual');
    if (fechaElement && horaElement) {
        actualizarFechaHora();
        setInterval(actualizarFechaHora, 1000);
    }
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
    // Navegación principal
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const section = this.dataset.section;
            cambiarSeccion(section);
        });
    });

    // Tabs de salones
    document.querySelectorAll('.salon-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const salon = this.dataset.salon;
            cambiarSalon(salon);
        });
    });

    // Tabs de familias
    document.querySelectorAll('.familia-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const familia = this.dataset.familia;
            cambiarFamilia(familia);
        });
    });

    // Búsqueda de productos
    document.getElementById('search-productos').addEventListener('input', function() {
        const termino = this.value.toLowerCase();
        buscarProductos(termino);
    });
}

// Cambiar sección principal
function cambiarSeccion(section) {
    // Validar que se haya seleccionado empleado antes de avanzar
    if (section !== 'empleados' && !empleadoActual) {
        alert('⚠️ Primero debe seleccionar un empleado');
        return;
    }
    
    document.querySelectorAll('.nav-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelector(`[data-section="${section}"]`).classList.add('active');
    
    document.querySelectorAll('.content-section').forEach(sec => sec.classList.remove('active'));
    const sectionElement = document.getElementById(`section-${section}`);
    if (sectionElement) {
        sectionElement.classList.add('active');
    }
    
    // Cargar datos específicos de la sección
    if (section === 'salones') {
        cargarMesasSalon(salonActual);
    } else if (section === 'productos') {
        cargarProductosFamilia(familiaActual);
    }
}
}

// Cargar empleados
function cargarEmpleados() {
    console.log('Cargando empleados...');
    const grid = document.getElementById('employees-grid');
    console.log('Elemento grid:', grid);
    
    if (!grid) {
        console.error('No se encontró el elemento employees-grid');
        return;
    }
    
    grid.innerHTML = '';
    
    empleados.forEach(empleado => {
        const card = document.createElement('div');
        card.className = 'empleado-card';
        card.innerHTML = `
            <div class="empleado-avatar">${empleado.avatar}</div>
            <div class="empleado-nombre">${empleado.nombre}</div>
            <div class="empleado-rol">${empleado.rol}</div>
        `;
        
        card.addEventListener('click', () => seleccionarEmpleado(empleado));
        grid.appendChild(card);
    });
    
    console.log('Empleados cargados:', empleados.length);
}

// Seleccionar empleado
function seleccionarEmpleado(empleado) {
    empleadoActual = empleado;

    // Actualizar UI
    document.querySelectorAll('.empleado-card').forEach(card => card.classList.remove('selected'));
    this.classList.add('selected');

    // Actualizar información en header
    document.getElementById('current-usuario').textContent = empleado.nombre;

    // Transición: Ocultar pantalla de login y revelar workspace POS
    const loginScreen = document.getElementById('login-screen');
    const posWorkspace = document.getElementById('main-pos-workspace');
    
    if (loginScreen && posWorkspace) {
        loginScreen.style.display = 'none';
        posWorkspace.style.display = 'block';
    }

    // Disparar click programático en tab Salones
    const salonesTab = document.querySelector('[data-section="salones"]');
    if (salonesTab) {
        salonesTab.click();
    }
}

// Cambiar salón
function cambiarSalon(salon) {
    salonActual = salon;

    // Actualizar tabs
    document.querySelectorAll('.salon-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-salon="${salon}"]`).classList.add('active');

    // Actualizar información
    document.getElementById('active-salon-name').textContent = salones[salon].nombre;
    
    // Cargar mesas del salón
    cargarMesasSalon(salon);
}

// Cargar mesas de un salón
function cargarMesasSalon(salon) {
    const grid = document.getElementById('mesas-grid');
    grid.innerHTML = '';

    const mesas = mesasPorSalon[salon] || [];

    mesas.forEach(mesa => {
        const card = document.createElement('div');
        card.className = `mesa-card ${mesa.estado}`;
        card.innerHTML = `
            <div class="mesa-numero">${mesa.numero}</div>
            <div class="mesa-estado">${traducirEstado(mesa.estado, mesa)}</div>
        `;

        card.addEventListener('click', () => seleccionarMesa(mesa));
        grid.appendChild(card);
    });
}

// Traducir estado
function traducirEstado(estado, mesa) {
    if (estado === 'libre') {
        return `${mesa.numero}`;
    } else if (estado === 'ocupada') {
        return `${mesa.numero} - Ana`;
    } else if (estado === 'reservada') {
        return `${mesa.numero} - Res`;
    } else if (estado === 'cuenta') {
        return `${mesa.numero} - Cta`;
    }
    return estado;
}

// Seleccionar mesa
function seleccionarMesa(mesa) {
    mesaActual = mesa;

    // Actualizar selección visual
    document.querySelectorAll('.mesa-card').forEach(card => card.classList.remove('selected'));
    this.classList.add('selected');

    // Si la mesa está libre, pedir número de clientes
    if (mesa.estado === 'libre') {
        const numClientes = prompt('¿Cuántos clientes?', '2');
        if (numClientes && numClientes >= 1) {
            mesa.estado = 'ocupada';
            mesa.clientes = parseInt(numClientes);
            mesa.tiempo = 0;
            cargarMesasSalon(salonActual);
        } else {
            return; // Cancelar selección si no se proporciona número de clientes
        }
    }

    // Disparar click programático en tab Productos
    const productosTab = document.querySelector('[data-section="productos"]');
    if (productosTab) {
        productosTab.click();
    }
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

// Ir a productos
function irAProductos() {
    if (!mesaActual) return;

    // Actualizar resumen en header de productos
    document.getElementById('resumen-mesa').textContent = mesaActual.numero;
    document.getElementById('resumen-clientes').textContent = mesaActual.clientes;
    document.getElementById('resumen-tiempo').textContent = mesaActual.tiempo > 0 ? formatearTiempo(mesaActual.tiempo) : '-';

    // Cargar comanda existente
    cargarComandaMesa(mesaActual.id);
}

// Ir a salones
function irASalones() {
    cambiarSeccion('salones');
}

// Liberar mesa desde productos
function liberarMesaDesdeProductos() {
    if (!mesaActual) return;
    
    if (confirm(`¿Liberar la mesa ${mesaActual.numero}?`)) {
        mesaActual.estado = 'libre';
        mesaActual.clientes = 0;
        mesaActual.tiempo = 0;
        mesaActual.total = 0;
        comandaActual = [];
        
        cargarMesasSalon(salonActual);
        irASalones();
    }
}

// Cambiar familia de productos
function cambiarFamilia(familia) {
    familiaActual = familia;
    
    document.querySelectorAll('.familia-tab').forEach(tab => tab.classList.remove('active'));
    document.querySelector(`[data-familia="${familia}"]`).classList.add('active');
    
    cargarProductosFamilia(familia);
}

// Cargar productos por familia
function cargarProductosFamilia(familia) {
    const grid = document.getElementById('productos-grid');
    grid.innerHTML = '';
    
    const productos = productosPorFamilia[familia] || productosPorFamilia.todos;
    
    productos.forEach(producto => {
        const card = document.createElement('div');
        card.className = 'producto-card';
        card.innerHTML = `
            <div class="producto-icon">${producto.icono}</div>
            <div class="producto-nombre">${producto.nombre}</div>
            <div class="producto-precio">₡${producto.precio.toLocaleString('es-CR')}</div>
        `;
        
        card.addEventListener('click', () => agregarProductoComanda(producto));
        grid.appendChild(card);
    });
}

// Buscar productos
function buscarProductos(termino) {
    const grid = document.getElementById('productos-grid');
    grid.innerHTML = '';
    
    const productos = productosPorFamilia[familiaActual] || productosPorFamilia.todos;
    const filtrados = productos.filter(p => 
        p.nombre.toLowerCase().includes(termino)
    );
    
    filtrados.forEach(producto => {
        const card = document.createElement('div');
        card.className = 'producto-card';
        card.innerHTML = `
            <div class="producto-icon">${producto.icono}</div>
            <div class="producto-nombre">${producto.nombre}</div>
            <div class="producto-precio">₡${producto.precio.toLocaleString('es-CR')}</div>
        `;
        
        card.addEventListener('click', () => agregarProductoComanda(producto));
        grid.appendChild(card);
    });
}

// Agregar producto a comanda
function agregarProductoComanda(producto) {
    if (!mesaActual) {
        alert('⚠️ Primero seleccione una mesa');
        return;
    }
    
    // Verificar si ya existe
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

// Actualizar comanda
function actualizarComanda() {
    const container = document.getElementById('comanda-items');
    
    if (comandaActual.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span>📋</span>
                <p>Agrega productos a la comanda</p>
            </div>
        `;
    } else {
        container.innerHTML = '';
        comandaActual.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = 'comanda-item';
            div.innerHTML = `
                <div class="item-info">
                    <div class="item-nombre">${item.icono} ${item.nombre}</div>
                    <div class="item-cantidad">Cantidad: ${item.cantidad}</div>
                </div>
                <div class="item-precio">₡${(item.precio * item.cantidad).toLocaleString('es-CR')}</div>
                <button class="item-eliminar" onclick="eliminarItemComanda(${index})">❌</button>
            `;
            container.appendChild(div);
        });
    }
    
    calcularTotales();
}

// Eliminar item de comanda
function eliminarItemComanda(index) {
    comandaActual.splice(index, 1);
    actualizarComanda();
}

// Calcular totales
function calcularTotales() {
    const subtotal = comandaActual.reduce((sum, item) => sum + (item.precio * item.cantidad), 0);
    const iva = subtotal * 0.13;
    const total = subtotal + iva;
    
    document.getElementById('comanda-subtotal').textContent = `₡${subtotal.toLocaleString('es-CR')}`;
    document.getElementById('comanda-iva').textContent = `₡${iva.toLocaleString('es-CR')}`;
    document.getElementById('comanda-total').textContent = `₡${total.toLocaleString('es-CR')}`;
    document.getElementById('total-general').textContent = `₡${total.toLocaleString('es-CR')}`;
    
    // Actualizar total en la mesa
    if (mesaActual) {
        mesaActual.total = total;
    }
}

// Cargar comanda de mesa (placeholder)
function cargarComandaMesa(mesaId) {
    // Aquí cargarías la comanda real de la base de datos
    comandaActual = [];
    actualizarComanda();
}

// Acciones de comanda
function envarACocina() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ Agrega productos a la comanda primero');
        return;
    }
    
    const observaciones = document.getElementById('observaciones').value;
    alert(`👨‍🍳 Enviando a cocina:\n\nMesa: ${mesaActual.numero}\nProductos: ${comandaActual.length}\nObservaciones: ${observaciones}\n\n✅ Pedido enviado a cocina`);
}

function cobrar() {
    if (!mesaActual || comandaActual.length === 0) {
        alert('⚠️ No hay productos para cobrar');
        return;
    }
    
    const total = document.getElementById('comanda-total').textContent;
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

// Simular paso del tiempo
setInterval(() => {
    if (mesaActual && (mesaActual.estado === 'ocupada' || mesaActual.estado === 'cuenta')) {
        mesaActual.tiempo++;
        document.getElementById('resumen-tiempo').textContent = formatearTiempo(mesaActual.tiempo);
        
        if (document.getElementById('mesa-detail-panel').style.display !== 'none') {
            document.getElementById('detail-tiempo').textContent = formatearTiempo(mesaActual.tiempo);
        }
    }
}, 60000);