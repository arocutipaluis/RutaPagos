# RutaPagos — Sistema Web de Registro y Control de Pagos

Aplicación web responsive para la gestión operativa y financiera de **Ruta Sur Alquiler de Autos** (Moquegua, Perú), construida íntegramente según la especificación oficial `SRS2_RutaPagos_Villalobos.pdf`.

- **Universidad**: Universidad Nacional de Moquegua (UNAM) — Ingeniería de Sistemas e Informática
- **Curso**: Ingeniería de Software — Dr. Ruso Alexander Morales Gonzales
- **Desarrollador**: Luis Arocutipa (`arocutipaluis`)
- **Versión actual**: `v1.1.0` (auditada y endurecida)
- **Cobertura**: **17/17 Requisitos Funcionales (`RF-01` a `RF-17`)**, **10/10 Requisitos No Funcionales (`RNF-01` a `RNF-10`)**, **16/16 Casos de Uso (`CU01` a `CU16`)** y **4 Prototipos (`P1`–`P4`)**.

---

## 1. Arquitectura en Capas (`RNF-10`)

El proyecto sigue una arquitectura modular estrictamente separada en capas bajo principios **SOLID**, **DRY** y **KISS**: la UI nunca ejecuta lógica de saldo ni SQL; los controladores validan DTOs y delegan; la capa de servicios concentra todas las reglas de negocio y la capa de repositorios encapsula el acceso parametrizado vía Prisma ORM.

```mermaid
flowchart TD
    UI["Presentacion - React 19 + TypeScript + Vite (Responsive 360px - 1920px, Tema Cobalt)"]
    MW["Middlewares - HTTPS TLS 1.2+ / Helmet / CORS / Rate Limit / JWT Auth / RBAC / Zod"]
    CTRL["Controladores HTTP - backend/src/controllers"]
    SVC["Servicios de Negocio - backend/src/services"]
    DOM["Motor de Dominio Puro - SaldoCalculator y CierreCajaCalculator"]
    REPO["Repositorios Parametrizados - Prisma ORM (sin DELETE en Pagos)"]
    DB[("SQLite WAL - backend/data/rutapagos.db")]
    IO["Documentos y Confiabilidad - PDFKit / ExcelJS / Respaldos VACUUM INTO + SHA-256"]

    UI -->|"JSON + Cookie HttpOnly"| MW
    MW --> CTRL
    CTRL --> SVC
    SVC --> DOM
    SVC --> REPO
    SVC --> IO
    REPO --> DB
    IO -.->|"Respaldo diario 30d / Restauracion"| DB
```

### Modelo Relacional de Base de Datos (3FN)

```mermaid
erDiagram
    USUARIOS ||--o{ CONTRATOS : "registra"
    USUARIOS ||--o{ PAGOS : "registra / anula"
    USUARIOS ||--o{ GARANTIAS : "retiene / devuelve"
    USUARIOS ||--o{ PENALIDADES : "registra"
    USUARIOS ||--o{ CIERRES_CAJA : "cierra"
    USUARIOS ||--o{ BITACORA : "audita"
    USUARIOS ||--o{ RESPALDOS : "administra"

    CLIENTES ||--o{ CONTRATOS : "titular"
    VEHICULOS ||--o{ CONTRATOS : "asignado"
    CONTRATOS ||--o{ PAGOS : "recibe"
    CONTRATOS ||--o{ GARANTIAS : "custodia"
    CONTRATOS ||--o{ PENALIDADES : "acumula"
    METODOS_PAGO ||--o{ PAGOS : "medio"
    PAGOS ||--o| GARANTIAS : "respalda"
    CIERRES_CAJA ||--|{ CIERRE_CAJA_DETALLES : "consolidado"
    METODOS_PAGO ||--o{ CIERRE_CAJA_DETALLES : "metodo"
```

---

## 2. Stack Tecnológico

- **Backend**: Node.js (v20+), TypeScript, Express, Prisma ORM, SQLite en modo WAL, Zod, `bcryptjs`, JWT (`HttpOnly` cookie + Bearer), Helmet, `express-rate-limit`, PDFKit, ExcelJS, `node-cron`.
- **Frontend**: React 19, TypeScript, Vite, React Router v7, `lucide-react`, sistema de diseño CSS semántico con tokens OKLCH (**Cobalt**, Hallmark `--scope app`).
- **Calidad y Pruebas**: Vitest + Supertest (pruebas unitarias y de integración sobre BD aislada), verificación en navegador real (`1366×768` y `360×740`) y Git Flow con Conventional Commits.

---

## 3. Arranque Rápido desde Cero

### Prerrequisitos
- **Node.js 20+** (probado en Node `v24.21.0`) y **npm 10+**.
- No requiere instalar PostgreSQL, MySQL ni Docker: la base de datos relacional SQLite (WAL) y los respaldos atómicos funcionan de forma nativa.

### Pasos de instalación

```bash
# 1. Clonar el repositorio
git clone https://github.com/arocutipaluis/RutaPagos.git
cd RutaPagos

# 2. Crear archivo de variables de entorno a partir de la plantilla
cp .env.example .env
# En Windows PowerShell:
# Copy-Item .env.example .env

# 3. Instalar dependencias, generar cliente Prisma, aplicar migraciones y sembrar datos iniciales
npm run setup
# (En Windows PowerShell con ExecutionPolicy restringida, usar `npm.cmd run setup`)
```

### Modos de ejecución

- **Desarrollo (Backend `:4000` + Frontend Vite `:5173` con recarga en vivo)**:
  ```bash
  npm run dev
  ```
  Abrir en navegador: `http://localhost:5173`

- **Producción unificada (Backend sirve la SPA compilada en un solo puerto `:4000`)**:
  ```bash
  npm run build
  npm start
  ```
  Abrir en navegador: `http://localhost:4000`

---

## 4. Credenciales de Prueba (Seed de Ruta Sur — Moquegua)

El comando `npm run db:seed` (incluido en `npm run setup`) siembra usuarios, 4 métodos de pago configurables, 6 vehículos, 5 clientes con consentimiento Ley N.° 29733, 4 contratos (`CT-0001` a `CT-0004`), 8 pagos (`CP-0001` a `CP-0008`), garantías retenida/devuelta, penalidad y bitácora inicial:

| Rol | Usuario | Contraseña inicial | Permisos (RBAC) |
| :--- | :--- | :--- | :--- |
| **Administrador (Propietario)** | `admin` | `AdminRutaSur2026!` | Acceso total: hereda permisos de Operador + anulación lógica de pagos, reportes de ingresos/saldos, exportación Excel/PDF, gestión de usuarios/roles, bitácora y respaldos/restauración. |
| **Operador (Personal de atención)** | `recepcion` | `OperadorRutaSur2026!` | Clientes, vehículos, contratos, registro de pagos, garantías/penalidades, emisión de constancia PDF y cierre de caja diario. Sin acceso a anulaciones, reportes gerenciales, usuarios, bitácora ni respaldos. |

> Las contraseñas de semilla pueden personalizarse en `.env` mediante `SEED_ADMIN_PASSWORD` y `SEED_OPERATOR_PASSWORD`. En el código fuente de producción no existe ninguna credencial ni secreto hardcodeado.

---

## 5. Seguridad y Soporte HTTPS TLS 1.2+ (`RNF-01`, `RNF-02`, `RNF-03`, `RNF-09`)

1. **Autenticación y Bloqueo (`RNF-01`)**: Contraseñas almacenadas con `bcryptjs` y bloqueo automático de la cuenta al acumular **5 intentos fallidos** consecutivos (`HTTP 423 Locked`), desbloqueable por el Administrador o al concluir la ventana `LOCKOUT_MINUTES`.
2. **Integridad Financiera (`RNF-03`)**: No existe operación `DELETE` física sobre pagos ni sobre bitácora. La anulación es exclusivamente lógica (`anulado = true`, motivo obligatorio, usuario Administrador y fecha/hora) y recalcula el saldo del contrato automáticamente.
3. **Protección de Datos Personales (`RNF-09`)**: El registro de clientes exige consentimiento informado explícito conforme a la **Ley N.° 29733**, almacenando el estado y la fecha del consentimiento.
4. **Habilitar HTTPS TLS 1.2+ en entorno local (`RNF-02`)**:
   ```bash
   # Generar certificado autofirmado local (certs/localhost-cert.pem y localhost-key.pem)
   npm run cert:gen
   ```
   Luego editar `.env`:
   ```env
   HTTPS_ENABLED=true
   SSL_KEY_PATH="./certs/localhost-key.pem"
   SSL_CERT_PATH="./certs/localhost-cert.pem"
   ```
   Compilar y ejecutar `npm run build && npm start`: el servidor arrancará con `https.createServer({ minVersion: 'TLSv1.2' })` en `https://localhost:4000`.
   Para despliegue en servidor público, se recomienda terminar TLS 1.2/1.3 con **Caddy** o **Nginx + Let's Encrypt** apuntando al puerto interno `4000`.

---

## 6. Documentación de Endpoints de la API REST

Todos los endpoints bajo `/api/*` (excepto `/api/health` y `/api/auth/login`) requieren cookie `HttpOnly` (`rutapagos_token`) o cabecera `Authorization: Bearer <token>`.

| Módulo | Método y Ruta | Rol | Requisitos / CU | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| Salud | `GET /api/health` | Público | `RNF-08` | Estado del servicio, BD y flag HTTPS |
| Auth | `POST /api/auth/login` | Público | `RF-11`, `RNF-01`, `CU01` | Autenticación con bloqueo tras 5 intentos fallidos |
| Auth | `POST /api/auth/logout` / `GET /api/auth/me` | Autenticado | `RF-11`, `CU01` | Cierre de sesión y verificación de usuario activo |
| Usuarios | `GET / POST /api/usuarios`, `PATCH /api/usuarios/:id` | **Admin** | `RF-12`, `CU14` | Crear, cambiar rol, activar/desactivar y desbloquear cuentas |
| Clientes | `GET / POST /api/clientes`, `PATCH /api/clientes/:id` | Op / Admin | `RF-05`, `RNF-09`, `CU02` | Directorio, alerta de DNI/RUC duplicado y consentimiento Ley 29733 |
| Clientes | `GET /api/clientes/verificar-documento?nroDocumento=` | Op / Admin | `RF-05`, `CU02` | Verificación en vivo de documento existente |
| Vehículos | `GET /api/vehiculos`, `POST / PATCH` (Admin) | Op / Admin | `RF-06`, `CU03` | Flota filtrable por estado (`DISPONIBLE`, `ALQUILADO`, `MANTENIMIENTO`) |
| Contratos | `GET / POST /api/contratos`, `PATCH /api/contratos/:id/estado` | Op / Admin | `RF-07`, `RF-02`, `CU04` | Registro con cálculo `días × tarifa` y resumen financiero en vivo |
| Pagos | `GET /api/pagos/metodos`, `POST /api/pagos/metodos` (Admin) | Op / Admin | `RF-01`, Riesgo #7 | Catálogo configurable de métodos de pago |
| Pagos | `GET /api/pagos/verificar-operacion?nro=` | Op / Admin | `RF-14`, `CU07` | Verificación en vivo de N.° de operación repetido |
| Pagos | `GET / POST /api/pagos` | Op / Admin | `RF-01`, `RF-02`, `RF-14`, `CU05`–`CU08` | Registra pago, custodia garantía y recalcula saldo automáticamente |
| Pagos | `GET /api/pagos/:id/constancia` | Op / Admin | `RF-03`, `CU09` | Descarga constancia oficial de pago en PDF |
| Pagos | `PATCH /api/pagos/:id/anular` | **Admin** | `RF-10`, `RNF-03`, `CU10` | Anulación lógica con motivo obligatorio y recálculo de saldo |
| Garantías | `PATCH /api/pagos/garantias/:id/devolver` | Op / Admin | `RF-08`, `CU08` | Marca garantía retenida como devuelta con fecha y usuario |
| Penalidades | `POST /api/pagos/contratos/:contratoId/penalidades` | Op / Admin | `RF-08`, `CU08` | Agrega penalidad/cobro adicional al total exigible del contrato |
| Caja | `GET /api/cierre-caja/resumen`, `POST /api/cierre-caja`, `GET /historial` | Op / Admin | `RF-04`, `CU11` | Consolidado diario por método, efectivo contado y diferencia en rojo |
| Reportes | `GET /api/reportes/ingresos` | **Admin** | `RF-09`, `CU12` | Ingresos vigentes filtrados por fecha, método y cliente |
| Reportes | `GET /api/reportes/saldos-pendientes` | **Admin** | `RF-16`, `CU12` | Contratos con saldo pendiente y antigüedad de la deuda en días |
| Exportación | `GET /api/reportes/export/excel` y `/export/pdf` | **Admin** | `RF-15`, `CU13` | Descarga fiel en `.xlsx` (2 hojas) y `.pdf` con filtros activos |
| Bitácora | `GET /api/bitacora` | **Admin** | `RF-13`, `CU15` | Consulta cronológica de auditoría inmutable |
| Respaldos | `GET /api/respaldos`, `POST /generar`, `/verificar`, `/restaurar`, `GET /:file/descargar` | **Admin** | `RF-17`, `RNF-04`, `CU16` | Respaldo `VACUUM INTO`, SHA-256, retención 30 días y restauración |

---

## 7. Pruebas Automatizadas y Verificación de Calidad

Ejecutar toda la suite automatizada (unitaria + integración sobre BD SQLite aislada temporal):

```bash
npm test
```

### Cobertura verificada (`28/28` pruebas aprobadas)
- **Pruebas unitarias (`SaldoCalculator` y `CierreCajaCalculator`)**: cálculo `días × tarifa`, recálculo de saldos tras pagos y anulaciones lógicas, separación de garantías retenidas/devueltas, suma de penalidades, precisión decimal en centavos, días de antigüedad de deuda y diferencias positivas/negativas en cierre de caja.
- **Pruebas de integración HTTP (`Supertest` + Prisma + SQLite)**:
  - Bloqueo automático al 5.° intento fallido de login (`423 ACCOUNT_LOCKED`) y reinicio exacto del contador tras expirar el bloqueo temporal (`AUD-01`).
  - Creación y desactivación inmediata de Operador (`403 ACCOUNT_INACTIVE`).
  - RBAC estricto (`403 Forbidden` al Operador en anulación, reportes, exportaciones, usuarios, bitácora y respaldos).
  - Consentimiento obligatorio Ley N.° 29733 y alerta de DNI duplicado en alta y edición (`409`, `AUD-09`).
  - Alerta y bloqueo por defecto de N.° de operación repetido insensible a mayúsculas y espacios (`409`, `AUD-05`).
  - Sincronización transaccional al anular pagos de tipo garantía/penalidad (`AUD-02`) y al reactivar contratos (`AUD-03`).
  - Validación estricta de fechas y rangos en filtros de reportes, pagos y bitácora (`400`, `AUD-06`).
  - Emisión binaria verificada de constancia PDF (`%PDF-`), reporte Excel (`PK`) y reporte PDF (`%PDF-`), registrando exportaciones en bitácora (`AUD-14`).
  - Ciclo real de **Respaldo -> Verificación SHA-256 -> Mutación -> Restauración** (incluso desde un Administrador creado después del respaldo, sin errores FK ni fuga de detalles internos, `AUD-04`).
- **Verificación en navegador real**: comprobado a `1366×768` (escritorio) y `360×740` (móvil) con **0 errores de consola**, **0 px de desborde horizontal** (`scrollWidth <= innerWidth`), modales de edición completos (clientes, vehículos, usuarios, métodos de pago), navegación RBAC diferenciada, **HTTPS TLS 1.3** probado en vivo y linter visual Hallmark (`0 FAIL`, `0 REFLEX`).

### Triaje de Dependencias (`npm audit --omit=dev`)
Se auditó el árbol de producción: las alertas transitivas reportadas por npm corresponden a `deepmerge-ts`/`effect` (solo CLI de desarrollo `@prisma/config` en Prisma 6), `uuid` en `exceljs`/`node-cron` (no se usan métodos `v3/v5/v6` con buffers externos) y `zod@3.x` (mitigado mediante límites `.max()` estrictos en todos los esquemas de entrada y `express.json({ limit: '2mb' })`). No se ejecuta `npm audit fix --force` para preservar la estabilidad de Prisma 6 y ExcelJS 4.

---

## 8. Trazabilidad de Git Flow y Versiones

- `v0.1.0`: Estructura monorepo, esquema relacional Prisma (12 tablas), migración inicial y semilla Ruta Sur (`feature/setup-bd-prisma`).
- `v0.2.0`: Autenticación JWT, bloqueo tras 5 intentos, RBAC, usuarios, bitácora base, clientes (Ley N.° 29733), vehículos, contratos y motor de saldos (`feature/auth-rbac-usuarios`, `feature/clientes-vehiculos-contratos`).
- `v0.3.0`: Pagos, anti-duplicado N.° de operación, anulación lógica, garantías/penalidades, constancia PDF, cierre de caja diario y reportes Excel/PDF (`feature/pagos-saldos-garantias`, `feature/cierre-caja-reportes-export`).
- `v1.0.0`: Bitácora API, respaldos/restauración (30 días), HTTPS TLS 1.2+, interfaz web responsive tema Cobalt (`>= 360px`), suite de 21 pruebas, ajustes visuales responsive (`fix/ui-responsive-polish`) y documentación inicial (`docs/readme-arquitectura-v1`).
- `v1.1.0`: Remediación completa de los 17 hallazgos de auditoría de sistemas (`fix/auditoria-backend-integridad`, `fix/auditoria-ui-edicion-ux`, `test/auditoria-regresion`): reinicio de contador tras bloqueo expirado, sincronización transaccional al anular garantías/penalidades y reactivar contratos, restauración segura sin fuga de errores Prisma, N.° operación case-insensitive, validación 400 de fechas, códigos correlativos atómicos, edición UI completa (clientes, vehículos, usuarios, métodos de pago), hora real de pago, desglose de reportes y 28/28 pruebas automatizadas aprobadas.
