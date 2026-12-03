-- Ejecutar en una transacción. Fuentes y coordenadas en docs/DATABASE.md.
CREATE TEMP TABLE catalogo_bolivia (
  departamento text NOT NULL,
  municipio text NOT NULL,
  localidad text NOT NULL,
  cuerpo text NOT NULL,
  tipo "TipoAgua" NOT NULL,
  latitud double precision NOT NULL,
  longitud double precision NOT NULL,
  descripcion text NOT NULL,
  PRIMARY KEY (departamento, municipio, localidad, cuerpo)
) ON COMMIT DROP;

INSERT INTO catalogo_bolivia VALUES
  ('Beni', 'Rurrenabaque', 'Rurrenabaque', 'Río Beni', 'RIO', -14.4453, -67.5333,
    'Tramo del río Beni en Rurrenabaque, en el piedemonte andino-amazónico. El marcador corresponde al sector de referencia de la Red Hidrológica Amazónica.'),
  ('Chuquisaca', 'Yotala', 'Ñucchu', 'Río Cachimayu', 'RIO', -19.20764, -65.28531,
    'Tramo del río Cachimayu en Ñucchu, dentro de la cuenca alta del Pilcomayo. El marcador toma como referencia la estación hidrométrica de Ñucchu.'),
  ('Cochabamba', 'Cochabamba', 'Cochabamba', 'Laguna Alalay', 'LAGO', -17.4075, -66.1388,
    'Laguna urbana ubicada al sudeste de la ciudad de Cochabamba. Es patrimonio natural y ecológico municipal.'),
  ('La Paz', 'Copacabana', 'Copacabana', 'Lago Titicaca', 'LAGO', -16.162, -69.093,
    'Sector boliviano del lago Titicaca frente a Copacabana. El lago se extiende entre Bolivia y Perú y forma parte de un sitio Ramsar. Fotografía de Copacabana y el Titicaca por P. Hughes, con licencia CC BY 4.0.'),
  ('Oruro', 'Oruro', 'Oruro', 'Lago Uru Uru', 'LAGO', -18.05, -67.0667,
    'Lago del Altiplano al sur de la ciudad de Oruro, integrado en el sitio Ramsar Lagos Poopó y Uru Uru.'),
  ('Pando', 'Cobija', 'Cobija', 'Río Acre', 'RIO', -11.009, -68.755,
    'Tramo del río Acre en Cobija, en la frontera con Brasil. El municipio cuenta con una estación hidrológica del SENAMHI en el Puente de la Amistad.'),
  ('Potosí', 'San Pablo de Lípez', 'Quetena Chico', 'Laguna Colorada', 'LAGO', -22.2175, -67.7970,
    'Laguna altoandina de la Reserva Nacional de Fauna Andina Eduardo Avaroa, incluida en el sitio Ramsar Los Lípez. Quetena Chico es una localidad de referencia del municipio.'),
  ('Santa Cruz', 'Santa Cruz de la Sierra', 'Guapilo', 'Laguna Guapilo II', 'LAGO', -17.7796, -63.0955,
    'Laguna urbana de regulación pluvial del sector Guapilo, en Santa Cruz de la Sierra. El marcador se ubica dentro del área delimitada en la ordenanza municipal.'),
  ('Tarija', 'Yunchará', 'Copacabana', 'Humedales de Tajzara', 'HUMEDAL', -21.7833, -65.1,
    'Conjunto de lagunas y humedales altoandinos de la cuenca de Tajzara, en Yunchará. El marcador representa el conjunto identificado por la Convención sobre los Humedales.');

SELECT pg_advisory_xact_lock(839001);

INSERT INTO departamentos (id, nombre)
SELECT gen_random_uuid(), departamento
FROM (SELECT DISTINCT departamento FROM catalogo_bolivia) AS nombres
ON CONFLICT DO NOTHING;

INSERT INTO municipios (id, nombre, "departamentoId")
SELECT gen_random_uuid(), nombres.municipio, d.id
FROM (SELECT DISTINCT departamento, municipio FROM catalogo_bolivia) AS nombres
JOIN departamentos d ON lower(btrim(d.nombre)) = lower(nombres.departamento)
ON CONFLICT DO NOTHING;

INSERT INTO comunidades (id, nombre, "municipioId")
SELECT gen_random_uuid(), nombres.localidad, m.id
FROM (SELECT DISTINCT departamento, municipio, localidad FROM catalogo_bolivia) AS nombres
JOIN departamentos d ON lower(btrim(d.nombre)) = lower(nombres.departamento)
JOIN municipios m ON m."departamentoId" = d.id AND lower(btrim(m.nombre)) = lower(nombres.municipio)
ON CONFLICT DO NOTHING;

INSERT INTO cuerpos_agua (id, nombre, tipo, descripcion, "comunidadId", latitud, longitud)
SELECT gen_random_uuid(), b.cuerpo, b.tipo, b.descripcion, c.id, b.latitud, b.longitud
FROM catalogo_bolivia b
JOIN departamentos d ON lower(btrim(d.nombre)) = lower(b.departamento)
JOIN municipios m ON m."departamentoId" = d.id AND lower(btrim(m.nombre)) = lower(b.municipio)
JOIN comunidades c ON c."municipioId" = m.id AND lower(btrim(c.nombre)) = lower(b.localidad)
WHERE NOT EXISTS (
    SELECT 1 FROM cuerpos_agua a
    WHERE a."comunidadId" = c.id AND lower(btrim(a.nombre)) = lower(b.cuerpo)
);
