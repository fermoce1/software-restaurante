// Datos de ejemplo de las mesas
const mesasData = [
    // Salón Interior
    { id: 1, numero: 1, zona: 'interior', estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    { id: 2, numero: 2, zona: 'interior', estado: 'ocupada', clientes: 4, tiempo: 45, total: 25000 },
    { id: 3, numero: 3, zona: 'interior', estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    { id: 4, numero: 4, zona: 'interior', estado: 'reservada', clientes: 0, tiempo: 0, total: 0 },
    { id: 5, numero: 5, zona: 'interior', estado: 'ocupada', clientes: 2, tiempo: 30, total: 15000 },
    { id: 6, numero: 6, zona: 'interior', estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    
    // Terraza
    { id: 7, numero: 7, zona: 'terraza', estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    { id: 8, numero: 8, zona: 'terraza', estado: 'cuenta', clientes: 3, tiempo: 60, total: 35000 },
    { id: 9, numero: 9, zona: 'terraza', estado: 'libre', clientes: 0, tiempo: 0, total: 0 },
    { id: 10, numero: 10, zona: 'terraza', estado: 'limpieza', clientes: 0, tiempo: 0, total: 0 },
];

let mesasSeleccionadas = [];
let mesaActual = null;

// Inicializar el sistema
document.addEventListener('DOMContentLoaded', function() {
    actualizarFechaHora();
    setInterval(actualizarFechaHora, 1000);
    renderizarMesas();
    actualizarEstadisticas();
});

// Actualizar fecha y hora
function actualizarFechaHora() {
    const ahora = new Date();
    const opcionesFecha = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const fecha = ahora.toLocaleDateString('es-ES', opcionesFecha);
    const hora = ahora.toLocaleTimeString('es-ES');
    
    document.getElementById('fecha').textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    document.getElementById('hora').textContent = hora;
}

// Renderizar todas las mesas
function renderizarMesas() {
    const containerInterior = document.getElementById('mesas-interior');
    const containerTerraza = document.getElementById('mesas-terraza');
    
    containerInterior.innerHTML = '';
    containerTerraza.innerHTML = '';
    
    mesasData.forEach(mesa => {
        const mesaElement = crearElementoMesa(mesa);
        
        if (mesa.zona === 'interior') {
            containerInterior.appendChild(mesaElement);
        } else {
            containerTerraza.appendChild(mesaElement);
        }
    });
}

// Crear elemento HTML de una mesa
function crearElementoMesa(mesa) {
    const div = document.createElement('div');
    div.className = `mesa ${mesa.estado}`;
    div.dataset.mesaId = mesa.id;
    
    const clientesHTML = mesa.clientes > 0 ? 
        `<div class="mesa-clientes">${mesa.clientes}</div>` : '';
    
    const tiempoHTML = mesa.tiempo > 0 ? 
        `<div class="mesa-tiempo">${formatearTiempo(mesa.tiempo)}</div>` : '';
    
    div.innerHTML = `
        ${clientesHTML}
        <div class="mesa-numero">${mesa.numero}</div>
        <div class="mesa-info-text">${traducirEstado(mesa.estado)}</div>
        ${tiempoHTML}
    `;
    
    div.addEventListener('click', () => seleccionarMesa(mesa));
    
    return div;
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

// Traducir estado
function traducirEstado(estado) {
    const estados = {
        'libre': 'Libre',
        'ocupada': 'Ocupada',
        'reservada': 'Reservada',
        'limpieza': 'Limpieza',
        'cuenta': 'Cuenta'
    };
    return estados[estado] || estado;
}

// Seleccionar mesa
function seleccionarMesa(mesa) {
    mesaActual = mesa;
    
    // Actualizar visualmente las mesas seleccionadas
    document.querySelectorAll('.mesa').forEach(el => {
        el.classList.remove('selected');
    });
    
    const mesaElement = document.querySelector(`[data-mesa-id="${mesa.id}"]`);
    if (mesaElement) {
        mesaElement.classList.add('selected');
    }
    
    // Mostrar información de la mesa
    mostrarInfoMesa(mesa);
}

// Mostrar información de la mesa
function mostrarInfoMesa(mesa) {
    const infoPanel = document.getElementById('mesa-info');
    infoPanel.style.display = 'block';
    
    document.getElementById('info-numero').textContent = mesa.numero;
    document.getElementById('info-estado').textContent = traducirEstado(mesa.estado);
    document.getElementById('info-clientes').textContent = mesa.clientes;
    document.getElementById('info-tiempo').textContent = mesa.tiempo > 0 ? formatearTiempo(mesa.tiempo) : '-';
    document.getElementById('info-total').textContent = formatearMoneda(mesa.total);
}

// Formatear moneda
function formatearMoneda(monto) {
    return `₡${monto.toLocaleString('es-CR')}`;
}

// Actualizar estadísticas
function actualizarEstadisticas() {
    const total = mesasData.length;
    const ocupadas = mesasData.filter(m => m.estado === 'ocupada' || m.estado === 'cuenta').length;
    const libres = mesasData.filter(m => m.estado === 'libre').length;
    const reservadas = mesasData.filter(m => m.estado === 'reservada').length;
    
    document.getElementById('stat-total').textContent = total;
    document.getElementById('stat-ocupadas').textContent = ocupadas;
    document.getElementById('stat-libres').textContent = libres;
    document.getElementById('stat-reservadas').textContent = reservadas;
}

// Acciones de las mesas
function ocuparMesa() {
    if (!mesaActual || mesaActual.estado !== 'libre') {
        alert('Selecciona una mesa libre para ocupar');
        return;
    }
    
    const numClientes = prompt('¿Cuántos clientes? (2-8)', '2');
    if (numClientes && numClientes >= 2 && numClientes <= 8) {
        mesaActual.estado = 'ocupada';
        mesaActual.clientes = parseInt(numClientes);
        mesaActual.tiempo = 0;
        mesaActual.total = 0;
        
        actualizarMesa(mesaActual);
    }
}

function liberarMesa() {
    if (!mesaActual) return;
    
    if (confirm(`¿Liberar la mesa ${mesaActual.numero}?`)) {
        mesaActual.estado = 'limpieza';
        mesaActual.clientes = 0;
        
        setTimeout(() => {
            mesaActual.estado = 'libre';
            actualizarMesa(mesaActual);
        }, 3000); // 3 segundos de "limpieza"
        
        actualizarMesa(mesaActual);
    }
}

function pedirCuenta() {
    if (!mesaActual || (mesaActual.estado !== 'ocupada' && mesaActual.estado !== 'cuenta')) {
        alert('Selecciona una mesa ocupada para pedir cuenta');
        return;
    }
    
    mesaActual.estado = 'cuenta';
    actualizarMesa(mesaActual);
    alert(`Cuenta solicitada para mesa ${mesaActual.numero}`);
}

function abrirMesa() {
    if (!mesaActual) {
        alert('Selecciona una mesa primero');
        return;
    }
    ocuparMesa();
}

function cerrarMesa() {
    if (!mesaActual) {
        alert('Selecciona una mesa primero');
        return;
    }
    
    if (mesaActual.total > 0) {
        alert(`Total a pagar: ${formatearMoneda(mesaActual.total)}`);
    }
    
    liberarMesa();
}

function verComanda() {
    if (!mesaActual) {
        alert('Selecciona una mesa primero');
        return;
    }
    
    if (mesaActual.estado === 'libre' || mesaActual.estado === 'reservada') {
        alert('Esta mesa no tiene comanda activa');
        return;
    }
    
    alert(`Comanda de la mesa ${mesaActual.numero}\nClientes: ${mesaActual.clientes}\nTiempo: ${formatearTiempo(mesaActual.tiempo)}\nTotal: ${formatearMoneda(mesaActual.total)}`);
}

function unirCuentas() {
    alert('Función de unir cuentas - Selecciona múltiples mesas para unir sus cuentas');
}

// Actualizar mesa en la interfaz
function actualizarMesa(mesa) {
    const mesaElement = document.querySelector(`[data-mesa-id="${mesa.id}"]`);
    if (mesaElement) {
        const nuevoElemento = crearElementoMesa(mesa);
        nuevoElemento.classList.add('selected');
        mesaElement.replaceWith(nuevoElemento);
    }
    
    mostrarInfoMesa(mesa);
    actualizarEstadisticas();
}

// Simular paso del tiempo para mesas ocupadas
setInterval(() => {
    mesasData.forEach(mesa => {
        if (mesa.estado === 'ocupada' || mesa.estado === 'cuenta') {
            mesa.tiempo++;
            
            // Actualizar tiempo en la interfaz
            const mesaElement = document.querySelector(`[data-mesa-id="${mesa.id}"]`);
            if (mesaElement) {
                const tiempoElement = mesaElement.querySelector('.mesa-tiempo');
                if (tiempoElement) {
                    tiempoElement.textContent = formatearTiempo(mesa.tiempo);
                }
            }
            
            // Si es la mesa actual, actualizar info panel
            if (mesaActual && mesaActual.id === mesa.id) {
                document.getElementById('info-tiempo').textContent = formatearTiempo(mesa.tiempo);
            }
        }
    });
}, 60000); // Cada minuto