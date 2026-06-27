-- ============================================
-- SANMY RESTAURANTES TPV - ESTRUCTURA DE BASE DE DATOS
-- SQLite para instalación local
-- ============================================

-- Tabla de usuarios/empleados
CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(50) NOT NULL, -- 'admin', 'mesero', 'cocinero', 'gerente'
    avatar VARCHAR(50),
    activo BOOLEAN DEFAULT 1,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de salones
CREATE TABLE salones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    icono VARCHAR(50) DEFAULT '🏛️',
    capacidad_maxima INTEGER DEFAULT 50,
    activo BOOLEAN DEFAULT 1,
    orden INTEGER DEFAULT 0
);

-- Tabla de mesas
CREATE TABLE mesas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    salon_id INTEGER NOT NULL,
    numero VARCHAR(20) NOT NULL,
    capacidad INTEGER DEFAULT 4,
    tipo VARCHAR(50) DEFAULT 'standard', -- 'standard', 'vip', 'privada'
    posicion_x INTEGER,
    posicion_y INTEGER,
    activa BOOLEAN DEFAULT 1,
    FOREIGN KEY (salon_id) REFERENCES salones(id)
);

-- Tabla de estados de mesas (para historial)
CREATE TABLE mesas_estados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mesa_id INTEGER NOT NULL,
    estado VARCHAR(50) NOT NULL, -- 'libre', 'ocupada', 'reservada', 'cuenta', 'limpieza'
    usuario_id INTEGER,
    fecha_hora DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Tabla de familias de productos
CREATE TABLE familias (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    icono VARCHAR(50),
    color VARCHAR(20) DEFAULT '#667eea',
    activa BOOLEAN DEFAULT 1,
    orden INTEGER DEFAULT 0,
    imagen_url TEXT,
    mostrar_caja INTEGER DEFAULT 1
);

-- Tabla de productos
CREATE TABLE productos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    familia_id INTEGER,
    codigo VARCHAR(50) UNIQUE,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    precio_costo DECIMAL(10,2),
    precio_venta DECIMAL(10,2) NOT NULL,
    icono VARCHAR(50),
    imagen_url VARCHAR(255),
    activo BOOLEAN DEFAULT 1,
    stock_actual INTEGER DEFAULT 0,
    stock_minimo INTEGER DEFAULT 5,
    unidad_medida VARCHAR(20) DEFAULT 'unidad',
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (familia_id) REFERENCES familias(id)
);

-- Tabla de comandas
CREATE TABLE comandas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mesa_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    estado VARCHAR(50) DEFAULT 'abierta', -- 'abierta', 'enviada_cocina', 'cobrada', 'cancelada'
    numero_clientes INTEGER DEFAULT 1,
    subtotal DECIMAL(10,2) DEFAULT 0,
    iva DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) DEFAULT 0,
    observaciones TEXT,
    fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre DATETIME,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Tabla de detalles de comanda
CREATE TABLE comanda_detalles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comanda_id INTEGER NOT NULL,
    producto_id INTEGER NOT NULL,
    cantidad INTEGER NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    observaciones TEXT,
    estado VARCHAR(50) DEFAULT 'pendiente', -- 'pendiente', 'preparando', 'listo', 'entregado', 'cancelado', 'cobrado'
    subcuenta INTEGER DEFAULT 1,
    fecha_agregado DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (comanda_id) REFERENCES comandas(id),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- Tabla de envíos a cocina
CREATE TABLE envios_cocina (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comanda_id INTEGER NOT NULL,
    mesa_id INTEGER NOT NULL,
    items TEXT NOT NULL, -- JSON con los items enviados
    estado VARCHAR(50) DEFAULT 'recibido', -- 'recibido', 'preparando', 'listo', 'entregado'
    observaciones TEXT,
    fecha_envio DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_entrega DATETIME,
    FOREIGN KEY (comanda_id) REFERENCES comandas(id),
    FOREIGN KEY (mesa_id) REFERENCES mesas(id)
);

-- Tabla de pagos
CREATE TABLE pagos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    comanda_id INTEGER NOT NULL,
    metodo_pago VARCHAR(50) NOT NULL, -- 'efectivo', 'tarjeta', 'mixto', 'cortesia'
    monto DECIMAL(10,2) NOT NULL,
    monto_efectivo DECIMAL(10,2),
    monto_tarjeta DECIMAL(10,2),
    referencia VARCHAR(100),
    usuario_id INTEGER NOT NULL,
    fecha_pago DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (comanda_id) REFERENCES comandas(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Tabla de reservas
CREATE TABLE reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mesa_id INTEGER NOT NULL,
    cliente_nombre VARCHAR(200),
    cliente_telefono VARCHAR(50),
    fecha_reserva DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME,
    numero_personas INTEGER,
    observaciones TEXT,
    estado VARCHAR(50) DEFAULT 'confirmada', -- 'confirmada', 'completada', 'cancelada'
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (mesa_id) REFERENCES mesas(id)
);

-- Tabla de movimientos de stock
CREATE TABLE movimientos_stock (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    producto_id INTEGER NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- 'entrada', 'salida', 'ajuste'
    cantidad INTEGER NOT NULL,
    motivo VARCHAR(200),
    usuario_id INTEGER,
    fecha_movimiento DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (producto_id) REFERENCES productos(id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Tabla de cortes de caja
CREATE TABLE cortes_caja (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    fecha_inicio DATETIME NOT NULL,
    fecha_fin DATETIME NOT NULL,
    total_ventas DECIMAL(10,2) DEFAULT 0,
    total_efectivo DECIMAL(10,2) DEFAULT 0,
    total_tarjeta DECIMAL(10,2) DEFAULT 0,
    total_cortesia DECIMAL(10,2) DEFAULT 0,
    numero_transacciones INTEGER DEFAULT 0,
    observaciones TEXT,
    fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- Impresoras (recibo, factura, cocina, bar)
CREATE TABLE impresoras (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    rol TEXT NOT NULL DEFAULT 'recibo',
    conexion TEXT NOT NULL DEFAULT 'sistema',
    nombre_sistema TEXT,
    ip TEXT,
    puerto INTEGER DEFAULT 9100,
    ancho_mm INTEGER DEFAULT 80,
    activa INTEGER DEFAULT 1,
    copias INTEGER DEFAULT 1,
    predeterminada INTEGER DEFAULT 0,
    orden INTEGER DEFAULT 0
);

-- Tabla de configuración del sistema
CREATE TABLE configuracion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    clave VARCHAR(100) UNIQUE NOT NULL,
    valor TEXT,
    descripcion VARCHAR(255),
    fecha_actualizacion DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- DATOS INICIALES
-- ============================================

-- Insertar configuración básica
INSERT INTO configuracion (clave, valor, descripcion) VALUES
('nombre_negocio', 'Sanmy Restaurantes', 'Nombre del negocio'),
('impuesto_iva', '0.13', 'Porcentaje de IVA'),
('moneda', '₡', 'Símbolo de moneda'),
('idioma', 'es', 'Idioma del sistema'),
('formato_fecha', 'es-ES', 'Formato de fecha local'),
('timeout_mesa', '180', 'Tiempo máximo en minutos para mesa ocupada'),
('impresion_pie_ticket', 'Gracias por su visita', 'Pie de ticket impreso'),
('impresion_auto_recibo', '0', 'Imprimir recibo automático al cobrar'),
('impresion_auto_cocina', '0', 'Imprimir comanda cocina al enviar');

INSERT INTO impresoras (nombre, rol, conexion, nombre_sistema, ancho_mm, activa, copias, predeterminada, orden) VALUES
('Impresora del sistema', 'recibo', 'sistema', '', 80, 1, 1, 1, 0),
('Cocina (sistema)', 'cocina', 'sistema', '', 80, 1, 1, 0, 1);

-- Insertar usuarios iniciales
INSERT INTO usuarios (nombre, apellido, email, password_hash, rol, avatar) VALUES
('Carlos', 'Rodríguez', 'carlos@sanmy.com', 'hashed_password_123', 'mesero', '👨‍🍳'),
('María', 'González', 'maria@sanmy.com', 'hashed_password_123', 'mesera', '👩‍🍳'),
('Juan', 'Pérez', 'juan@sanmy.com', 'hashed_password_123', 'cocinero', '👨‍🍳'),
('Ana', 'Martínez', 'ana@sanmy.com', 'hashed_password_123', 'mesera', '👩‍🍳'),
('Admin', 'Sistema', 'admin@sanmy.com', 'hashed_password_123', 'admin', '🔧');

-- Insertar salones iniciales
INSERT INTO salones (nombre, descripcion, icono, capacidad_maxima, orden) VALUES
('Salón Principal', 'Salón principal del restaurante', '🏛️', 50, 1),
('Terraza', 'Área exterior con vista', '☀️', 30, 2),
('Sala Privada', 'Sala privada para eventos especiales', '🎉', 20, 3);

-- Insertar familias de productos iniciales
INSERT INTO familias (nombre, descripcion, icono, color, orden) VALUES
('Bebidas', 'Todas las bebidas', '🥤', '#28a745', 1),
('Entradas', 'Platos de entrada', '🥗', '#ffc107', 2),
('Sopas', 'Sopas y cremas', '🍲', '#fd7e14', 3),
('Platos Fuertes', 'Platos principales', '🍛', '#dc3545', 4),
('Postres', 'Postres y dulces', '🍰', '#6f42c1', 5);

-- Insertar productos iniciales
INSERT INTO productos (familia_id, codigo, nombre, descripcion, precio_venta, icono, stock_actual) VALUES
-- Bebidas
(1, 'B001', 'Coca Cola', 'Refresco de cola 355ml', 1200, '🥤', 50),
(1, 'B002', 'Agua', 'Agua mineral 500ml', 800, '💧', 100),
(1, 'B003', 'Cerveza', 'Cerveza nacional', 2000, '🍺', 30),
(1, 'B004', 'Café', 'Café americano', 1000, '☕', 200),
(1, 'B005', 'Jugo Natural', 'Jugo de naranja natural', 1500, '🧃', 40),
-- Entradas
(2, 'E001', 'Ensalada César', 'Ensalada con pollo y crutones', 3200, '🥗', 20),
(2, 'E002', 'Bruschetta', 'Pan tostado con tomate y albahaca', 2800, '🍅', 25),
(2, 'E003', 'Nachos', 'Nachos con queso y guacamole', 3500, '🌮', 15),
-- Sopas
(3, 'S001', 'Sopa de Verduras', 'Sopa mixta de verduras', 2500, '🥣', 30),
(3, 'S002', 'Sopa de Pollo', 'Sopa de pollo con vegetales', 3000, '🍲', 25),
(3, 'S003', 'Crema de Champiñones', 'Crema de champiñones', 2800, '🍄', 20),
(3, 'S004', 'Sopa Mariscos', 'Sopa de mariscos del día', 4500, '🦐', 15),
-- Platos Fuertes
(4, 'P001', 'Hamburguesa', 'Hamburguesa con papas', 4500, '🍔', 40),
(4, 'P002', 'Pizza Pepperoni', 'Pizza mediana pepperoni', 5500, '🍕', 25),
(4, 'P003', 'Pasta Carbonara', 'Pasta con salsa carbonara', 4000, '🍝', 20),
(4, 'P004', 'Bife', 'Bife de res con guarnición', 6500, '🥩', 15),
(4, 'P005', 'Pollo Asado', 'Pollo asado con ensalada', 4800, '🍗', 20),
-- Postres
(5, 'D001', 'Pastel', 'Rebanada de pastel del día', 2500, '🍰', 15),
(5, 'D002', 'Helado', 'Helado de vainilla', 1800, '🍦', 30),
(5, 'D003', 'Tiramisú', 'Tiramisú italiano', 3000, '🧁', 10),
(5, 'D004', 'Flan', 'Flan de caramelo', 2000, '🍮', 20);

-- ============================================
-- ÍNDICES PARA OPTIMIZAR CONSULTAS
-- ============================================

CREATE INDEX idx_mesas_salon ON mesas(salon_id);
CREATE INDEX idx_mesas_estados_mesa ON mesas_estados(mesa_id);
CREATE INDEX idx_productos_familia ON productos(familia_id);
CREATE INDEX idx_comandas_mesa ON comandas(mesa_id);
CREATE INDEX idx_comandas_usuario ON comandas(usuario_id);
CREATE INDEX idx_comandas_estado ON comandas(estado);
CREATE INDEX idx_comanda_detalles_comanda ON comanda_detalles(comanda_id);
CREATE INDEX idx_envios_cocina_mesa ON envios_cocina(mesa_id);
CREATE INDEX idx_pagos_comanda ON pagos(comanda_id);
CREATE INDEX idx_reservas_mesa ON reservas(mesa_id);
CREATE INDEX idx_reservas_fecha ON reservas(fecha_reserva);
CREATE INDEX idx_movimientos_stock_producto ON movimientos_stock(producto_id);
CREATE INDEX idx_cortes_caja_usuario ON cortes_caja(usuario_id);