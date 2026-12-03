# Requisitos — `bronze_poll_snapshots`

Feature 21 de [`feature_list.json`](../../feature_list.json) (iniciativa
`polls-wikipedia`). Alcance: el wikitexto de cada revisión de la página de
sondeos pasa a una tabla de bronce en Postgres (`bronze.poll_snapshot`), que es
la fuente del snapshot; `fetch-polls` escribe ahí, `ingest-polls` puede cargar
desde bronce sin fichero en disco y el camino local con `data/raw/` sigue
funcionando. `silver.poll.revision_id` queda enlazado con el snapshot de bronce.
La infraestructura de despliegue (cron/job) queda fuera de esta feature.

Fuentes de alcance: los cinco criterios de `acceptance` de la feature 21 en
[`feature_list.json`](../../feature_list.json), la regla de oro del modelo
(ERD ↔ `models.py` ↔ migración) de [`AGENTS.md`](../../AGENTS.md) y
[`.agents/data-model.md`](../../.agents/data-model.md), y la regla de
documentación de [`ingestor/AGENTS.md`](../../ingestor/AGENTS.md).

## R1

El sistema DEBE declarar en `models.py` la tabla `bronze.poll_snapshot` con
`revision_id` (BIGINT, clave primaria), `page` (TEXT, nullable), `wikitext`
(TEXT, no nulo), `sha256` (VARCHAR(64), no nulo, único) y `status`
(VARCHAR(20), no nulo, por defecto `registered`).

## R2

El sistema DEBE declarar `silver.poll.revision_id` como clave ajena a
`bronze.poll_snapshot.revision_id`.

## R3

CUANDO se ejecuta `uv run alembic upgrade head`, el sistema DEBE aplicar una
migración de Alembic generada con `--autogenerate` y revisada que crea
`bronze.poll_snapshot` y la clave ajena de `silver.poll.revision_id`.

## R4

CUANDO se ejecuta `uv run alembic check` después de `uv run alembic upgrade
head`, el sistema NO DEBE detectar drift entre `models.py` y la base de datos.

## R5

La página «Bronze polls» de `docs/db/schema.drawio` DEBE mostrar la tabla
`poll_snapshot` con las columnas `revision_id`, `page`, `wikitext`, `sha256` y
`status`.

## R6

La página «Silver polls» de `docs/db/schema.drawio` DEBE mostrar
`poll.revision_id` como clave ajena a `poll_snapshot`, con una caja de
referencia atenuada como las de `party` y `election`.

## R7

CUANDO `uv run ingestor fetch-polls` resuelve una revisión que no existe en
`bronze.poll_snapshot`, el sistema DEBE descargar su wikitexto e insertar una
fila con el `revision_id`, el título de la página, el wikitexto, el `sha256`
del contenido y estado `registered`.

## R8

CUANDO `uv run ingestor fetch-polls` resuelve una revisión que ya existe en
`bronze.poll_snapshot`, el sistema DEBE salir con código 0 tras una única
llamada a la API, sin descargar el wikitexto ni insertar otra fila.

## R9

SI el `sha256` del wikitexto descargado ya existe en `bronze.poll_snapshot`
bajo otra `revision_id` ENTONCES el sistema DEBE terminar con código 0 sin
insertar una fila duplicada.

## R10

SI `uv run ingestor fetch-polls` no consigue descargar el wikitexto tras su
reintento ENTONCES el sistema DEBE salir con código 1 sin dejar ninguna fila
nueva en `bronze.poll_snapshot`.

## R11

CUANDO `uv run ingestor fetch-polls` almacena una revisión, el sistema NO DEBE
escribir ningún fichero `.wikitext` bajo `data/raw/`.

## R12

CUANDO se ejecuta `uv run ingestor ingest-polls --from-bronze`, el sistema DEBE
cargar en `silver` los snapshots de `bronze.poll_snapshot` que no estén en
estado `processed`, en orden ascendente de `revision_id` y sin leer ningún
fichero local.

## R13

CUANDO `uv run ingestor ingest-polls` carga un snapshot con éxito, el sistema
DEBE marcar su fila de `bronze.poll_snapshot` como `processed`.

## R14

SI la carga de un snapshot falla ENTONCES el sistema DEBE deshacer la
transacción de `silver`, marcar la fila de `bronze.poll_snapshot` como `failed`
y salir con código 1.

## R15

CUANDO se ejecuta `uv run ingestor ingest-polls <ruta>` con un fichero
`.wikitext` bajo `RAW_DIR`, el sistema DEBE seguir cargándolo en `silver`.

## R16

CUANDO `uv run ingestor ingest-polls <ruta>` procesa una revisión que no existe
en `bronze.poll_snapshot`, el sistema DEBE insertar la fila de bronce con el
wikitexto del fichero, su `sha256`, estado `registered` y `page` nulo (salvo que
ese `sha256` ya exista bajo otra revisión, en cuyo caso reutiliza esa fila con un
warning).

## R17

CUANDO `uv run ingestor ingest-polls <ruta>` procesa una revisión que ya existe
en `bronze.poll_snapshot`, el sistema DEBE cargar en `silver` el wikitexto
almacenado en bronce sin modificar el wikitexto, el `sha256` ni el `page` de la
fila.

## R18

CUANDO `uv run ingestor ingest-polls` carga un snapshot, el sistema DEBE
escribir en `silver.poll.revision_id` el `revision_id` de ese snapshot.

## R19

CUANDO se consulta `silver.poll` unido a `bronze.poll_snapshot` por
`revision_id`, el sistema DEBE devolver la `page`, el `wikitext` y el `sha256`
del snapshot que originó cada sondeo.

## R20

SI un snapshot tiene una `revision_id` anterior a
`max(silver.poll.revision_id)` y no se pasa `--force` ENTONCES el sistema DEBE
omitirlo con un warning y salir con código 0.

## R21

CUANDO se reprocesa la misma revisión (misma `revision_id` y mismo `sha256`)
con `--force`, el sistema NO DEBE duplicar filas en `bronze.poll_snapshot` ni
en `silver.poll`.

## R22

CUANDO se ejecuta `uv run ingestor ingest-polls --from-bronze` sin snapshots
pendientes, el sistema DEBE ejecutar igualmente el pase de resolución de
elección y salir con código 0.

## R23

El comando `uv run ingestor ingest-polls` DEBE aceptar la opción
`--from-bronze`.

## R24

CUANDO `ingest-polls` carga un snapshot, el sistema NO DEBE crear ni modificar
filas de `bronze.ingestion` para los sondeos.

## R25

Los tests nuevos de esta feature DEBEN ejecutarse contra los esquemas de test
(`polls_test_bronze`, `polls_test_silver` y `polls_test_gold`) y con la red
inyectada, sin llamar a Wikipedia ni tocar los esquemas reales.

## R26

CUANDO `uv run alembic upgrade head` se ejecuta sobre una base con filas de
`silver.poll` cuyas revisiones no existen en `bronze.poll_snapshot`, el sistema
DEBE aplicar la migración sin fallar.

## R27

`.agents/architecture.md`, `.agents/data-model.md`, `.agents/data-sources.md` y
`docs/ingestor/ingesta.md` DEBEN documentar el bronce de sondeos en
`bronze.poll_snapshot`, la escritura de `fetch-polls`, la carga desde bronce y
desde `data/raw/`, el linaje de `silver.poll` y los estados del snapshot.

## R28

`ingestor/AGENTS.md`, `.agents/status.md`, `.agents/environment.md` y
`README.md` DEBEN reflejar el bronce en Postgres y el ciclo 2×/día con
`ingest-polls --from-bronze`.

## Decisiones de interpretación

1. **`page` nullable y `sha256` único**: `fetch-polls` guarda el título de la
   página; un snapshot cargado solo desde un fichero local no lleva el título
   en la ruta, así que `page` queda nulo (no se inventa). `sha256` es único
   como en `bronze.ingestion`: una revisión nueva con contenido idéntico no se
   duplica (R9).
2. **El fichero local deja de ser el bronce**: `fetch-polls` escribe solo en
   `bronze.poll_snapshot` y deja de crear `.wikitext` en `data/raw/` (R11). El
   camino local sigue existiendo como entrada de `ingest-polls <ruta>` (R15), y
   `--from-bronze` es la vía que no depende del disco (R12).
3. **Migración con clave ajena `NOT VALID`**: la base local tiene 588 sondeos
   de la revisión `1383194971` sin fila de bronce (el wikitexto no estaba en la
   base). La migración crea la clave ajena como `NOT VALID` para no borrar ni
   inventar datos; las filas nuevas se validan y la recarga del snapshot deja
   todo el linaje enlazado. Ver `design.md` §«Migración».
4. **`bronze.ingestion` sigue siendo el registro de elecciones**: los sondeos
   dejan de usarlo (R24); la nueva tabla es su registro, con su propio estado.
5. **«Tests sin red»**: `fetch` se prueba con un `opener` inyectado (el mismo
   patrón de la feature 6) y la base con los esquemas de test de `conftest.py`;
   ningún test llama a Wikipedia ni a `data/raw/` real.

## Notas de verificación

- **R1, R2**: tests de metadatos en `ingestor/tests/test_polls_model.py`
  (`test_poll_snapshot_pk_and_columns`, `test_poll_revision_fk`).
- **R3, R4, R26**: test que lee la migración nueva (crea `poll_snapshot` y la
  clave ajena con `postgresql_not_valid=True`) y `test_alembic_check_has_no_drift`
  (live, se salta sin base); la aplicación real sobre la base local con 588
  sondeos es la evidencia de R26.
- **R5, R6**: tests del ERD en `test_polls_model.py` (tabla y columnas de la
  página «Bronze polls»; caja atenuada y clave ajena en «Silver polls»).
- **R7, R8, R9, R10, R11**: tests de `test_polls_fetch.py` con `FakeOpener` y
  el fixture `db` (escritura en bronce, «sin novedades» con una sola llamada,
  contenido idéntico bajo otra revisión, fallo sin fila parcial y ausencia de
  ficheros en un `RAW_DIR` temporal).
- **R12, R13, R14, R18, R19, R23**: tests de `test_polls_load.py` con snapshots
  sembrados en `bronze.poll_snapshot` y la CLI (`--from-bronze`), incluido el
  `JOIN` de linaje y el fallo con rollback.
- **R15, R16, R17, R24**: tests de `test_polls_load.py` por la ruta de fichero,
  con `page` nulo en la fila nueva, contenido de bronce inmutable y sin filas
  de `bronze.ingestion`.
- **R20, R21, R22**: tests del guard (revisión anterior con warning y exit 0),
  de la recarga idempotente con `--force` y del pase de resolución sin snapshots
  pendientes.
- **R25**: `conftest.py` crea los esquemas de test a partir de `models.py`; los
  tests nuevos de fetch inyectan el `opener` y ningún test nuevo usa la red.
- **R27, R28**: tests de documentación que leen los ficheros y comprueban
  subcadenas estables (`poll_snapshot`, `--from-bronze`, `revision_id`, etc.).

## Trazabilidad `acceptance` ↔ `R<n>`

| # | Criterio de `acceptance` (resumen) | Requisitos |
| --- | --- | --- |
| 1 | Bronce con `revision_id`, página, contenido, sha256 y estado; `fetch-polls` escribe ahí; `ingest-polls` carga desde bronce sin fichero; el camino local con `data/raw` sigue funcionando | R1, R7, R8, R9, R11, R12, R15, R16, R17, R23 |
| 2 | `silver.poll.revision_id` enlazado al snapshot; recarga sin romper el linaje; migración autogenerada, `models.py`, ERD y `alembic check` sin drift | R2, R3, R4, R5, R6, R13, R18, R19, R26 |
| 3 | Idempotencia: reprocesar la misma revisión (misma clave/sha256) no duplica bronce ni sondeos; el guard de revisión se mantiene | R8, R9, R13, R20, R21 |
| 4 | Tests sin red con los esquemas de test: fetch simulado escribe en bronce, ingest carga desde bronce, linaje consultable y recarga idempotente | R25 (y R7, R12, R19, R21 por comportamiento) |
| 5 | Docs al día: architecture, data-model, data-sources e ingesta (el bronce de sondeos deja de ser un fichero) | R27, R28 |
| Extra: contratos existentes que la feature conserva (fallo de fetch, estados, resolución de elección, registro de sondeos) | R10, R14, R22, R24 |
