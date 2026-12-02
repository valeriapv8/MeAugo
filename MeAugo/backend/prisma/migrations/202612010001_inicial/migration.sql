-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('ADMINISTRATIVO', 'TECNICO');

-- CreateEnum
CREATE TYPE "TipoAgua" AS ENUM ('RIO', 'ARROYO', 'LAGO', 'HUMEDAL');

-- CreateEnum
CREATE TYPE "EstadoCuerpo" AS ENUM ('ACTIVO', 'INACTIVO');

-- CreateEnum
CREATE TYPE "EstadoAnalisis" AS ENUM ('PENDIENTE', 'OBSERVADO', 'PUBLICADO');

-- CreateEnum
CREATE TYPE "ClasificacionTurbidez" AS ENUM ('MUY_CLARA', 'CLARA', 'LIGERAMENTE_TURBIA', 'TURBIA', 'MUY_TURBIA');

-- CreateEnum
CREATE TYPE "DestinoArchivo" AS ENUM ('GALERIA', 'MUESTREO');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "claveHash" VARCHAR(60) NOT NULL,
    "rol" "Rol" NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sesiones" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "expira" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sesiones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departamentos" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,

    CONSTRAINT "departamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "municipios" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "departamentoId" UUID NOT NULL,

    CONSTRAINT "municipios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comunidades" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "municipioId" UUID NOT NULL,

    CONSTRAINT "comunidades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuerpos_agua" (
    "id" UUID NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "tipo" "TipoAgua" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "comunidadId" UUID NOT NULL,
    "latitud" DOUBLE PRECISION NOT NULL,
    "longitud" DOUBLE PRECISION NOT NULL,
    "estado" "EstadoCuerpo" NOT NULL DEFAULT 'ACTIVO',
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cuerpos_agua_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salidas_campo" (
    "id" UUID NOT NULL,
    "fechaInicio" DATE NOT NULL,
    "fechaFinal" DATE NOT NULL,
    "descripcion" TEXT NOT NULL,
    "administrativoId" UUID NOT NULL,

    CONSTRAINT "salidas_campo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "salida_tecnicos" (
    "salidaId" UUID NOT NULL,
    "tecnicoId" UUID NOT NULL,

    CONSTRAINT "salida_tecnicos_pkey" PRIMARY KEY ("salidaId","tecnicoId")
);

-- CreateTable
CREATE TABLE "salida_cuerpos_agua" (
    "salidaId" UUID NOT NULL,
    "cuerpoId" UUID NOT NULL,

    CONSTRAINT "salida_cuerpos_agua_pkey" PRIMARY KEY ("salidaId","cuerpoId")
);

-- CreateTable
CREATE TABLE "analisis_muestreo" (
    "id" UUID NOT NULL,
    "tecnicoId" UUID NOT NULL,
    "salidaId" UUID NOT NULL,
    "cuerpoId" UUID NOT NULL,
    "fechaMuestreo" DATE NOT NULL,
    "observaciones" TEXT NOT NULL,
    "estado" "EstadoAnalisis" NOT NULL DEFAULT 'PENDIENTE',
    "comentarioRevision" TEXT,
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicadoEn" TIMESTAMP(3),
    "publicadoPorId" UUID,

    CONSTRAINT "analisis_muestreo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analisis_turbidez" (
    "analisisId" UUID NOT NULL,
    "ntu" DOUBLE PRECISION NOT NULL,
    "clasificacion" "ClasificacionTurbidez" NOT NULL,

    CONSTRAINT "analisis_turbidez_pkey" PRIMARY KEY ("analisisId")
);

-- CreateTable
CREATE TABLE "analisis_caudal" (
    "analisisId" UUID NOT NULL,
    "ancho" DOUBLE PRECISION NOT NULL,
    "profundidad" DOUBLE PRECISION NOT NULL,
    "velocidad" DOUBLE PRECISION NOT NULL,
    "area" DOUBLE PRECISION NOT NULL,
    "caudal" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "analisis_caudal_pkey" PRIMARY KEY ("analisisId")
);

-- CreateTable
CREATE TABLE "parametros_complementarios" (
    "analisisId" UUID NOT NULL,
    "ph" DOUBLE PRECISION,
    "oxigenoDisuelto" DOUBLE PRECISION,
    "temperatura" DOUBLE PRECISION,

    CONSTRAINT "parametros_complementarios_pkey" PRIMARY KEY ("analisisId")
);

-- CreateTable
CREATE TABLE "archivos" (
    "id" UUID NOT NULL,
    "usuarioId" UUID NOT NULL,
    "destino" "DestinoArchivo" NOT NULL,
    "mime" VARCHAR(32) NOT NULL,
    "tamanio" INTEGER NOT NULL,
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "archivos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuerpo_agua_archivos" (
    "cuerpoId" UUID NOT NULL,
    "archivoId" UUID NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "cuerpo_agua_archivos_pkey" PRIMARY KEY ("cuerpoId","archivoId")
);

-- CreateTable
CREATE TABLE "analisis_archivos" (
    "analisisId" UUID NOT NULL,
    "archivoId" UUID NOT NULL,
    "orden" INTEGER NOT NULL,

    CONSTRAINT "analisis_archivos_pkey" PRIMARY KEY ("analisisId","archivoId")
);

-- CreateTable
CREATE TABLE "articulos" (
    "id" UUID NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "resumen" VARCHAR(400) NOT NULL,
    "contenido" TEXT NOT NULL,
    "cuerpoId" UUID,
    "autorId" UUID NOT NULL,
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publicadoEn" TIMESTAMP(3),

    CONSTRAINT "articulos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "accion" VARCHAR(32) NOT NULL,
    "entidad" VARCHAR(40) NOT NULL,
    "entidadId" UUID NOT NULL,
    "registrado" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE INDEX "usuarios_rol_activo_idx" ON "usuarios"("rol", "activo");

-- CreateIndex
CREATE INDEX "sesiones_usuarioId_idx" ON "sesiones"("usuarioId");

-- CreateIndex
CREATE INDEX "sesiones_expira_idx" ON "sesiones"("expira");

-- CreateIndex
CREATE UNIQUE INDEX "departamentos_nombre_key" ON "departamentos"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "municipios_departamentoId_nombre_key" ON "municipios"("departamentoId", "nombre");

-- CreateIndex
CREATE UNIQUE INDEX "comunidades_municipioId_nombre_key" ON "comunidades"("municipioId", "nombre");

-- CreateIndex
CREATE INDEX "cuerpos_agua_estado_tipo_nombre_idx" ON "cuerpos_agua"("estado", "tipo", "nombre");

-- CreateIndex
CREATE INDEX "cuerpos_agua_comunidadId_idx" ON "cuerpos_agua"("comunidadId");

-- CreateIndex
CREATE INDEX "salidas_campo_fechaInicio_idx" ON "salidas_campo"("fechaInicio");

-- CreateIndex
CREATE INDEX "salida_tecnicos_tecnicoId_salidaId_idx" ON "salida_tecnicos"("tecnicoId", "salidaId");

-- CreateIndex
CREATE INDEX "salida_cuerpos_agua_cuerpoId_salidaId_idx" ON "salida_cuerpos_agua"("cuerpoId", "salidaId");

-- CreateIndex
CREATE INDEX "analisis_muestreo_tecnicoId_fechaMuestreo_idx" ON "analisis_muestreo"("tecnicoId", "fechaMuestreo");

-- CreateIndex
CREATE INDEX "analisis_muestreo_salidaId_idx" ON "analisis_muestreo"("salidaId");

-- CreateIndex
CREATE INDEX "analisis_muestreo_estado_fechaMuestreo_idx" ON "analisis_muestreo"("estado", "fechaMuestreo");

-- CreateIndex
CREATE INDEX "analisis_muestreo_cuerpoId_estado_fechaMuestreo_publicadoEn_idx" ON "analisis_muestreo"("cuerpoId", "estado", "fechaMuestreo", "publicadoEn");

-- CreateIndex
CREATE INDEX "archivos_usuarioId_idx" ON "archivos"("usuarioId");

-- CreateIndex
CREATE INDEX "archivos_registrado_idx" ON "archivos"("registrado");

-- CreateIndex
CREATE UNIQUE INDEX "cuerpo_agua_archivos_archivoId_key" ON "cuerpo_agua_archivos"("archivoId");

-- CreateIndex
CREATE UNIQUE INDEX "analisis_archivos_archivoId_key" ON "analisis_archivos"("archivoId");

-- CreateIndex
CREATE INDEX "articulos_publicadoEn_idx" ON "articulos"("publicadoEn");

-- CreateIndex
CREATE INDEX "articulos_cuerpoId_publicadoEn_idx" ON "articulos"("cuerpoId", "publicadoEn");

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidadId_registrado_idx" ON "auditoria"("entidad", "entidadId", "registrado");

-- AddForeignKey
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "municipios" ADD CONSTRAINT "municipios_departamentoId_fkey" FOREIGN KEY ("departamentoId") REFERENCES "departamentos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comunidades" ADD CONSTRAINT "comunidades_municipioId_fkey" FOREIGN KEY ("municipioId") REFERENCES "municipios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuerpos_agua" ADD CONSTRAINT "cuerpos_agua_comunidadId_fkey" FOREIGN KEY ("comunidadId") REFERENCES "comunidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salidas_campo" ADD CONSTRAINT "salidas_campo_administrativoId_fkey" FOREIGN KEY ("administrativoId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salida_tecnicos" ADD CONSTRAINT "salida_tecnicos_salidaId_fkey" FOREIGN KEY ("salidaId") REFERENCES "salidas_campo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salida_tecnicos" ADD CONSTRAINT "salida_tecnicos_tecnicoId_fkey" FOREIGN KEY ("tecnicoId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salida_cuerpos_agua" ADD CONSTRAINT "salida_cuerpos_agua_salidaId_fkey" FOREIGN KEY ("salidaId") REFERENCES "salidas_campo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salida_cuerpos_agua" ADD CONSTRAINT "salida_cuerpos_agua_cuerpoId_fkey" FOREIGN KEY ("cuerpoId") REFERENCES "cuerpos_agua"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "analisis_muestreo_tecnicoId_fkey" FOREIGN KEY ("tecnicoId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "analisis_muestreo_salidaId_fkey" FOREIGN KEY ("salidaId") REFERENCES "salidas_campo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "analisis_muestreo_cuerpoId_fkey" FOREIGN KEY ("cuerpoId") REFERENCES "cuerpos_agua"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "analisis_muestreo_publicadoPorId_fkey" FOREIGN KEY ("publicadoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_turbidez" ADD CONSTRAINT "analisis_turbidez_analisisId_fkey" FOREIGN KEY ("analisisId") REFERENCES "analisis_muestreo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_caudal" ADD CONSTRAINT "analisis_caudal_analisisId_fkey" FOREIGN KEY ("analisisId") REFERENCES "analisis_muestreo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parametros_complementarios" ADD CONSTRAINT "parametros_complementarios_analisisId_fkey" FOREIGN KEY ("analisisId") REFERENCES "analisis_muestreo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "archivos" ADD CONSTRAINT "archivos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuerpo_agua_archivos" ADD CONSTRAINT "cuerpo_agua_archivos_cuerpoId_fkey" FOREIGN KEY ("cuerpoId") REFERENCES "cuerpos_agua"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuerpo_agua_archivos" ADD CONSTRAINT "cuerpo_agua_archivos_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "archivos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_archivos" ADD CONSTRAINT "analisis_archivos_analisisId_fkey" FOREIGN KEY ("analisisId") REFERENCES "analisis_muestreo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analisis_archivos" ADD CONSTRAINT "analisis_archivos_archivoId_fkey" FOREIGN KEY ("archivoId") REFERENCES "archivos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articulos" ADD CONSTRAINT "articulos_cuerpoId_fkey" FOREIGN KEY ("cuerpoId") REFERENCES "cuerpos_agua"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "articulos" ADD CONSTRAINT "articulos_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Reglas de dominio adicionales al modelo Prisma. Las claves ya se han creado.
CREATE UNIQUE INDEX "departamento_nombre_normalizado" ON "departamentos" (lower(btrim("nombre")));
CREATE UNIQUE INDEX "municipio_nombre_normalizado" ON "municipios" ("departamentoId", lower(btrim("nombre")));
CREATE UNIQUE INDEX "comunidad_nombre_normalizado" ON "comunidades" ("municipioId", lower(btrim("nombre")));

ALTER TABLE "cuerpos_agua" ADD CONSTRAINT "coordenadas_validas"
  CHECK ("latitud" BETWEEN -90 AND 90 AND "longitud" BETWEEN -180 AND 180);
ALTER TABLE "salidas_campo" ADD CONSTRAINT "orden_fechas_salida" CHECK ("fechaFinal" >= "fechaInicio");
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "publicacion_consistente"
  CHECK (("estado" = 'PUBLICADO' AND "publicadoEn" IS NOT NULL AND "publicadoPorId" IS NOT NULL)
    OR ("estado" <> 'PUBLICADO' AND "publicadoEn" IS NULL AND "publicadoPorId" IS NULL));
ALTER TABLE "analisis_turbidez" ADD CONSTRAINT "ntu_valida" CHECK ("ntu" >= 0 AND "ntu" < 'Infinity'::float8);
ALTER TABLE "analisis_caudal" ADD CONSTRAINT "caudal_valido"
  CHECK ("ancho" > 0 AND "ancho" < 'Infinity'::float8 AND "profundidad" > 0 AND "profundidad" < 'Infinity'::float8
    AND "velocidad" >= 0 AND "velocidad" < 'Infinity'::float8 AND "area" > 0 AND "area" < 'Infinity'::float8
    AND "caudal" >= 0 AND "caudal" < 'Infinity'::float8);
ALTER TABLE "parametros_complementarios" ADD CONSTRAINT "parametros_validos"
  CHECK ("ph" BETWEEN 0 AND 14 AND "oxigenoDisuelto" >= 0 AND "oxigenoDisuelto" < 'Infinity'::float8
    AND "temperatura" > '-Infinity'::float8 AND "temperatura" < 'Infinity'::float8);
ALTER TABLE "archivos" ADD CONSTRAINT "archivo_tamanio_valido" CHECK ("tamanio" > 0);

ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "muestreo_tecnico_asignado"
  FOREIGN KEY ("salidaId", "tecnicoId") REFERENCES "salida_tecnicos" ("salidaId", "tecnicoId") ON DELETE RESTRICT;
ALTER TABLE "analisis_muestreo" ADD CONSTRAINT "muestreo_cuerpo_asignado"
  FOREIGN KEY ("salidaId", "cuerpoId") REFERENCES "salida_cuerpos_agua" ("salidaId", "cuerpoId") ON DELETE RESTRICT;
