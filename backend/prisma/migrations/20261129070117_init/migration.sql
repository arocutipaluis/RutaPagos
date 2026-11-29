-- CreateTable
CREATE TABLE "usuarios" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "username" TEXT NOT NULL,
    "nombre_completo" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "rol" TEXT NOT NULL DEFAULT 'OPERADOR',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado" BOOLEAN NOT NULL DEFAULT false,
    "bloqueado_hasta" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tipo_documento" TEXT NOT NULL,
    "nro_documento" TEXT NOT NULL,
    "nombres_completos" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "licencia_conducir" TEXT NOT NULL,
    "correo" TEXT,
    "consentimiento_datos" BOOLEAN NOT NULL DEFAULT false,
    "fecha_consentimiento" DATETIME,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "vehiculos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "placa" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "anio" INTEGER NOT NULL,
    "color" TEXT,
    "tarifa_diaria" REAL NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'DISPONIBLE',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "contratos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codigo" TEXT NOT NULL,
    "cliente_id" INTEGER NOT NULL,
    "vehiculo_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "fecha_inicio" DATETIME NOT NULL,
    "fecha_fin" DATETIME NOT NULL,
    "dias" INTEGER NOT NULL,
    "tarifa_diaria" REAL NOT NULL,
    "monto_alquiler" REAL NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'VIGENTE',
    "observaciones" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "contratos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "contratos_vehiculo_id_fkey" FOREIGN KEY ("vehiculo_id") REFERENCES "vehiculos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "contratos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "metodos_pago" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "requiere_nro_operacion" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "codigo_constancia" TEXT NOT NULL,
    "contrato_id" INTEGER NOT NULL,
    "metodo_pago_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "monto" REAL NOT NULL,
    "fecha_pago" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nro_operacion" TEXT,
    "observacion" TEXT,
    "anulado" BOOLEAN NOT NULL DEFAULT false,
    "motivo_anulacion" TEXT,
    "fecha_anulacion" DATETIME,
    "usuario_anulacion_id" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pagos_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pagos_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "metodos_pago" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pagos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pagos_usuario_anulacion_id_fkey" FOREIGN KEY ("usuario_anulacion_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "garantias" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "contrato_id" INTEGER NOT NULL,
    "pago_id" INTEGER,
    "monto" REAL NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'RETENIDA',
    "fecha_retencion" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usuario_retencion_id" INTEGER NOT NULL,
    "fecha_devolucion" DATETIME,
    "usuario_devolucion_id" INTEGER,
    "observacion_devolucion" TEXT,
    CONSTRAINT "garantias_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "garantias_pago_id_fkey" FOREIGN KEY ("pago_id") REFERENCES "pagos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "garantias_usuario_retencion_id_fkey" FOREIGN KEY ("usuario_retencion_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "garantias_usuario_devolucion_id_fkey" FOREIGN KEY ("usuario_devolucion_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "penalidades" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "contrato_id" INTEGER NOT NULL,
    "concepto" TEXT NOT NULL,
    "monto" REAL NOT NULL,
    "fecha_registro" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "usuario_id" INTEGER NOT NULL,
    "observacion" TEXT,
    CONSTRAINT "penalidades_contrato_id_fkey" FOREIGN KEY ("contrato_id") REFERENCES "contratos" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "penalidades_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cierres_caja" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "fecha" TEXT NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "total_esperado" REAL NOT NULL,
    "total_contado_efectivo" REAL NOT NULL,
    "total_contado_general" REAL NOT NULL,
    "total_diferencia" REAL NOT NULL,
    "observaciones" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cierres_caja_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cierre_caja_detalles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "cierre_id" INTEGER NOT NULL,
    "metodo_pago_id" INTEGER NOT NULL,
    "esperado" REAL NOT NULL,
    "contado" REAL NOT NULL,
    "diferencia" REAL NOT NULL,
    CONSTRAINT "cierre_caja_detalles_cierre_id_fkey" FOREIGN KEY ("cierre_id") REFERENCES "cierres_caja" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cierre_caja_detalles_metodo_pago_id_fkey" FOREIGN KEY ("metodo_pago_id") REFERENCES "metodos_pago" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "bitacora" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "usuario_id" INTEGER,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT,
    "detalle" TEXT NOT NULL,
    "ip" TEXT,
    "fecha_hora" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bitacora_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "respaldos" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nombre_archivo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'MANUAL',
    "tamano_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "resumen_registros" TEXT NOT NULL,
    "usuario_id" INTEGER,
    "fecha_creacion" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ultima_verificacion" DATETIME,
    CONSTRAINT "respaldos_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_username_key" ON "usuarios"("username");

-- CreateIndex
CREATE INDEX "clientes_nro_documento_idx" ON "clientes"("nro_documento");

-- CreateIndex
CREATE INDEX "clientes_nombres_completos_idx" ON "clientes"("nombres_completos");

-- CreateIndex
CREATE UNIQUE INDEX "vehiculos_placa_key" ON "vehiculos"("placa");

-- CreateIndex
CREATE INDEX "vehiculos_estado_idx" ON "vehiculos"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "contratos_codigo_key" ON "contratos"("codigo");

-- CreateIndex
CREATE INDEX "contratos_cliente_id_idx" ON "contratos"("cliente_id");

-- CreateIndex
CREATE INDEX "contratos_vehiculo_id_idx" ON "contratos"("vehiculo_id");

-- CreateIndex
CREATE INDEX "contratos_estado_idx" ON "contratos"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "metodos_pago_codigo_key" ON "metodos_pago"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "pagos_codigo_constancia_key" ON "pagos"("codigo_constancia");

-- CreateIndex
CREATE INDEX "pagos_contrato_id_idx" ON "pagos"("contrato_id");

-- CreateIndex
CREATE INDEX "pagos_fecha_pago_idx" ON "pagos"("fecha_pago");

-- CreateIndex
CREATE INDEX "pagos_nro_operacion_idx" ON "pagos"("nro_operacion");

-- CreateIndex
CREATE INDEX "pagos_anulado_idx" ON "pagos"("anulado");

-- CreateIndex
CREATE UNIQUE INDEX "garantias_pago_id_key" ON "garantias"("pago_id");

-- CreateIndex
CREATE INDEX "garantias_contrato_id_idx" ON "garantias"("contrato_id");

-- CreateIndex
CREATE INDEX "garantias_estado_idx" ON "garantias"("estado");

-- CreateIndex
CREATE INDEX "penalidades_contrato_id_idx" ON "penalidades"("contrato_id");

-- CreateIndex
CREATE INDEX "cierres_caja_fecha_idx" ON "cierres_caja"("fecha");

-- CreateIndex
CREATE INDEX "bitacora_fecha_hora_idx" ON "bitacora"("fecha_hora");

-- CreateIndex
CREATE INDEX "bitacora_entidad_idx" ON "bitacora"("entidad");

-- CreateIndex
CREATE INDEX "bitacora_usuario_id_idx" ON "bitacora"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "respaldos_nombre_archivo_key" ON "respaldos"("nombre_archivo");

-- CreateIndex
CREATE INDEX "respaldos_fecha_creacion_idx" ON "respaldos"("fecha_creacion");
