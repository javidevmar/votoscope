# AGENTS.md — ingestor

Contexto del ingestador. Antes de tocar nada, lee también el `AGENTS.md` de la raíz del repo.

Proceso: toda feature con `sdd: true` en [`../feature_list.json`](../feature_list.json) pasa por su spec en `../specs/<name>/` antes de tocar código; ver [`../AGENTS.md`](../AGENTS.md) y [`../.agents/specs.md`](../.agents/specs.md).

## Qué es

Pipeline de datos (Python) que convierte los ficheros electorales descargados en local en tablas normalizadas de PostgreSQL y en las relaciones `gold` que consume el frontend: cuatro vistas materializadas de resultados y dos vistas de sondeos. Patrón medallón: bronce (ficheros + registro, y `bronze.poll_snapshot` para los sondeos) → plata (`silver`) → oro (`gold`).

Los datos electorales se siguen descargando a mano; los sondeos de Wikipedia se descargan por CLI (`fetch-polls`) porque la revisión fija es parte del contrato del snapshot.

## Documentación

- Cómo funciona el ingestador (comandos, comportamiento y carga en `silver` y `gold`): [`../docs/ingestor/ingesta.md`](../docs/ingestor/ingesta.md).
- **Todo cambio que afecte a cómo funciona** (CLI, flujo de ingesta, validaciones, geografía o lo que acaba en `silver` o en las vistas `gold`) **revisa y actualiza esa documentación en el mismo commit.**

## Ficheros

- **`pyproject.toml`** — proyecto gestionado con uv. Dependencias: SQLAlchemy 2, Alembic, psycopg 3, pydantic-settings; dev: pytest, ruff. Script de consola: `ingestor`.
- **`.env.example`** — variables de entorno; copiar a `.env` para sobrescribir (gitignored).
- **`src/ingestor/settings.py`** — configuración: `DATABASE_URL` (por defecto, el Postgres de docker-compose en `localhost:5434`), `RAW_DIR` (por defecto, `../data/raw`) e `INE_DIR` (por defecto, `../refs/ine`).
- **`src/ingestor/db.py`** — engine y factoría de sesiones de SQLAlchemy.
- **`src/ingestor/bronze.py`** — registro bronce compartido de ficheros: `sha256()`, `find_registered()`, `register()` y `mark()` sobre `bronze.ingestion` (ruta relativa, sha256, tamaño, fuente y estado); lo usa el loader de elecciones. Los sondeos no pasan por aquí: su bronce es `bronze.poll_snapshot`.
- **`src/ingestor/models.py`** — definición del esquema, modelo v2 (inglés; esquemas `bronze`, `silver` y `gold`; PK natural INE en `autonomous_community`/`province`; `bronze.poll_snapshot` con PK natural `revision_id`); `ElectionSeat` es la única tabla ordinaria de `gold`; las cuatro vistas materializadas de `gold` son `Table` de Core con `info={"matview": True}` y las dos vistas de sondeos con `info={"view": True}`, sin PK/FK.
- **`src/ingestor/gold.py`** — única fuente del DDL de las vistas de `gold`, parametrizado por esquema: `MATVIEWS`/`matview_ddl()` (cuatro vistas materializadas), `index_ddl()` (sus siete índices) y `VIEWS`/`view_ddl()` (las dos vistas de sondeos); `refresh_gold()` refresca las materializadas (normal o `CONCURRENTLY`) y recalcula `gold.election_seat`. Lo consumen la migración, el CLI y los tests.
- **`src/ingestor/elections/seats.py`** — escaños del Congreso: carga y valida `data/congress_seats.toml`, registro de métodos (`register_method`/`get_method`, `dhondt` por defecto), D'Hondt exacto (umbral del 3%, desempates LOREG) y `refresh_election_seats()` que reescribe `gold.election_seat` por método de forma idempotente.
- **`src/ingestor/data/congress_seats.toml`** — referencia versionada de escaños provinciales por elección (1986–2023, 52 provincias, 350 por elección), extraída de `0702aamm.DAT` / BOE; no se deriva del censo.
- **`src/ingestor/parties.py`** — resolución compartida de la identidad de partido: normalización → catálogo `data/party_catalog.toml` (con `color` opcional validado) → nombre existente → alta con warning; el resolver aplica el color curado a las filas nuevas y existentes.
- **`src/ingestor/elections/`** — dominio de elecciones (ficheros del ministerio):
  - `parsers/` — longitud fija, agnóstica al proceso: un módulo por fichero (`file02`, `file03`, `file05`, `file09`, `file10`) y helpers en `common.py`.
  - `adapters/` — reglas por proceso electoral; registro por código (`congreso.py` para el 02; Senado/autonómicas/municipales añadirán módulo propio).
  - `loaders/` — persistencia: `geography.py` (`load-geography`), `election.py` (bronce: descubre, registra y marca el estado de los ficheros de una elección) y `silver.py` (plata: candidaturas, geografía y hechos de una elección).
- **`src/ingestor/polls/`** — dominio de sondeos: `fetch.py` (descarga del snapshot con `urllib`: resuelve la revisión actual vía API y escribe su wikitexto en `bronze.poll_snapshot`, sin ficheros); `parsers/wikitext.py`, lexer genérico de tablas de wikitexto (sondeos de Wikipedia; expande `rowspan` y `colspan`); `adapters/wikipedia_polls.py`, reglas de la fuente de sondeos (secciones y tablas por año, cabecera —con la separación de encuestadora/medio/reestimador del literal de firma—, partidos); `loaders/polls.py`, bronce de los snapshots (`ingest-polls`, `--from-bronze`, estados y guard de revisión); `loaders/silver.py`, plata (encuestadoras, partidos, sondeos y enlace con elecciones).
- **`src/ingestor/cli.py`** / **`logging.py`** — `configure_logging()` y el registro/despacho del CLI (`ingestor load-geography`, `ingestor ingest <ruta>`, `ingestor fetch-polls`, `ingestor ingest-polls [ruta]`, `ingestor refresh-gold [--concurrently]`). Cada subcomando vive en `src/ingestor/commands/` (`geography.py`, `elections.py`, `polls.py`, `gold.py`).
- **`alembic/`** — migraciones; `2a1c9e836128` (inicial, regenerada con la PK natural INE), `06a250c36252` (`municipality.name` nullable), `bcd8a7409aec` (esquema `gold` y sus vistas), `9f3c2a1b7d40` (rol `votoscope_web`), `0fa48964369e` (`poll.media`/`reestimator`), `bd22327c1d90` (cuatro vistas materializadas de resultados, índices y permisos), `9620ac451df5` (`bronze.poll_snapshot` y FK `silver.poll.revision_id`) y `b676942fe5f3` (`gold.election_seat`, índices y `GRANT SELECT`), aplicadas en local. `env.py` toma la URL de `settings.py` (la de `alembic.ini` se deja vacía a propósito) y excluye del autogenerate las vistas y vistas materializadas (`include_object` sobre `info["view"]`/`info["matview"]`).
- **`alembic.ini`** — configuración de Alembic.
- **`tests/`** — pytest; `tests/fixtures/` con recortes reales mínimos (sin red ni `refs/`).

## Logging

- Biblioteca estándar (`logging`), sin dependencias extra: un único `configure_logging()` en `src/ingestor/logging.py`, llamado al arrancar cada entrypoint.
- Nivel por entorno: **`LOG_LEVEL`** (`DEBUG`/`INFO`/`WARNING`/`ERROR`/`CRITICAL`; por defecto `INFO`).
- Loggers por módulo (`getLogger(__name__)`); formateo perezoso (`logger.info("mesa=%s", m)`, no f-strings); nunca secretos.

## Tests

- **TDD con pytest**; los tests viven en `tests/`. Prioridad: parsers de los ficheros de entrada y reglas del adaptador.
- Fixtures de los parsers: `tests/fixtures/` (recortes reales mínimos + casos sintéticos); los tests no dependen de `refs/` ni de la red.

## Dependencias

- **Ninguna dependencia nueva sin consentimiento explícito del usuario** (ver [`../.agents/conventions.md`](../.agents/conventions.md)). Primero se propone y se espera respuesta; se instalan con `uv add`.
- Aprobadas (runtime): SQLAlchemy, Alembic, psycopg, pydantic-settings. Dev: pytest, ruff.

## Ingesta (bronce → plata)

- **Comandos**: `uv run ingestor load-geography` (gazetteer INE → `silver`) y `uv run ingestor ingest <ruta>` (una carpeta de elección o una raíz con varias; `--force` recarga aunque todo esté procesado).
- **Bronce**: cada fichero leído (02, 03, 09, 10 y 05 si existe) se registra en `bronze.ingestion` con ruta relativa a `data/raw/` y sha256; estados `registered` → `processed` | `failed`. Si todos los ficheros de una elección ya están `processed`, la elección se salta.
- **Recarga**: si algún fichero es nuevo, se borran los hechos (`vote`, `turnout`) y candidaturas (`party_election`) de esa elección y se recargan todos sus ficheros en una transacción.
- **Validaciones**: candidaturas de 10 ⊆ 03; mesas de 10 ⊆ 09; suma de votos de 10 == campo «votos a candidaturas» de 09 por mesa. Esta última se degrada a warning en los procesos donde los propios ficheros del ministerio no cuadran (años en `RELAXED_STATION_TOTALS` del adaptador; detalle en [`../.agents/data-sources.md`](../.agents/data-sources.md)).
- **Geografía**: `load-geography` es idempotente y actualiza nombres desde `refs/ine/`; la ingesta crea los pseudo-municipios CERA (`<provincia>999`) y los municipios que ya no existen (nombre del 05 de su elección, o null con warning).
- **Adaptadores**: un módulo por proceso en `elections/adapters/`; el registro despacha por el código de proceso del fichero 02 (Congreso = `02`).
- **Sondeos** (`fetch-polls` + `ingest-polls`): `fetch-polls` guarda el wikitexto de la revisión fija en `bronze.poll_snapshot` (revisión, título, contenido, sha256 y estado; sin ficheros). `ingest-polls --from-bronze` carga los snapshots pendientes de esa tabla en `pollster`/`poll`/`poll_result`; la ruta local `ingest-polls <ruta>` sigue aceptando un `.wikitext` y alimenta la misma tabla (`page` nulo). `silver` refleja el último snapshot (reemplazo total, guard por `revision_id` y `--force`) y `poll.revision_id` enlaza con el snapshot de bronce. Al inicio de cada ejecución corre el pase que enlaza cada sondeo con la primera elección nacional posterior a su trabajo de campo.
- **Relaciones `gold`**: solo lectura para la web. Las cuatro de resultados (`gold.election_summary`, `gold.result_by_area`, `gold.result_by_station`, `gold.station_turnout`) son **vistas materializadas** con índices; `gold.poll_flat` y `gold.poll_trend` son vistas; `gold.election_seat` es la única **tabla calculada** (escaños por provincia y `method`). Todo se refresca con `uv run ingestor refresh-gold [--concurrently]` y una sola vez al final de `ingest` si algún fichero quedó `processed`; `ingest-polls` no refresca. Las vistas se crean con `matview_ddl()`/`index_ddl()`/`view_ddl()`; `election_seat` sale de `models.py` y de la migración. Contrato en [`../docs/db/gold.md`](../docs/db/gold.md).

1. Editar `src/ingestor/models.py`.
2. `uv run alembic revision --autogenerate -m "descripción corta"`.
3. Revisar la migración generada y añadir los `CREATE SCHEMA IF NOT EXISTS` a mano (autogenerate no los genera).
4. `uv run alembic upgrade head`.
5. `uv run alembic check` — debe reportar que no hay diferencias (sin drift).
6. Reflejar el cambio en `../docs/db/schema.drawio`: siempre ERD ↔ modelos ↔ migración.

Nunca: DDL a mano, SQL de inicialización, editar una migración ya aplicada (salvo si no se aplicó nunca en producción).

## Comandos

- `uv sync` — instalar dependencias.
- `uv run alembic upgrade head` — aplicar migraciones.
- `uv run alembic revision --autogenerate -m "…"` — nueva migración desde los modelos.
- `uv run alembic check` — verificar que no hay drift.
- `uv run ingestor load-geography` — cargar el gazetteer INE (`refs/ine/`) en `silver`.
- `uv run ingestor ingest <ruta>` — ingerir una carpeta de elección o una raíz con varias (las ya procesadas se saltan por sha256; `--force` recarga).
- `uv run ingestor fetch-polls [--page <título>]` — descargar a `bronze.poll_snapshot` el wikitexto de la revisión fija de la página de sondeos (sin novedades = una sola llamada a la API; no escribe ficheros).
- `uv run ingestor ingest-polls [ruta | --from-bronze] [--force]` — cargar en `silver` los snapshots de `bronze.poll_snapshot` (`--from-bronze`, sin ficheros) o de un `.wikitext` local (ruta, o `RAW_DIR/polls/` recursivo); los `processed` se saltan y `--force` recarga.
- `uv run ingestor refresh-gold [--concurrently]` — refrescar las cuatro vistas materializadas de resultados y recalcular `gold.election_seat` (idempotente; `--concurrently` no bloquea a los lectores).
- `uv run pytest` / `uv run ruff check .` — tests y lint.

La base de datos se levanta desde la raíz del repo: `docker compose up -d --wait`.

## Datos

- Ficheros fuente: `../data/raw/` (no versionados; nunca se modifican); bronce por proceso en `data/raw/congreso/{código}/` y bronce de sondeos en `bronze.poll_snapshot`.
- Cada fichero ingerido de elecciones queda registrado en `bronze.ingestion` con su sha256; cada revisión de sondeos, en `bronze.poll_snapshot`.

