// ============================================
// SISTEMA DRAG & DROP - PERSONALIZACIÓN TPV RESTAURANTE
// ============================================

let editMode = false;
let draggedElement = null;
let layoutConfig = {
    panelsOrder: ['panel-left', 'panel-center', 'panel-right'],
    panelsPosition: {},
    customStyles: {}
};

// Cargar configuración guardada
function loadLayoutConfig() {
    const saved = localStorage.getItem('tpv_layout_config');
    if (saved) {
        try {
            layoutConfig = JSON.parse(saved);
            applyLayoutConfig();
        } catch (e) {
            console.log('Error al cargar configuración:', e);
        }
    }
}

// Guardar configuración
function saveLayoutConfig() {
    localStorage.setItem('tpv_layout_config', JSON.stringify(layoutConfig));
}

// Aplicar configuración guardada
function applyLayoutConfig() {
    // Reordenar paneles según el orden guardado
    const container = document.getElementById('tpv-main-container');
    if (!container) return;

    const panels = {};
    
    layoutConfig.panelsOrder.forEach(panelId => {
        const panel = document.getElementById(panelId);
        if (panel) {
            panels[panelId] = panel;
        }
    });
    
    // Limpiar contenedor y reordenar
    layoutConfig.panelsOrder.forEach(panelId => {
        const panel = document.getElementById(panelId);
        if (panel) {
            container.appendChild(panel);
        }
    });
    
    // Aplicar estilos personalizados
    if (layoutConfig.customStyles) {
        Object.keys(layoutConfig.customStyles).forEach(panelId => {
            const panel = document.getElementById(panelId);
            if (panel && layoutConfig.customStyles[panelId]) {
                Object.assign(panel.style, layoutConfig.customStyles[panelId]);
            }
        });
    }
}

// Toggle modo edición
function toggleEditMode() {
    editMode = !editMode;
    const btn = document.getElementById('editModeBtn');
    const body = document.body;
    
    if (editMode) {
        btn.classList.add('active');
        btn.innerHTML = '💾 Guardar';
        body.classList.add('edit-mode');
        enableDragAndDrop();
        showEditTooltip();
    } else {
        btn.classList.remove('active');
        btn.innerHTML = '🎨 Modo Edición';
        body.classList.remove('edit-mode');
        disableDragAndDrop();
        saveLayoutConfig();
        hideEditTooltip();
    }
}

// Mostrar tooltip de edición
function showEditTooltip() {
    const tooltip = document.createElement('div');
    tooltip.className = 'drag-tooltip';
    tooltip.innerHTML = `
        🎨 <strong>Modo Edición Activado</strong><br>
        • Arrastra paneles para reorganizar<br>
        • Mueve: Catálogo, Comanda, Acciones<br>
        • Clic en "Guardar" para aplicar cambios
    `;
    document.body.appendChild(tooltip);
    
    setTimeout(() => {
        tooltip.remove();
    }, 5000);
}

// Ocultar tooltip
function hideEditTooltip() {
    const tooltips = document.querySelectorAll('.drag-tooltip');
    tooltips.forEach(t => t.remove());
}

// Habilitar drag and drop
function enableDragAndDrop() {
    const panels = document.querySelectorAll('.tpv-main > aside, .tpv-main > main');
    
    // Habilitar paneles principales
    panels.forEach(panel => {
        panel.setAttribute('draggable', 'true');
        panel.addEventListener('dragstart', handlePanelDragStart);
        panel.addEventListener('dragend', handlePanelDragEnd);
        panel.addEventListener('dragover', handleDragOver);
        panel.addEventListener('drop', handlePanelDrop);
        panel.addEventListener('dragleave', handleDragLeave);
    });
}

// Deshabilitar drag and drop
function disableDragAndDrop() {
    const allDraggable = document.querySelectorAll('[draggable="true"]');
    
    allDraggable.forEach(element => {
        element.removeEventListener('dragstart', handlePanelDragStart);
        element.removeEventListener('dragend', handlePanelDragEnd);
        element.removeEventListener('dragover', handleDragOver);
        element.removeEventListener('drop', handlePanelDrop);
        element.removeEventListener('dragleave', handleDragLeave);
        element.removeAttribute('draggable');
    });
}

// Manejadores de drag para paneles TPV
function handlePanelDragStart(e) {
    draggedElement = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.id);
}

function handlePanelDragEnd(e) {
    this.classList.remove('dragging');
    document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
}

function handlePanelDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    
    const droppedPanelId = e.dataTransfer.getData('text/plain');
    const targetPanel = this;
    const draggedPanel = document.getElementById(droppedPanelId);
    
    if (draggedPanel && targetPanel !== draggedPanel) {
        // Intercambiar posiciones
        const container = document.getElementById('tpv-main-container');
        const draggedNext = draggedPanel.nextSibling;
        const targetNext = targetPanel.nextSibling;
        
        container.insertBefore(draggedPanel, targetNext);
        
        // Actualizar orden en configuración
        updatePanelsOrder();
    }
    
    targetPanel.classList.remove('drag-over');
}

// Actualizar orden de paneles en configuración
function updatePanelsOrder() {
    const container = document.getElementById('tpv-main-container');
    const panels = Array.from(container.children);
    layoutConfig.panelsOrder = panels.map(panel => panel.id);
}

// Manejadores generales de drag over y leave
function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
}

function handleDragLeave(e) {
    this.classList.remove('drag-over');
}

// Actualizar orden de paneles en configuración
function updatePanelsOrder() {
    const container = document.getElementById('tpv-main-container');
    const panels = Array.from(container.children);
    layoutConfig.panelsOrder = panels.map(panel => panel.id);
}

// Inicializar sistema
document.addEventListener('DOMContentLoaded', function() {
    loadLayoutConfig();
    
    // Agregar botón de reset de configuración
    const resetBtn = document.createElement('button');
    resetBtn.innerHTML = '🔄 Resetear Diseño';
    resetBtn.onclick = resetLayoutConfig;
    resetBtn.style.marginTop = '10px';
    
    const controlsDiv = document.createElement('div');
    controlsDiv.className = 'edit-controls';
    controlsDiv.innerHTML = '<h4>Controles de Edición</h4>';
    controlsDiv.appendChild(resetBtn);
    document.body.appendChild(controlsDiv);
});

// Resetear configuración a valores predeterminados
function resetLayoutConfig() {
    if (confirm('¿Estás seguro de resetear el diseño a la configuración predeterminada?')) {
        localStorage.removeItem('tpv_layout_config');
        layoutConfig = {
            panelsOrder: ['panel-left', 'panel-center', 'panel-right'],
            panelsPosition: {},
            customStyles: {}
        };
        
        // Recargar la página para aplicar cambios
        location.reload();
    }
}

// Exportar configuración
function exportLayoutConfig() {
    const configStr = JSON.stringify(layoutConfig, null, 2);
    const blob = new Blob([configStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tpv-layout-config.json';
    a.click();
    
    URL.revokeObjectURL(url);
}

// Importar configuración
function importLayoutConfig(event) {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const importedConfig = JSON.parse(e.target.result);
                layoutConfig = importedConfig;
                saveLayoutConfig();
                applyLayoutConfig();
                alert('Configuración importada exitosamente');
            } catch (error) {
                alert('Error al importar configuración: archivo inválido');
            }
        };
        reader.readAsText(file);
    }
}