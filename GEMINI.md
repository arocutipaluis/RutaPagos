# Reglas del Proyecto — RutaPagos (Proyecto Villalobos)

Este espacio de trabajo corresponde al desarrollo completo desde cero del sistema **RutaPagos** para *Ruta Sur Alquiler de Autos* (Moquegua), tomando como especificación oficial el archivo `SRS2_RutaPagos_Villalobos.pdf` ubicado en la raíz del proyecto.

## Contexto y Objetivo Académico
- **Curso**: Ingeniería de Software — Universidad Nacional de Moquegua (UNAM).
- **Docente**: Dr. Ruso Alexander Morales Gonzales.
- **Estudiante / Desarrollador**: Luis Arocutipa (`arocutipaluis`).
- **Propósito**: Implementar el software cumpliendo el **100% de los 17 Requisitos Funcionales (RF-01 a RF-17)** y **10 Requisitos No Funcionales (RNF-01 a RNF-10)** del SRS2 de nuestro par, aplicando estándares de ingeniería de software que superen la **Auditoría Cruzada de Desarrollo y Calidad de Software**.

## Principios Obligatorios de Construcción
1. **Naturaleza Web Responsive**: El sistema debe ser una **aplicación web** accesible desde PC y celular (**>= 360 px de ancho** según `RNF-06`), íntegramente en español y utilizando la terminología del negocio (*Contratos, Adelanto, Saldo, Garantía, Penalidad, Cierre de caja, Bitácora*).
2. **Arquitectura Limpia / en Capas (`RNF-10`)**: Mantener separación estricta entre Presentación (UI/Vistas), Controladores/Rutas API, Servicios de Lógica de Negocio (especialmente cálculo de saldos, anulación lógica, cierre de caja, anti-duplicados de N.° de operación, bloqueos tras 5 intentos fallidos) y Capa de Acceso a Datos / Persistencia. Aplicar principios **SOLID**, **DRY** y **KISS**.
3. **Seguridad desde el Diseño**:
   - Cero credenciales, claves secretas o cadenas de conexión hardcodeadas; usar `.env` y proveer `.env.example` documentado.
   - Hash seguro de contraseñas (`bcrypt` / `argon2` / `PBKDF2`) + bloqueo tras **5 intentos fallidos** (`RNF-01`).
   - Prohibido eliminar registros de pagos físicamente; usar **anulación lógica** con motivo, fecha/hora y usuario Administrador (`RF-10`, `RNF-03`) y registrar cada acción crítica en `bitacora` (`RF-13`).
   - Cumplir la **Ley N.° 29733** en la gestión de clientes (aviso/consentimiento de tratamiento de datos y confidencialidad de DNI/RUC y licencia).
4. **Git Flow y Trazabilidad**:
   - Usar ramas reales (`main`, `develop`, `feature/*`, `fix/*`) y mensajes en formato *Conventional Commits* (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`).
   - Nota de entorno Windows local: si `git` no está en el `PATH`, usar `"C:\Users\Usuario\AppData\Local\GitHubDesktop\app-3.6.5\resources\app\git\cmd\git.exe"`. Si usas Node/npm desde PowerShell, invocar `npm.cmd` / `npx.cmd` debido a la ExecutionPolicy de Windows.
5. **Verificación y Pruebas Automatizadas**:
   - Incluir pruebas unitarias y de integración que cubran el cálculo de saldos, prevención de N.° de operación duplicado, bloqueo por 5 intentos fallidos, RBAC (Operador vs Administrador) y casos esquina.
   - Redactar un `README.md` que permita clonar, configurar `.env`, migrar/iniciar BD, sembrar datos de prueba (con credenciales de prueba para Administrador y Operador) y ejecutar el proyecto desde cero sin fallos.
