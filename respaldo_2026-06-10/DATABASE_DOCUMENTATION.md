# Documentación de Base de Datos - Sanmy Restaurantes TPV

## Descripción General
Esta base de datos SQLite está diseñada para el sistema de gestión de restaurantes **Sanmy Restaurantes TPV**, permitiendo control completo de operaciones, usuarios, mesas, productos, ventas y configuración.

## Diagrama de Entidades

### Núcleo del Sistema
- **usuarios**: Empleados y administradores del sistema
- **salones**: Áreas físicas del restaurante
- **mesas**: Mesas individuales dentro de los salones

### Productos y Catálogo
- **familias**: Categorías de productos (bebidas, platos, postres, etc.)
- **productos**: Items individuales del menú
- **movimientos_stock**: Control de inventario

### Operaciones del Día a Día
- **comandas**: Órdenes principales por mesa
- **comanda_detalles**: Items específicos en cada comanda
- **envios_cocina**: Comunicación con cocina
- **pagos**: Registro de cobros
- **reservas**: Gestión de reservas de mesas

### Control y Reportes
- **cortes_caja**: Cierre de caja por turno
- **mesas_estados**: Historial de cambios de estado de mesas
- **configuracion**: Parámetros del sistema

## Relaciones Principales

### 1. Flujo de Ventas
```
mesas (1) ←→ (∞) comandas (1) ←→ (∞) comanda_detalles (∞) ←→ (1) productos
                           ↓
                      envios_cocina
                           ↓
                        pagos
```

### 2. Gestión de Espacios
```
salones (1) ←→ (∞) mesas (1) ←→ (∞) mesas_estados
                            ↓
                        reservas
```

### 3. Control de Inventario
```
productos (1) ←→ (∞) movimientos_stock
productos (∞) ←→ (1) familias
```

## Tablas Detalladas

### usuarios
**Propósito**: Gestión de personal del restaurante
- Campos principales: nombre, apellido, rol, avatar
- Roles: admin, mesero, cocinero, gerente
- Seguridad: passwords con hash

### salones
**Propósito**: Definición de áreas físicas
- Configuración flexible de espacios
- Iconos para identificación visual
- Control de capacidad por salón

### mesas
**Propósito**: Definición de mesas individuales
- Relación con salón
- Posicionamiento (x, y) para plano visual
- Tipos: standard, vip, privada

### familias
**Propósito**: Categorización de productos
- Organización del menú
- Iconos y colores para UI
- Orden personalizable

### productos
**Propósito**: Catálogo de items del menú
- Control de precios (costo y venta)
- Gestión de stock
- Relación con familias

### comandas
**Propósito**: Registro de órdenes por mesa
- Estados: abierta, enviada_cocina, cobrada, cancelada
- Cálculos automáticos de totales
- Registro de tiempos (apertura/cierre)

### comanda_detalles
**Propósito**: Items específicos en cada comanda
- Cantidad y precio al momento de compra
- Estados de preparación
- Observaciones por item

### envios_cocina
**Propósito**: Comunicación con cocina
- Registro de envíos de grupos de items
- Estados: recibido, preparando, listo, entregado
- Historial de tiempos

### pagos
**Propósito**: Registro de cobros
- Métodos: efectivo, tarjeta, mixto, cortesia
- Montos desglosados por método
- Referencias para tarjetas

### reservas
**Propósito**: Gestión de reservas
- Control de fechas y horarios
- Datos de clientes
- Estados de reservación

### movimientos_stock
**Propósito**: Control de inventario
- Tipos: entrada, salida, ajuste
- Trazabilidad por usuario y fecha
- Motivos de movimientos

### cortes_caja
**Propósito**: Cierre de caja por turno
- Desglose por método de pago
- Totales y número de transacciones
- Control por usuario y período

### mesas_estados
**Propósito**: Historial de cambios de estado
- Auditoría de uso de mesas
- Registro de responsable (usuario)
- Análisis de tiempos de ocupación

### configuracion
**Propósito**: Parámetros del sistema
- Configuración flexible sin código
- Datos iniciales del negocio
- Ajustes operativos

## Índices de Rendimiento

Los índices están optimizados para:
- Consultas frecuentes de mesas por salón
- Búsqueda de productos por familia
- Reportes de comandas por estado
- Análisis de ventas por usuario
- Control de stock por producto
- Gestión de reservas por fecha

## Escalabilidad

### Para Pequeños Restaurantes
- SQLite local es suficiente
- 1-5 terminales simultáneos
- Hasta 50 mesas

### Para Restaurantes Medianos
- Considerar migrar a PostgreSQL
- 5-20 terminales simultáneos
- Hasta 100 mesas
- Mayor concurrencia

### Para Cadenas de Restaurantes
- PostgreSQL o MySQL en servidor dedicado
- 20+ terminales simultáneos
- 100+ mesas
- Múltiples ubicaciones

## Seguridad

1. **Contraseñas**: Siempre almacenadas como hash
2. **Roles**: Control de acceso basado en roles
3. **Auditoría**: Mesas_estados y movimientos_stock registran usuario y fecha
4. **Integridad**: Foreign keys aseguran consistencia de datos

## Backup y Mantenimiento

- **Backup automático**: Recomendado cada 6 horas
- **Compactación**: SQLite requiere VACUUM periódico
- **Archivado**: Comandas antiguas pueden archivarse en tablas separadas

## Migraciones Futuras

Cuando se requiera mayor escalabilidad:
1. Migrar a PostgreSQL
2. Implementar replicación para alta disponibilidad
3. Añadir particionamiento por fecha para comandas grandes
4. Considerar caching con Redis para datos frecuentes