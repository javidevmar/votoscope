# Requisitos — `poll_source_drift`

Feature 20 de [`feature_list.json`](../../feature_list.json) (iniciativa
`polls-wikipedia`). Alcance: la tabla de sondeos de Wikipedia introdujo en la
revisión `1383194971` (2026-11-01) dos columnas de partido nuevas (`FA`, `FV`) y
cinco filas de datos con `colspan="2"` en una celda de partido; el lexer no
expandía `colspan` y esas cinco filas se descartaban por «column count
mismatch», además de una fila vacía que tampoco se clasificaba como separadora.
El parser actual carga **583** sondeos con datos; la revisión nueva tiene
**588**. `FA`/`FV` tampoco están en el catálogo de partidos.

Fuera de alcance: cambios de esquema (`models.py`, ERD, migraciones) y cambios
en `web/`. El catálogo `data/party_catalog.toml` es dato curado, no esquema.

## R1

CUANDO una celda de una fila de tabla declara `colspan="N"` con un entero N ≥ 2,
el sistema DEBE emitir esa celda N veces consecutivas en la fila, conservando su
texto y sus atributos, de forma que la fila tenga tantas celdas como columnas
cubre.

## R2

CUANDO una celda no declara `colspan`, o lo declara con un valor no entero, cero
o negativo, el sistema DEBE emitirla una sola vez.

## R3

CUANDO una fila de tabla no tiene celdas, o solo tiene celdas de texto vacío y al
menos una declara `colspan`, el sistema DEBE clasificarla como fila separadora y
omitirla del parseo de sondeos sin emitir el warning de «column count mismatch».

## R4

CUANDO se parsea un snapshot de sondeos, el sistema DEBE cumplir que el número
de filas declaradas es igual al número de sondeos parseados más las filas
saltadas por diseño (cabecera, separadora y resultado), sin filas declaradas sin
explicación.

## R5

CUANDO `ingest-polls` carga el snapshot de revisión `1383194971`, el sistema DEBE
cargar 588 sondeos con datos en `silver.poll`, no 583.

## R6

CUANDO `ingest-polls` carga un snapshot, el sistema DEBE escribir en
`poll.media` y `poll.reestimator` los valores que `parse_signature` extrae de la
firma de cada fila, con nulos cuando el literal no distinga esos papeles.

## R7

El sistema DEBE incluir en `data/party_catalog.toml` las fichas `fa` y `fv` con
`name = "FA"`/`"FV"` y un `color` hex válido, de forma que el adaptador resuelva
las columnas `FA`/`FV` y el loader cree o reutilice las filas de `silver.party`
con ese color.

## R8

CUANDO se ejecuta `test_live_poll_brands_colored` con la revisión `1383194971`
cargada en `silver`, el sistema DEBE pasar: toda marca con `poll_result`,
incluidas `FA` y `FV`, existe en el catálogo y su `party.color` es el color
curado.

## R9

CUANDO se ejecuta `./init.sh` en la raíz del repositorio, el sistema DEBE
terminar en verde (ruff, format, pytest, `alembic check` y los checks de `web/`
cuando apliquen).

## R10

El sistema DEBE actualizar `docs/ingestor/polls-run.md` con la ejecución
end-to-end de la revisión `1383194971`: los comandos `fetch-polls` e
`ingest-polls`, la tabla de completitud con 588 sondeos cargados y ninguna fila
perdida, el desglose por anualidad y el SQL de conteo.

## R11

El sistema DEBE actualizar la sección «Sondeos (Wikipedia)» de
`.agents/data-sources.md` con la expansión de `colspan` en filas de datos, la
fila vacía como separadora, las columnas `FA`/`FV` y los nombres de las
secciones de 2026 (`2026 (with Broad Front)` y `2026 (before Broad Front)`).

## R12

El sistema DEBE actualizar el bullet de `src/ingestor/polls/` en
`ingestor/AGENTS.md` para indicar que el lexer genérico expande `rowspan` y
`colspan`.

## R13

SI una fila de datos sigue teniendo un número de celdas distinto al de la
cabecera después de expandir `colspan`, ENTONCES el sistema DEBE emitir el
warning «column count mismatch» y omitir la fila, sin abortar el snapshot.

## Correspondencia acceptance ↔ requirements

| Criterio de `acceptance` (feature_list.json) | Requirements |
| --- | --- |
| «el lexer expande colspan en filas de datos (y la fila vacía se clasifica como separador), de forma que la aritmética de completitud cuadra y no se pierde ningún sondeo» | R1, R2, R3, R4, R13 |
| «ingest-polls de la revisión 1383194971 carga los 588 sondeos con datos (hoy 583) con media/reestimator, y ./init.sh queda verde» | R5, R6, R9 |
| «party_catalog incluye FA y FV (nombre y color) y test_live_poll_brands_colored pasa con la revisión nueva cargada» | R7, R8 |
| «prueba end-to-end documentada: fetch-polls + ingest-polls de la revisión nueva y conteo sin filas perdidas» | R4, R5, R10 |
| Extra: documentación de la fuente y del lexer al día (regla del repositorio) | R11, R12 |

## Notas de verificación

- **R1, R2**: tests herméticos del lexer en `ingestor/tests/test_wikitext.py`
  con wikitexto sintético (`colspan` en fila de datos, `colspan="1"`, valor no
  entero/cero/negativo y combinación con `rowspan`).
- **R3, R4, R13**: tests del adaptador en
  `ingestor/tests/test_wikipedia_polls.py` (fila con `colspan`, fila vacía y
  fila desalineada) y `test_completeness_arithmetic_no_lost_rows` en
  `ingestor/tests/test_polls_run.py`, que usa el predicado de separadora del
  adaptador y comprueba la ecuación declaradas = cargadas + saltadas. El caso
  real de `1383194971` se comprueba además con un test que se salta si el
  snapshot no está en `data/raw/` (ver R5).
- **R5, R6**: prueba end-to-end documentada en `docs/ingestor/polls-run.md`
  (método aprobado en la `acceptance`): `fetch-polls` + `ingest-polls` de
  `1383194971`, `select count(*) from silver.poll where revision_id =
  1383194971` = 588 y conteo de `media`/`reestimator` no nulos. En la suite,
  `test_real_revision_1383194971_parses_588` (se salta sin snapshot) y
  `test_silver_matches_snapshot_parse` (live, se salta sin base) cubren el
  parseo y la carga cuando el snapshot está presente.
- **R7**: `test_catalog_poll_labels`/`test_catalog_poll_labels_have_colors` en
  `ingestor/tests/test_parties.py` y `ingestor/tests/test_gold.py` (FA/FV
  resuelven a `fa`/`fv`, con color hex válido) y un test de carga con columnas
  `FA`/`FV` en `ingestor/tests/test_polls_load.py`.
- **R8**: `test_live_poll_brands_colored` (live; se salta sin Postgres o sin
  sondeos cargados) y la evidencia de la recarga real de `1383194971`.
- **R9**: ejecución de `./init.sh` (método de verificación del propio arnés).
- **R10–R12**: tests de documentación que leen los ficheros y comprueban
  subcadenas estables (`test_docs_polls_run_completeness`,
  `test_docs_data_sources_quirks` y `test_docs_ingestor_agents`).
