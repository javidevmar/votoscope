---
type: "Referencia"
title: "Capa gold y contrato con la web"
openwiki_generated: true
verified:
  - by: openwiki/0.9.0
    at: 2026-11-24T22:17:08.477Z
sources:
  - id: openwiki-source-38b9f98d701dde49423f70df
    resource: repo://docs/db/gold.md
  - id: openwiki-source-4081f463517ee8e5fd0cea57
    resource: repo://ingestor/alembic/versions/bcd8a7409aec_gold_views.py
  - id: openwiki-source-716df0d934112a1e3d6b6814
    resource: repo://ingestor/alembic/versions/bd22327c1d90_gold_materialized_views.py
  - id: openwiki-source-b66146a4bebae9d1056bbbaa
    resource: repo://ingestor/src/ingestor/commands/elections.py
  - id: openwiki-source-f00635e4fc320fd0e47634b8
    resource: repo://ingestor/src/ingestor/gold.py
generated: { by: "opencode", at: "2026-11-24T22:17:08.477Z" }
---


# Capa gold y contrato con la web

`gold` es la frontera de lectura entre el ingestador y la web. No contiene tablas ni hechos: solo seis relaciones de solo lectura, creadas por migración, que ya traen los agregados y porcentajes calculados. La web no agrega nada ni lee `silver`.

## Relaciones y grano

| Relación | Tipo | Grano |
| --- | --- | --- |
| `election_summary` | materializada | una fila por elección con censo, nulos, blancos, candidaturas, válidos, votantes y participación |
| `result_by_area` | materializada | una fila por (elección, nivel, área, partido) |
| `result_by_station` | materializada | una fila por (elección, mesa, partido) |
| `station_turnout` | materializada | una fila por (elección, mesa) con censo y participación |
| `poll_flat` | vista | una fila por (sondeo, partido) con encuestadora, fechas, muestra y escaños |
| `poll_trend` | vista | la misma fila con `poll_date` y ordenada por trabajo de campo |

Las cuatro de resultados son **vistas materializadas** porque responden en milisegundos a filtros por provincia o municipio sobre millones de hechos; las dos de sondeos son vistas normales porque ya son rápidas y una materializada no conservaría el `ORDER BY` contractual de `poll_trend`.

`result_by_area` usa un vocabulario cerrado de `level`: `national`, `community`, `province` o `municipality`. Cada fila rellena solo las columnas de área de su nivel (las demás son `NULL`); la de provincia lleva además su CCAA para colorear y enlazar sin joins. Los votos en blanco se calculan en la misma CTE que los votos a candidaturas, con una ventana para el denominador, en vez de un join por claves nullable.

## Índices

Hay siete índices alineados con los filtros del contrato. Uno de ellos es único por vista materializada porque `REFRESH MATERIALIZED VIEW CONCURRENTLY` lo exige:

- `uq_gold_election_summary_election_id` (único por `election_id`).
- `uq_gold_result_by_area_grain` (único con `NULLS NOT DISTINCT`) e `ix_gold_result_by_area_province`.
- `uq_gold_result_by_station_grain` e `ix_gold_result_by_station_municipality`.
- `uq_gold_station_turnout_grain` e `ix_gold_station_turnout_municipality`.

## Refresco y obsolescencia

Las materializadas son instantáneas. Los hechos nuevos no aparecen hasta el siguiente refresco, y entre refrescos la web puede servir datos antiguos: es el precio de responder rápido.

- `ingest` refresca las cuatro una sola vez al final, solo si algún fichero quedó `processed`.
- `refresh-gold` las refresca todas; es idempotente.
- `refresh-gold --concurrently` usa `REFRESH MATERIALIZED VIEW CONCURRENTLY` en autocommit —Postgres lo prohíbe dentro de una transacción— y no bloquea a los lectores.
- El modo normal refresca las cuatro en una transacción: los lectores ven el cambio completo de golpe.
- En ambos modos se ejecuta `ANALYZE` después del refresco.
- `ingest-polls` no refresca nada: sus vistas reflejan `silver` al instante.

## Semántica

- **Válidos** = votos a candidaturas + votos en blanco. **Votantes** = válidos + nulos.
- **`pct`** = votos del partido / válidos del área o mesa × 100, redondeado a 2 decimales; `NULL` si el denominador es 0.
- **`turnout_pct`** = votantes / censo × 100, redondeado a 2 decimales; `NULL` si el censo es 0.
- **`party_color`** y **`municipality_name`** pueden ser `NULL`; la web aplica su color por defecto y deja el hueco.
- **Sondeos**: `poll_date = coalesce(fieldwork_end, fieldwork_start)`; `poll_flat` no filtra, así que `pct`, `seats_min` y `seats_max` pueden llegar nulos. `source` y `revision_id` identifican el snapshot y alimentan la atribución.

## Contrato pantalla ↔ vista

| Pantalla | Relación | Filtro / orden |
| --- | --- | --- |
| Portada: última general | `election_summary` | `order by election_date desc limit 1` |
| Resultados nacionales | `result_by_area` | `election_id = … and level = 'national'` |
| Mapa de CCAA | `result_by_area` | `election_id = … and level = 'community'` |
| Provincia | `result_by_area` | `election_id = … and level = 'province' and community_ine_code = …` |
| Municipio | `result_by_area` | `election_id = … and level = 'municipality' and province_ine_code = …` |
| Mesas de un municipio | `station_turnout` + `result_by_station` | `election_id = … and municipality_ine_code = …` |
| Detalle de mesa | `station_turnout` + `result_by_station` | `election_id = … and polling_station_id = …` |
| Tendencia de sondeos | `poll_trend` | series por `party_slug`, x = `poll_date` |
| Tabla de sondeos | `poll_flat` | agrupable por `pollster_slug` |

Si falta un dato para una pantalla, se añade una relación nueva en el ingestador con su migración, ERD y documento; nunca se redefine el SQL en la web.

## DDL único y despliegue

<!-- openwiki: broken internal link [/openwiki/operations/environment.md] link "/openwiki/operations/environment.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
<!-- openwiki: broken internal link [/openwiki/web/read-path.md] link "/openwiki/web/read-path.md" is root-absolute, which no real consumer resolves against the repository root (not a coding agent reading the page, not GitHub's Markdown renderer, not a local viewer); use a path relative to this file instead. Fix the href or restore the target, then delete this comment. -->
Las sentencias viven en `ingestor/src/ingestor/gold.py` (`matview_ddl()`, `index_ddl()` y `view_ddl()`). La migración de `gold` importa esas funciones y crea el esquema, las relaciones y los índices, y la migración de materializadas concede `SELECT` a `votoscope_web`. Los tests crean las mismas relaciones en esquemas desechables con el mismo DDL, así que el SQL que se prueba es el que se despliega. Detalles de ejecución en [el entorno](/openwiki/operations/environment.md) y de consumo en [la web](/openwiki/web/read-path.md).
