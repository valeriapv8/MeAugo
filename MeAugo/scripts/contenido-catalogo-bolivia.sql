-- Ejecutar después de catalogo-bolivia.sql y de las migraciones, con psql --single-transaction.
SELECT pg_advisory_xact_lock(839001);

CREATE TEMP TABLE contenido_bolivia (
  departamento text NOT NULL,
  cuerpo text NOT NULL,
  analisis text NOT NULL,
  periodo text NOT NULL,
  hallazgo text NOT NULL,
  resultados text[] NOT NULL,
  fuente text NOT NULL,
  fuente_url text NOT NULL,
  articulo text NOT NULL,
  resumen text NOT NULL,
  contenido text NOT NULL,
  PRIMARY KEY (departamento, cuerpo)
) ON COMMIT DROP;

INSERT INTO contenido_bolivia VALUES
('Beni', 'Río Beni', 'Crecida del río Beni cerca de Rurrenabaque', '21 de enero de 1995',
 'El equipo de ORSTOM describió la crecida durante un recorrido desde Rurrenabaque. La altura se observó en la escala de Angosto del Bala y el informe la convirtió en una estimación de caudal.',
 ARRAY['Altura en la escala de Angosto del Bala · 5,5 m', 'Caudal estimado · aproximadamente 3 500 m³/s'],
 'Bernard Pouyaud, ORSTOM · informe de campaña',
 'https://horizon.documentation.ird.fr/exl-doc/pleins_textes/divers12-05/41245.pdf',
 'Cómo se estudian las crecidas del río Beni',
 'Una campaña hidrológica histórica muestra cómo se interpretan las alturas observadas cerca de Rurrenabaque.',
 E'En Rurrenabaque, conocer cómo crece el río Beni ayuda a preparar a las comunidades ribereñas. Una campaña de ORSTOM describió un recorrido en enero de 1995 en el que la crecida condicionó el acceso y las observaciones de los investigadores.\n\nEl informe registra tanto la altura de la escala en Angosto del Bala como el caudal que se estimó a partir de ella. La altura se lee en un punto fijo, mientras que el caudal expresa cuánto volumen atraviesa una sección por segundo. La ficha del río enlaza el informe y conserva ambas unidades.'),
('Chuquisaca', 'Río Cachimayu', 'Campaña de calidad del agua en el Cachimayu', '10 de septiembre de 2001',
 'El cuadro 2 registra una toma en Duraznillo, un punto del río distinto del marcador de Ñucchu. Los valores corresponden a la misma visita de campo.',
 ARRAY['Caudal · 2,48 m³/s', 'Turbidez · 17 UNT', 'Temperatura del agua · 17,0 °C', 'pH · 7,70', 'Oxígeno disuelto · 6,82 mg/L'],
 'Comisión Trinacional del Río Pilcomayo · cuadro 2',
 'https://www.pilcomayo.net/media/uploads/biblioteca/libro_764_MA-133.pdf#page=8',
 'El Cachimayu dentro de la cuenca del Pilcomayo',
 'El punto de Duraznillo muestra cómo una campaña de cuenca relaciona caudal, temperatura y química del agua.',
 E'La cuenca del Pilcomayo conecta ríos que se observan en estaciones distintas. La campaña de septiembre de 2001 ubicó un punto en Duraznillo sobre el Cachimayu y otro antes de la confluencia con el Pilcomayo.\n\nMedir el caudal y los parámetros del agua en la misma visita ayuda a interpretar las condiciones de ese tramo. Para comparar con un muestreo futuro en Ñucchu conviene comprobar la estación, la época del año y el método de medición.'),
('Cochabamba', 'Laguna Alalay', 'Parámetros fisicoquímicos en la laguna Alalay', '25 de febrero de 2019',
 'La tabla 1 del estudio de la UMSS presenta rangos observados en la laguna. Se conservan los límites publicados para la fecha indicada.',
 ARRAY['Temperatura · 20,7 a 22,1 °C', 'pH · 9,0 a 9,1', 'Oxígeno disuelto · 1,7 a 3,5 mg/L'],
 'Universidad Mayor de San Simón · tabla 1',
 'https://cienciaytecnologia.umss.edu.bo/index.php/cienciaytecnologia/article/download/1233/1284#page=3',
 'Qué muestran los rangos de la laguna Alalay',
 'Una campaña de la UMSS permite observar cómo varían el oxígeno, el pH y la temperatura dentro de una misma laguna.',
 E'La laguna Alalay es patrimonio natural y ecológico de Cochabamba. El estudio de la UMSS sobre nutrientes recoge mediciones fisicoquímicas en varias fechas y presenta rangos para cada visita.\n\nUn rango permite ver la diferencia entre los extremos observados sin resumir todo en un solo número. Al seguir el oxígeno disuelto a lo largo del tiempo, conviene revisar también la temperatura, la profundidad y la hora de toma. La ficha de Alalay incluye un ejemplo histórico con las unidades del estudio.'),
('La Paz', 'Lago Titicaca', 'Perfil fisicoquímico Copacabana–Achacachi', 'Campaña del 10 al 24 de julio de 2019',
 'La tabla 8 agrupa tres estaciones de la sección Copacabana–Achacachi del Lago Mayor. Se muestran los promedios de los registros a 0,5 m de profundidad.',
 ARRAY['Temperatura media · 12,6 °C', 'pH medio · 8,35', 'Oxígeno disuelto medio · 6,17 mg/L', 'Conductividad media · 1 541,7 µS/cm'],
 'Siguayro y Franco, Instituto del Mar del Perú · tabla 8',
 'https://repositorio.imarpe.gob.pe/server/api/core/bitstreams/81a44705-92bc-4d93-971f-57edc593f3f7/content#page=11',
 'Por qué importa la profundidad en el Titicaca',
 'Un estudio binacional muestra cómo comparar mediciones de la columna de agua en el sector de Copacabana.',
 E'La campaña binacional de julio de 2019 evaluó parámetros físicos y químicos en varias secciones del lago Titicaca. En el sector Copacabana–Achacachi, los investigadores agruparon lecturas de tres estaciones y publicaron promedios por profundidad.\n\nEl oxígeno y la temperatura pueden variar desde la superficie hacia el fondo. Registrar la profundidad permite comparar el mismo estrato entre campañas. La ficha de MeAugo presenta los valores históricos correspondientes a 0,5 m.'),
('Oruro', 'Lago Uru Uru', 'Arsénico en sedimentos del lago Uru Uru', 'Estudio publicado en 2020',
 'La investigación de Ghent University informa la concentración media de arsénico en las muestras de sedimento de Uru Uru. El resultado corresponde a sedimentos.',
 ARRAY['Concentración media de arsénico en sedimento · 101,6 mg/kg'],
 'Ghent University · Metal and metalloid accumulation, resultados de sedimento',
 'https://libstore.ugent.be/fulltxt/RUG01/002/839/625/RUG01-002839625_2020_0001_AC.pdf#page=63',
 'Qué aporta el estudio de sedimentos del Uru Uru',
 'El análisis de sedimentos complementa el monitoreo del agua y exige conservar el tipo de muestra y su unidad.',
 E'El lago Uru Uru forma parte del sitio Ramsar compartido con el lago Poopó. En un estudio de metales y metaloides, Ghent University comparó sedimentos tomados en Uru Uru con sedimentos de varios puntos del Titicaca.\n\nEn la ficha se muestra el promedio de arsénico que el trabajo reportó para Uru Uru. El sedimento se expresa en miligramos por kilogramo. Las mediciones disueltas en agua suelen usar miligramos por litro, de modo que cada dato debe interpretarse con su medio y su método.'),
('Pando', 'Río Acre', 'Crecida del río Acre en Cobija', 'Febrero de 2024',
 'La Agencia Boliviana de Información publicó la altura alcanzada durante el desborde, atribuida a información municipal de Cobija.',
 ARRAY['Altura reportada durante la crecida · aproximadamente 17 m'],
 'Agencia Boliviana de Información · declaración municipal de Cobija',
 'https://historico.abi.bo/index.php/noticias/sociedad/47668-cobija-es-declarado-zona-de-desastre-por-desborde-de-magnitud-del-rio-acre',
 'Leer el nivel del río Acre en Cobija',
 'La crecida de febrero de 2024 sirve para entender la diferencia entre nivel hidrométrico y caudal.',
 E'El río Acre forma parte de la frontera entre Cobija y Brasil. Durante la crecida de febrero de 2024, el municipio reportó una altura de alrededor de 17 m y declaró zona de desastre. La información quedó publicada en el reporte de la Agencia Boliviana de Información.\n\nLa altura expresa una lectura referida a una escala o referencia local. Para seguir la evolución de una crecida, conviene consultar la serie de la misma estación y los avisos oficiales vigentes.'),
('Potosí', 'Laguna Colorada', 'Temperatura, pH y conductividad en Laguna Colorada', '27 de abril de 2016 · 13:22',
 'La tabla 1 de Guédron y colaboradores documenta un punto del sector oeste identificado como LCW. Los valores pertenecen a la lectura de las 13:22.',
 ARRAY['Temperatura · 9,6 °C', 'pH · 8,1', 'Conductividad eléctrica · 182,5 mS/cm'],
 'Guédron y colaboradores · tabla 1, repositorio UMSA',
 'https://dipgis.umsa.bo/wp-content/uploads/2026/05/Guedron-et-al-2024.pdf#page=5',
 'Cómo interpretar la conductividad de Laguna Colorada',
 'La conductividad de una laguna salina se interpreta con su contexto, junto con el pH y la temperatura medidos.',
 E'Laguna Colorada forma parte del complejo altoandino de Los Lípez. El estudio de Guédron y colaboradores midió parámetros en varios sectores e identificó por separado estaciones del agua de la laguna y de sus manantiales.\n\nEn el punto occidental LCW se publicó una lectura de conductividad junto con temperatura y pH. La conductividad refleja la capacidad del agua para conducir electricidad y está influida por las sales disueltas. Para comparar registros se deben conservar las unidades y el tipo de sitio muestreado.'),
('Santa Cruz', 'Laguna Guapilo II', 'Inventario de peces de la laguna Guapilo', 'Junio y octubre de 2016 · marzo de 2017',
 'El equipo investigador muestreó tres puntos de la laguna urbana Guapilo. La tabla 1 lista las especies identificadas en las campañas.',
 ARRAY['13 especies de peces registradas', '9 familias', '5 órdenes', '3 puntos permanentes de muestreo', 'Profundidad descrita · 0,6 a 1,8 m'],
 'Ergueta y Blanco, revista Kempffiana · tabla 1',
 'https://museonoelkempff.org/sitio/Informacion/KEMPFFIANA/kempffiana14%281%29/7_Ergueta%26Blanco_2018_61-67.pdf',
 'La laguna Guapilo como hábitat urbano',
 'Un inventario de tres campañas documentó peces en una laguna integrada al drenaje pluvial de Santa Cruz de la Sierra.',
 E'La laguna Guapilo cumple una función de regulación pluvial en la ciudad y, al mismo tiempo, ofrece hábitat acuático. En 2016 y 2017 se muestrearon tres puntos y se aplicaron métodos de captura diferentes para las orillas y las zonas más profundas.\n\nEl inventario de Kempffiana registró 13 especies. Repetir un inventario con fechas y métodos comparables ayuda a distinguir los cambios de la comunidad de peces de las diferencias en el esfuerzo de muestreo.'),
('Tarija', 'Humedales de Tajzara', 'Monitoreo satelital de la laguna Pujzara', 'Junio de 2024',
 'El boletín de SENAMHI compara imágenes de junio de 2023 y 2024 para Pujzara, en la cuenca de Tajzara. Los resultados se expresan como observaciones derivadas de índices satelitales.',
 ARRAY['Espejo de agua · ligero aumento en el borde', 'NDWI · mayor presencia de agua hacia el centro y sureste de la imagen', 'NDMI · disminución de humedad en el noreste'],
 'SENAMHI y Ministerio de Medio Ambiente y Agua · boletín de junio de 2024',
 'https://senamhi.gob.bo/meteorologia/boletines/hidrologico/LagoTiticaca/2024/Julio/BOLETIN%20DE%20MONITOREO%20SATELITAL%20MENSUAL%20LAGOS%20Y%20LAGUNAS%20DE%20BOLIVIA%20JUNIO%202024.pdf#page=55',
 'Qué revelan las imágenes satelitales de Tajzara',
 'Los índices de agua y humedad ayudan a observar cambios en los bordes de la laguna Pujzara.',
 E'La cuenca de Tajzara reúne lagunas estacionales y permanentes en el municipio de Yunchará. El boletín de SENAMHI compara imágenes de dos junios para observar el agua y la humedad alrededor de Pujzara.\n\nLos índices satelitales ayudan a ubicar zonas donde conviene tomar mediciones de campo. Comparar imágenes de la misma época del año reduce diferencias estacionales y facilita comprobar cambios en el espejo de agua.');

CREATE TEMP TABLE contenido_bolivia_sitios ON COMMIT DROP AS
SELECT a.id AS cuerpo_id, b.*
FROM contenido_bolivia b
JOIN departamentos d ON d.nombre = b.departamento
JOIN municipios m ON m."departamentoId" = d.id
JOIN comunidades c ON c."municipioId" = m.id
JOIN cuerpos_agua a ON a."comunidadId" = c.id AND a.nombre = b.cuerpo AND a.estado = 'ACTIVO';

DO $contenido$
BEGIN
  IF EXISTS (
    SELECT b.departamento, b.cuerpo
    FROM contenido_bolivia b
    LEFT JOIN contenido_bolivia_sitios x USING (departamento, cuerpo)
    GROUP BY b.departamento, b.cuerpo
    HAVING count(x.cuerpo_id) <> 1
  ) THEN
    RAISE EXCEPTION 'Cada referencia debe corresponder a una ficha activa y única.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM usuarios WHERE activo AND rol = 'ADMINISTRATIVO') THEN
    RAISE EXCEPTION 'Se requiere una cuenta administrativa activa para la publicación editorial.';
  END IF;
END
$contenido$;

INSERT INTO analisis_documentales (id, "cuerpoId", titulo, periodo, resumen, resultados, fuente, "fuenteUrl")
SELECT gen_random_uuid(), cuerpo_id, analisis, periodo, hallazgo, resultados, fuente, fuente_url
FROM contenido_bolivia_sitios
ON CONFLICT ("cuerpoId", titulo) DO NOTHING;

WITH autor AS (
  SELECT id FROM usuarios WHERE activo AND rol = 'ADMINISTRATIVO' ORDER BY registrado, id LIMIT 1
),
publicados AS (
  INSERT INTO articulos (id, "cuerpoId", "autorId", titulo, resumen, contenido, "publicadoEn")
  SELECT gen_random_uuid(), b.cuerpo_id, autor.id, b.articulo, b.resumen, b.contenido, CURRENT_TIMESTAMP
  FROM contenido_bolivia_sitios b CROSS JOIN autor
  WHERE NOT EXISTS (SELECT 1 FROM articulos a WHERE a."cuerpoId" = b.cuerpo_id AND a.titulo = b.articulo)
  RETURNING id
)
INSERT INTO auditoria (id, "actorId", accion, entidad, "entidadId")
SELECT gen_random_uuid(), autor.id, 'CREAR', 'ARTICULO', p.id FROM publicados p CROSS JOIN autor;
