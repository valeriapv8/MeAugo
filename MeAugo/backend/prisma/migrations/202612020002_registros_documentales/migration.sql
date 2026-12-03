ALTER TABLE "analisis_documentales"
  ADD COLUMN "registros" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT "analisis_documentales_registros_validos" CHECK (jsonb_typeof("registros") = 'array');
