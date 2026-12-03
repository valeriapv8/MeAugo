CREATE TABLE "analisis_documentales" (
    "id" UUID NOT NULL,
    "cuerpoId" UUID NOT NULL,
    "titulo" VARCHAR(160) NOT NULL,
    "periodo" VARCHAR(100) NOT NULL,
    "resumen" TEXT NOT NULL,
    "resultados" TEXT[] NOT NULL,
    "fuente" VARCHAR(160) NOT NULL,
    "fuenteUrl" TEXT NOT NULL,
    "publicadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "analisis_documentales_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "analisis_documentales_resultados_validos" CHECK (cardinality("resultados") > 0),
    CONSTRAINT "analisis_documentales_fuente_https" CHECK ("fuenteUrl" LIKE 'https://%')
);

CREATE UNIQUE INDEX "analisis_documentales_cuerpoId_titulo_key" ON "analisis_documentales"("cuerpoId", "titulo");

ALTER TABLE "analisis_documentales" ADD CONSTRAINT "analisis_documentales_cuerpoId_fkey"
    FOREIGN KEY ("cuerpoId") REFERENCES "cuerpos_agua"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
