# Base de datos

PostgreSQL 16 usa UUID para las entidades de dominio. La migración versionada crea claves foráneas, índices para filtros, restricciones de mediciones, unicidad insensible a mayúsculas en la jerarquía y llaves compuestas para la asignación de cada muestreo. Las bajas de usuarios conservan todos los registros históricos.

```mermaid
erDiagram
    USUARIOS ||--o{ SESIONES : inicia
    USUARIOS ||--o{ SALIDAS_CAMPO : registra
    USUARIOS ||--o{ SALIDA_TECNICOS : participa
    USUARIOS ||--o{ ANALISIS_MUESTREO : mide_o_publica
    USUARIOS ||--o{ ARCHIVOS : carga
    USUARIOS ||--o{ ARTICULOS : redacta
    USUARIOS ||--o{ AUDITORIA : actua
    DEPARTAMENTOS ||--o{ MUNICIPIOS : contiene
    MUNICIPIOS ||--o{ COMUNIDADES : contiene
    COMUNIDADES ||--o{ CUERPOS_AGUA : ubica
    SALIDAS_CAMPO ||--o{ SALIDA_TECNICOS : asigna
    SALIDAS_CAMPO ||--o{ SALIDA_CUERPOS_AGUA : incluye
    CUERPOS_AGUA ||--o{ SALIDA_CUERPOS_AGUA : se_evalua
    SALIDA_TECNICOS ||--o{ ANALISIS_MUESTREO : autoriza_tecnico
    SALIDA_CUERPOS_AGUA ||--o{ ANALISIS_MUESTREO : autoriza_cuerpo
    CUERPOS_AGUA ||--o{ ANALISIS_DOCUMENTALES : documenta
    ANALISIS_MUESTREO ||--o| ANALISIS_TURBIDEZ : registra
    ANALISIS_MUESTREO ||--o| ANALISIS_CAUDAL : registra
    ANALISIS_MUESTREO ||--o| PARAMETROS_COMPLEMENTARIOS : registra
    CUERPOS_AGUA ||--o{ CUERPO_AGUA_ARCHIVOS : galeria
    ANALISIS_MUESTREO ||--o{ ANALISIS_ARCHIVOS : evidencia
    ARCHIVOS ||--o| CUERPO_AGUA_ARCHIVOS : asociado
    ARCHIVOS ||--o| ANALISIS_ARCHIVOS : asociado
    CUERPOS_AGUA o|--o{ ARTICULOS : relacionado
```

- `salida_tecnicos` y `salida_cuerpos_agua` tienen claves primarias compuestas. Las claves foráneas adicionales en `analisis_muestreo` referencian estas mismas combinaciones.
- Las mediciones tienen una fila por análisis y tipo. La API crea las filas de turbidez y caudal en la misma transacción que el análisis. Los parámetros complementarios pueden omitirse.
- Los archivos tienen metadatos y un titular. Sus tablas de asociación preservan el orden. La eliminación de huérfanos exige ausencia de asociaciones y antigüedad suficiente.
- `auditoria` conserva el actor y la operación dentro de la transacción de negocio. Los identificadores de recursos permanecen disponibles para auditoría después de eliminar una programación o artículo.
- Los filtros usan índices por ámbito geográfico, cuerpo y publicación, técnico y fecha, y rol/estado. Fechas de campo se guardan como `DATE`. Instantes de publicación y sesión se registran por separado.

## Migraciones

```powershell
npm run generate -w backend
npm run migrate -w backend
```

Para los servicios Compose, el backend ejecuta `migrate deploy` después del inicio saludable de PostgreSQL. El CD también aplica las migraciones antes de actualizar la aplicación. El seed de demostración requiere una ejecución explícita en modo desarrollo. [Despliegue](DEPLOYMENT.md) · [Demostración](DEMO.md)

## Mediciones y fuentes

| Parámetro | Unidad y fundamento | Método documentado |
| --- | --- | --- |
| Turbidez | NTU. Dispersión de la luz por partículas en suspensión. | Nefelometría con calibración y comparación de luz dispersada con una referencia. EPA 180.1 documenta un intervalo directo del método de hasta 40 NTU y dilución para valores mayores. [EPA 180.1](https://www.epa.gov/sites/default/files/2015-08/documents/method_180-1_1993.pdf) |
| pH | Adimensional. Indica actividad de iones hidrógeno. El formulario admite de 0 a 14. | Electrodo calibrado con soluciones tampón que abarquen el pH esperado. Registrar temperatura y esperar estabilización. [USGS A6.4](https://www.usgs.gov/publications/chapter-a64-measurement-ph) |
| Oxígeno disuelto | mg/L. Concentración de oxígeno disponible en el agua. | Sonda óptica o electroquímica calibrada, considerando temperatura, presión y salinidad. [USGS A6.2](https://www.usgs.gov/publications/chapter-a62-dissolved-oxygen) |
| Temperatura | °C. Condición física del agua al medir. | Medición in situ con termómetro o sonda verificada en un punto representativo. Esperar la estabilización de la lectura. [USGS A6.1](https://www.usgs.gov/publications/temperature-0) |

Los límites académicos de turbidez son `[0,1)` muy clara, `[1,5)` clara, `[5,10)` ligeramente turbia, `[10,50]` turbia y `(50,+∞)` muy turbia. El caudal utiliza área = ancho × profundidad media y caudal = área × velocidad media.

Determinar si el agua es apta para consumo requiere análisis adicionales y criterios sanitarios aplicables. [OMS, turbidez y seguridad del agua](https://www.who.int/publications-detail-redirect/WHO-FWC-WSH-17.01)

## Catálogo inicial de Bolivia

El catálogo incluye una ficha por departamento. Los marcadores son puntos geográficos de referencia, y la localidad asociada indica el sector o la población de referencia en cada municipio.

| Departamento | Municipio · localidad | Cuerpo de agua | Latitud, longitud | Fuentes |
| --- | --- | --- | --- | --- |
| Beni | Rurrenabaque · Rurrenabaque | Río Beni | −14.4453, −67.5333 | [SENAMHI](https://noticias.senamhi.gob.bo/fortaleciendo-el-monitoreo-hidrico-en-la-amazonia-senamhi-realiza-el-aforo-de-caudales-y-medicion-de-nivel-en-el-rio-beni-en-rurrenabaque/) · [Red Amazónica, OTCA](https://otca.org/recursoshidricos/wp-content/uploads/2025/10/Propuesta-de-la-Red-de-Calidad-del-Agua_Amazonia.pdf#page=31) |
| Chuquisaca | Yotala · Ñucchu | Río Cachimayu | −19.20764, −65.28531 | [Proyecto Pilcomayo, SENAMHI e IRD](https://hybam.obs-mip.fr/wp-content/uploads/2018/08/2006_Vauchel_Pilcomayo_Hydro.pdf#page=137) · [Gobernación de Chuquisaca](https://chuquisaca.gob.bo/portal/2025/09/23/gobernador-inspecciono-el-puente-vehicular-nucchu-la-calera-que-registra-buen-avance-fisico/) |
| Cochabamba | Cochabamba · Cochabamba | Laguna Alalay | −17.4075, −66.1388 | [Gaceta Oficial](https://www.gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/11967) · [Referencia cartográfica](https://www.openstreetmap.org/?mlat=-17.4075&mlon=-66.1388#map=14/-17.4075/-66.1388) |
| La Paz | Copacabana · Copacabana | Lago Titicaca | −16.162, −69.093 | [Sitio Ramsar](https://rsis.ramsar.org/ris/959) · [Referencia cartográfica de la bahía](https://www.openstreetmap.org/?mlat=-16.162&mlon=-69.093#map=15/-16.162/-69.093) · [Fotografía](https://commons.wikimedia.org/wiki/File:Bolivia_-_View_of_Copacabana_and_Lake_Titicaca.jpg) |
| Oruro | Oruro · Oruro | Lago Uru Uru | −18.05, −67.0667 | [Ficha Ramsar](https://rsis.ramsar.org/RISapp/files/RISrep/BO1181RIS.pdf#page=1) · [Contraloría General del Estado](https://www.contraloria.gob.bo/wp-content/uploads/2022/11/26-Inf-sup-K2GP19N21-G1-final.pdf#page=19) |
| Pando | Cobija · Cobija | Río Acre | −11.009, −68.755 | [Estación SENAMHI](https://noticias.senamhi.gob.bo/el-senamhi-pando-inaugura-la-estacion-hidrologica-en-el-puente-de-la-amistad-del-rio-acre/) · [Referencia cartográfica](https://www.openstreetmap.org/?mlat=-11.009&mlon=-68.755#map=16/-11.009/-68.755) |
| Potosí | San Pablo de Lípez · Quetena Chico | Laguna Colorada | −22.2175, −67.7970 | [Sitio Ramsar Los Lípez](https://rsis.ramsar.org/ris/489) · [Estudio de campo, sitio 28](https://boc-online.org/bulletins/downloads/BBOC1452-PDFa.pdf#page=10) · [ENDE](https://www.ende.bo/public/licitaciones/expresion-de-interes_eoi-supervision-perforacion-lc.pdf#page=6) |
| Santa Cruz | Santa Cruz de la Sierra · Guapilo | Laguna Guapilo II | −17.7796, −63.0955 | [Ordenanza municipal y polígono UTM](https://concejomunicipalscz.gob.bo/biblioteca-legislativa/descargar-la-ordenanza-municipal.php?codigo=OM-2008-054#page=3) |
| Tarija | Yunchará · Copacabana | Humedales de Tajzara | −21.7833, −65.1 | [Ley 1429](https://gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/168773) · [Cuenca de Tajzara, sitio Ramsar](https://rsis.ramsar.org/ris/1030) |

En una instalación local de MeAugo con la base ya migrada, ejecuta el catálogo en una transacción. Usa el nombre de base y usuario configurados para tu entorno si difieren de los valores locales predeterminados.

```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Get-Content -Raw -Encoding UTF8 scripts/catalogo-bolivia.sql,scripts/contenido-catalogo-bolivia.sql,scripts/mediciones-catalogo-bolivia.sql |
    docker compose exec -T db psql -X -U meaugo -d meaugo -v ON_ERROR_STOP=1 --single-transaction -f -
```

La carga conserva las fichas existentes que coincidan por nombre y localidad. Cada ficha incluye un artículo y un análisis documental. `analisis_documentales.registros` guarda las observaciones fechadas, sus estaciones, métodos y unidades. El portal presenta los valores publicados y agrupa sus gráficos por sitio, parámetro y unidad. Una observación aislada se muestra como un punto. Los muestreos de técnicos publicados mantienen su flujo y se guardan en `analisis_muestreo`.

| Ficha | Publicaciones de las observaciones |
| --- | --- |
| Río Beni | [Crecida en Angosto del Bala, ORSTOM](https://horizon.documentation.ird.fr/exl-doc/pleins_textes/divers12-05/41245.pdf) · [Escala de Rurrenabaque, SENAMHI, marzo de 2025](https://senamhi.gob.bo/meteorologia/boletines/hidrologico/2025/Marzo/BOLETIN%20DE%20MONITOREO%20DIARIO%20DE%20NIVELES%2006032025.pdf#page=10) |
| Río Cachimayu | [Comisión Trinacional del Pilcomayo, cuadro 2](https://www.pilcomayo.net/media/uploads/biblioteca/libro_764_MA-133.pdf#page=8) · [Caudales mensuales de Ñucchu, SENAMHI, IRD e IHH](https://hybam.obs-mip.fr/wp-content/uploads/2018/08/2006_Vauchel_Pilcomayo_Hydro.pdf#page=139) |
| Laguna Alalay | [Rangos fisicoquímicos de la UMSS, tabla 1](https://cienciaytecnologia.umss.edu.bo/index.php/cienciaytecnologia/article/download/1233/1284#page=3) |
| Lago Titicaca | [Perfil de Copacabana–Achacachi, IMARPE, tabla 8](https://repositorio.imarpe.gob.pe/server/api/core/bitstreams/81a44705-92bc-4d93-971f-57edc593f3f7/content#page=11) · [Huatajata, SENAMHI, junio de 2025](https://senamhi.gob.bo/meteorologia/boletines/hidrologico/LagoTiticaca/2025/Junio/LAGO%20TITICACA%20-%20Informe%20Semanal%20%28Actualizado%2020_06_2025%29.pdf#page=2) · [Huatajata, SENAMHI, agosto de 2025](https://senamhi.gob.bo/meteorologia/boletines/hidrologico/LagoTiticaca/2025/Agosto/LAGO%20TITICACA%20-%20Informe%20Semanal%20%28Actualizado%2022_08_2025%29.pdf#page=2) |
| Lago Uru Uru | [Hidroquímica del sistema TDPS, estación 10](https://observatorio.dicyt.uto.edu.bo/wp-content/uploads/2019/04/81-Estudio-de-hidroquimica-y-contaminacion.pdf) · [Arsénico en sedimentos, Ghent University](https://libstore.ugent.be/fulltxt/RUG01/002/839/625/RUG01-002839625_2020_0001_AC.pdf#page=63) |
| Río Acre | [Crecida de febrero de 2024, ABI](https://historico.abi.bo/index.php/noticias/sociedad/47668-cobija-es-declarado-zona-de-desastre-por-desborde-de-magnitud-del-rio-acre) · [Lectura de diciembre de 2024, SENAMHI vía Ahora El Pueblo](https://bibliotecadigital.bcb.gob.bo/xmlui/bitstream/handle/123456789/8268/Ahora%20el%20Pueblo%2C%20Sabado%2028%20de%20Diciembre%20de%202024.pdf?isAllowed=y&sequence=1#page=8) |
| Laguna Colorada | [Guédron y colaboradores, tabla 1, estaciones LCW y LCE](https://dipgis.umsa.bo/wp-content/uploads/2026/05/Guedron-et-al-2024.pdf#page=5) |
| Laguna Guapilo II | [Inventario de peces de Ergueta y Blanco, Kempffiana](https://museonoelkempff.org/sitio/Informacion/KEMPFFIANA/kempffiana14%281%29/7_Ergueta%26Blanco_2018_61-67.pdf) |
| Humedales de Tajzara | [Ficha Ramsar de la cuenca](https://rsis.ramsar.org/ris/1030) · [IISEC y MapBiomas Bolivia, superficie anual](https://iisec.ucb.edu.bo/assets_iisec/publicacion/Bolivia_en_su_bicentenario_2da__edicion_web_1_2.pdf#page=71) · [Pujzara, comparación satelital de SENAMHI, junio de 2024](https://senamhi.gob.bo/meteorologia/boletines/hidrologico/LagoTiticaca/2024/Julio/BOLETIN%20DE%20MONITOREO%20SATELITAL%20MENSUAL%20LAGOS%20Y%20LAGUNAS%20DE%20BOLIVIA%20JUNIO%202024.pdf#page=55) |
