# Sanmy Conta — Sistema contable para contadores (Costa Rica)

**Producto independiente** de Sanmy Restaurantes TPV. Servidor, base de datos e interfaz propios.

## Acceso

| | Sanmy Restaurantes | Sanmy Conta |
|---|-------------------|-------------|
| Puerto | **3000** | **3010** |
| Arranque | `ABRIR-SISTEMA.bat` | `ABRIR-CONTA.bat` |
| URL | http://localhost:3000 | http://localhost:3010/abrir.html |
| Base de datos | `data/sanmy.db` | `data/sanmy-conta.db` |
| Servidor | `server.js` | `server-conta.js` |

Acceso directo: `ABRIR-CONTA.url`

## MVP actual

- Empresas cliente (cédula, régimen, contacto)
- Plan de cuentas base Costa Rica
- Asientos contables (debe = haber)
- Libro mayor y balance de comprobación
- Dashboard resumen

## Estructura

```
conta/                  ← interfaz web (solo Conta)
  abrir.html            ← pantalla de inicio
  index.html            ← aplicación contable
  conta-api.js          ← cliente API
server-conta.js         ← servidor Express puerto 3010
api/conta-routes.js     ← rutas REST
api/conta-service.js    ← lógica de negocio
db/database-conta.js    ← SQLite independiente
```

## API REST

Base: `http://localhost:3010/api`

- `GET /health`
- `GET /resumen`
- `GET /empresas` · `POST /empresas`
- `GET /empresas/:id`
- `GET /empresas/:id/cuentas`
- `GET /empresas/:id/asientos?anio=&mes=`
- `POST /empresas/:id/asientos`
- `GET /empresas/:id/mayor?desde=&hasta=&cuenta_id=`
- `GET /empresas/:id/balance?hasta=`

## Roadmap (inspirado en SVConta)

- Ventanas operativas: ventas, compras, gastos con IVA automático
- D-104 / D-101 / D-151
- Importación Excel / factura electrónica
- Estados financieros NIIF

## Detener servidor

`CERRAR-CONTA.bat`
