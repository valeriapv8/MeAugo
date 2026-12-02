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
