-- Ejecutar después de migrar y cargar el catálogo editorial. Referencias en docs/DATABASE.md.
SELECT pg_advisory_xact_lock(839001);

CREATE TEMP TABLE mediciones_bolivia (
  departamento text NOT NULL,
  cuerpo text NOT NULL,
  titulo text NOT NULL,
  registros jsonb NOT NULL CHECK (jsonb_array_length(registros) > 0),
  PRIMARY KEY (departamento, cuerpo)
) ON COMMIT DROP;

INSERT INTO mediciones_bolivia VALUES
('Beni', 'Río Beni', 'Crecida del río Beni cerca de Rurrenabaque', $registros$
[
  {
    "fecha":"1995-01-21","sitio":"Angosto del Bala","tipo":"Campo",
    "detalle":"Observación de ORSTOM durante la crecida. El caudal se estimó a partir de la lectura de la escala.",
    "mediciones":[
      {"parametro":"Nivel","unidad":"m","valor":5.5},
      {"parametro":"Caudal estimado","unidad":"m³/s","valor":3500}
    ]
  },
  {
    "fecha":"2025-03-05","sitio":"Estación Rurrenabaque","tipo":"Informe",
    "detalle":"Lectura de la escala hidrométrica del SENAMHI.",
    "mediciones":[
      {"parametro":"Nivel de escala","unidad":"cm","valor":393}
    ]
  },
  {
    "fecha":"2025-03-06","sitio":"Estación Rurrenabaque","tipo":"Informe",
    "detalle":"El boletín del SENAMHI registró un descenso de 27 cm respecto del día anterior.",
    "mediciones":[
      {"parametro":"Nivel de escala","unidad":"cm","valor":366}
    ]
  }
]
$registros$),
('Chuquisaca', 'Río Cachimayu', 'Campaña de calidad del agua en el Cachimayu', $registros$
[
  {
    "fecha":"1984-01","sitio":"Estación Ñucchu","tipo":"Informe",
    "detalle":"Caudal medio mensual en la serie histórica revisada por SENAMHI, IRD e IHH.",
    "mediciones":[
      {"parametro":"Caudal medio mensual","unidad":"m³/s","valor":61.33}
    ]
  },
  {
    "fecha":"1984-02","sitio":"Estación Ñucchu","tipo":"Informe",
    "detalle":"Caudal medio mensual en la serie histórica revisada por SENAMHI, IRD e IHH.",
    "mediciones":[
      {"parametro":"Caudal medio mensual","unidad":"m³/s","valor":49.11}
    ]
  },
  {
    "fecha":"1984-03","sitio":"Estación Ñucchu","tipo":"Informe",
    "detalle":"Caudal medio mensual en la serie histórica revisada por SENAMHI, IRD e IHH.",
    "mediciones":[
      {"parametro":"Caudal medio mensual","unidad":"m³/s","valor":43.7}
    ]
  },
  {
    "fecha":"2001-09-10","sitio":"Antes de la confluencia con el Pilcomayo","tipo":"Campo",
    "detalle":"Toma de las 15:30 del cuadro 2 de la Comisión Trinacional del Río Pilcomayo.",
    "mediciones":[
      {"parametro":"Caudal","unidad":"m³/s","valor":2.95},
      {"parametro":"Temperatura del agua","unidad":"°C","valor":22},
      {"parametro":"Turbidez","unidad":"UNT","valor":6.1},
      {"parametro":"pH","unidad":"","valor":8.7},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":7.8}
    ]
  },
  {
    "fecha":"2001-09-10","sitio":"Duraznillo","tipo":"Campo",
    "detalle":"Toma de las 08:30 del cuadro 2 de la misma campaña. El estudio expresa la turbidez en UNT.",
    "mediciones":[
      {"parametro":"Caudal","unidad":"m³/s","valor":2.48},
      {"parametro":"Temperatura del agua","unidad":"°C","valor":17},
      {"parametro":"Turbidez","unidad":"UNT","valor":17},
      {"parametro":"pH","unidad":"","valor":7.7},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":6.82}
    ]
  }
]
$registros$),
('Cochabamba', 'Laguna Alalay', 'Parámetros fisicoquímicos en la laguna Alalay', $registros$
[
  {
    "fecha":"2019-02-05","sitio":"Laguna Alalay","tipo":"Campo",
    "detalle":"Rangos de la visita publicados en la tabla 1 del estudio de la UMSS.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":18.4,"maximo":19.2},
      {"parametro":"pH","unidad":"","valor":9,"maximo":9.1},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":2.1,"maximo":2.9}
    ]
  },
  {
    "fecha":"2019-02-25","sitio":"Laguna Alalay","tipo":"Campo",
    "detalle":"Rangos de la visita publicados en la tabla 1 del estudio de la UMSS.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":20.7,"maximo":22.1},
      {"parametro":"pH","unidad":"","valor":9,"maximo":9.1},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":1.7,"maximo":3.5}
    ]
  },
  {
    "fecha":"2020-11-05","sitio":"Laguna Alalay","tipo":"Campo",
    "detalle":"Rangos de temperatura, pH y oxígeno disuelto publicados por la UMSS para esta visita.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":14.2,"maximo":23.5},
      {"parametro":"pH","unidad":"","valor":9.6,"maximo":9.7},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":2.5,"maximo":3.5}
    ]
  }
]
$registros$),
('La Paz', 'Lago Titicaca', 'Perfil fisicoquímico Copacabana–Achacachi', $registros$
[
  {
    "fecha":"2019-07","sitio":"Copacabana–Achacachi · 0,5 m","tipo":"Campo",
    "detalle":"Promedio de tres estaciones a 0,5 m de profundidad. Campaña binacional de IMARPE del 10 al 24 de julio de 2019.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":12.6},
      {"parametro":"pH","unidad":"","valor":8.35},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":6.17},
      {"parametro":"Conductividad","unidad":"µS/cm","valor":1541.7}
    ]
  },
  {
    "fecha":"2019-07","sitio":"Copacabana–Achacachi · 10 m","tipo":"Campo",
    "detalle":"Promedio de tres estaciones a 10 m de profundidad en la misma campaña de IMARPE.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":12.5},
      {"parametro":"pH","unidad":"","valor":8.41},
      {"parametro":"Oxígeno disuelto","unidad":"mg/L","valor":5.9},
      {"parametro":"Conductividad","unidad":"µS/cm","valor":1516}
    ]
  },
  {
    "fecha":"2025-06-20","sitio":"Estación Huatajata","tipo":"Informe",
    "detalle":"Lectura hidrométrica del SENAMHI a las 08:00, con referencia de escala y cota absoluta.",
    "mediciones":[
      {"parametro":"Nivel de escala","unidad":"m","valor":3.92},
      {"parametro":"Cota","unidad":"m s. n. m.","valor":3808.327}
    ]
  },
  {
    "fecha":"2025-08-22","sitio":"Estación Huatajata","tipo":"Informe",
    "detalle":"Lectura de las 08:00. El boletín del SENAMHI reportó un descenso de 3 cm respecto de la semana anterior.",
    "mediciones":[
      {"parametro":"Nivel de escala","unidad":"m","valor":3.68},
      {"parametro":"Cota","unidad":"m s. n. m.","valor":3808.087}
    ]
  }
]
$registros$),
('Oruro', 'Lago Uru Uru', 'Arsénico en sedimentos del lago Uru Uru', $registros$
[
  {
    "fecha":"1992-03-15","sitio":"Lago Uru Uru · estación 10","tipo":"Campo",
    "detalle":"Mediciones realizadas en agua durante las campañas del estudio hidroquímico del sistema Titicaca–Desaguadero–Poopó–Salar de Coipasa.",
    "mediciones":[
      {"parametro":"Conductividad de campo","unidad":"mS/cm","valor":19.5},
      {"parametro":"pH","unidad":"","valor":10.02}
    ]
  },
  {
    "fecha":"1992-07-13","sitio":"Lago Uru Uru · estación 10","tipo":"Campo",
    "detalle":"Mediciones realizadas en agua durante las campañas del estudio hidroquímico del sistema Titicaca–Desaguadero–Poopó–Salar de Coipasa.",
    "mediciones":[
      {"parametro":"Conductividad de campo","unidad":"mS/cm","valor":57},
      {"parametro":"pH","unidad":"","valor":8.08}
    ]
  },
  {
    "fecha":"1992-12-07","sitio":"Lago Uru Uru · estación 10","tipo":"Campo",
    "detalle":"Mediciones realizadas en agua durante las campañas del estudio hidroquímico del sistema Titicaca–Desaguadero–Poopó–Salar de Coipasa.",
    "mediciones":[
      {"parametro":"Conductividad de campo","unidad":"mS/cm","valor":4.66},
      {"parametro":"pH","unidad":"","valor":8.43}
    ]
  },
  {
    "fecha":"2020","sitio":"Lago Uru Uru · sedimentos","tipo":"Informe",
    "detalle":"Año de publicación de la investigación de Ghent University. El valor es el promedio de arsénico de las muestras de sedimento.",
    "mediciones":[
      {"parametro":"Arsénico medio en sedimento","unidad":"mg/kg","valor":101.6}
    ]
  }
]
$registros$),
('Pando', 'Río Acre', 'Crecida del río Acre en Cobija', $registros$
[
  {
    "fecha":"2024-02-29","sitio":"Cobija · crecida de febrero","tipo":"Informe",
    "detalle":"Altura aproximada durante la crecida, comunicada por el municipio el 29 de febrero a través de la Agencia Boliviana de Información.",
    "mediciones":[
      {"parametro":"Altura aproximada","unidad":"m","valor":17}
    ]
  },
  {
    "fecha":"2024-12-27","sitio":"Cobija","tipo":"Informe",
    "detalle":"Lectura hidrométrica del SENAMHI para el viernes 27, publicada por Ahora El Pueblo el 28 de diciembre.",
    "mediciones":[
      {"parametro":"Nivel hidrométrico","unidad":"m","valor":9.9}
    ]
  }
]
$registros$),
('Potosí', 'Laguna Colorada', 'Temperatura, pH y conductividad en Laguna Colorada', $registros$
[
  {
    "fecha":"2016-04-27","sitio":"Sector oeste · LCW","tipo":"Campo",
    "detalle":"Lectura de las 13:22 del punto occidental registrado por Guédron y colaboradores.",
    "mediciones":[
      {"parametro":"Temperatura del agua","unidad":"°C","valor":9.6},
      {"parametro":"pH","unidad":"","valor":8.1},
      {"parametro":"Conductividad eléctrica","unidad":"mS/cm","valor":182.5}
    ]
  },
  {
    "fecha":"2016-04-27","sitio":"Sector este · LCE","tipo":"Campo",
    "detalle":"Lectura de las 17:53 del punto oriental registrado por Guédron y colaboradores.",
    "mediciones":[
      {"parametro":"pH","unidad":"","valor":8.1},
      {"parametro":"Conductividad eléctrica","unidad":"mS/cm","valor":172.8}
    ]
  },
  {
    "fecha":"2016-04-28","sitio":"Sector este · LCE","tipo":"Campo",
    "detalle":"Lectura de las 10:01 en el mismo punto oriental. La tabla informa conductividad para esta lectura.",
    "mediciones":[
      {"parametro":"Conductividad eléctrica","unidad":"mS/cm","valor":246.2}
    ]
  }
]
$registros$),
('Santa Cruz', 'Laguna Guapilo II', 'Inventario de peces de la laguna Guapilo', $registros$
[
  {
    "fecha":"2016-06","sitio":"Laguna Guapilo II","tipo":"Campaña",
    "detalle":"Primera visita a los tres puntos del inventario de peces. Los resultados se publicaron de forma acumulada para las tres visitas.",
    "mediciones":[]
  },
  {
    "fecha":"2016-10","sitio":"Laguna Guapilo II","tipo":"Campaña",
    "detalle":"Segunda visita del inventario de peces de Ergueta y Blanco.",
    "mediciones":[]
  },
  {
    "fecha":"2017-03","sitio":"Laguna Guapilo II","tipo":"Campaña",
    "detalle":"Última visita del inventario. Los conteos de especies, familias y órdenes agrupan las tres visitas. La profundidad descrita abarca de la orilla al centro.",
    "mediciones":[
      {"parametro":"Especies de peces","unidad":"","valor":13},
      {"parametro":"Familias de peces","unidad":"","valor":9},
      {"parametro":"Órdenes de peces","unidad":"","valor":5},
      {"parametro":"Profundidad descrita","unidad":"m","valor":0.6,"maximo":1.8}
    ]
  }
]
$registros$),
('Tarija', 'Humedales de Tajzara', 'Monitoreo satelital de la laguna Pujzara', $registros$
[
  {
    "fecha":"1985","sitio":"Cuenca de Tajzara","tipo":"Observación satelital",
    "detalle":"Superficie anual publicada por el IISEC a partir de MapBiomas Bolivia, colección 2 de agua.",
    "mediciones":[
      {"parametro":"Superficie de agua","unidad":"ha","valor":1409}
    ]
  },
  {
    "fecha":"2023","sitio":"Cuenca de Tajzara","tipo":"Observación satelital",
    "detalle":"Superficie anual publicada por el IISEC a partir de MapBiomas Bolivia, colección 2 de agua.",
    "mediciones":[
      {"parametro":"Superficie de agua","unidad":"ha","valor":854}
    ]
  },
  {
    "fecha":"2000","sitio":"Lagos permanentes de Tajzara","tipo":"Informe",
    "detalle":"La ficha Ramsar documenta las superficies de los dos lagos permanentes y la riqueza de aves acuáticas del sitio.",
    "mediciones":[
      {"parametro":"Superficie de los lagos permanentes","unidad":"ha","valor":350,"maximo":800},
      {"parametro":"Especies de aves","unidad":"","valor":40}
    ]
  },
  {
    "fecha":"2024-06","sitio":"Laguna Pujzara","tipo":"Observación satelital",
    "detalle":"Comparación del SENAMHI con junio de 2023. El espejo de agua aumentó ligeramente en el borde. El NDWI mostró mayor presencia de agua hacia el centro y sureste y el NDMI indicó menor humedad al noreste.",
    "mediciones":[]
  }
]
$registros$);

CREATE TEMP TABLE mediciones_bolivia_destinos ON COMMIT DROP AS
SELECT b.departamento, b.cuerpo, ad.id, b.registros
FROM mediciones_bolivia b
JOIN departamentos d ON d.nombre = b.departamento
JOIN municipios m ON m."departamentoId" = d.id
JOIN comunidades c ON c."municipioId" = m.id
JOIN cuerpos_agua a ON a."comunidadId" = c.id AND a.nombre = b.cuerpo AND a.estado = 'ACTIVO'
JOIN analisis_documentales ad ON ad."cuerpoId" = a.id AND ad.titulo = b.titulo;

DO $mediciones$
BEGIN
  IF EXISTS (
    SELECT b.departamento, b.cuerpo
    FROM mediciones_bolivia b
    LEFT JOIN mediciones_bolivia_destinos x USING (departamento, cuerpo)
    GROUP BY b.departamento, b.cuerpo
    HAVING count(x.id) <> 1
  ) THEN
    RAISE EXCEPTION 'Cada conjunto de mediciones debe corresponder a un análisis documental único.';
  END IF;
END
$mediciones$;

UPDATE analisis_documentales ad
SET registros = x.registros
FROM mediciones_bolivia_destinos x
WHERE ad.id = x.id AND ad.registros IS DISTINCT FROM x.registros;

UPDATE articulos a
SET contenido = replace(a.contenido, 'La ficha del río enlaza el informe y conserva ambas unidades.', 'La ficha del río conserva ambas unidades.')
FROM analisis_documentales ad
JOIN mediciones_bolivia_destinos x ON x.id = ad.id AND x.departamento = 'Beni'
WHERE a."cuerpoId" = ad."cuerpoId" AND a.titulo = 'Cómo se estudian las crecidas del río Beni'
  AND strpos(a.contenido, 'La ficha del río enlaza el informe y conserva ambas unidades.') > 0;
