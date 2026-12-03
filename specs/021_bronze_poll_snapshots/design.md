# Diseño — `bronze_poll_snapshots`

Feature 21 de [`feature_list.json`](../../feature_list.json) (iniciativa
`polls-wikipedia`). El wikitexto de cada revisión de la página de sondeos pasa
de un fichero en `data/raw/` a la tabla `bronze.poll_snapshot` en Postgres;
`fetch-polls` escribe ahí, `ingest-polls` carga desde bronce o desde un fichero
local, y `silver.poll.revision_id` queda enlazado con la revisión de origen.
La topología de despliegue (cron/job) queda fuera de la feature.

## Slice

- **Entry point**: `uv run ingestor fetch-polls` (resuelve la revisión actual y
  la escribe en bronce) y `uv run ingestor ingest-polls --from-bronze` (carga
  los snapshots de bronce en `silver` sin fichero en disco). La ruta local
  `uv run ingestor ingest-polls <ruta>` se conserva. El resultado observable es
  una fila de `bronze.poll_snapshot` con su estado y las filas de
  `silver.poll`/`silver.poll_result` cuyo `revision_id` enlaza con ella.
- **Layers**: CLI (`ingest-polls`) → loader (`polls/loaders/polls.py`) →
  bronce (`models.PollSnapshot`) → lexer/adaptador
  (`polls/parsers/wikitext.py`, `polls/adapters/wikipedia_polls.py`) → plata
  (`polls/loaders/silver.py`) → `silver.poll`/`silver.poll_result`.
  `fetch-polls` es la otra entrada: CLI (`fetch-polls`) → `polls/fetch.py` →
  bronce. El esquema se sincroniza en `models.py`, la migración de Alembic y el
  ERD.
- **Demo**: con el snapshot local `1383194971` (sin red):
  ```sh
  cd ingestor
  uv run alembic upgrade head
  uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext --force
  uv run ingestor ingest-polls --from-bronze --force
  ```
  y las consultas:
  ```sql
  select revision_id, page, status, sha256, length(wikitext)
    from bronze.poll_snapshot order by revision_id desc limit 1;
  select count(*) as polls, count(distinct revision_id) as revisions
    from silver.poll; -- 588, 1 en local
  select count(*) from silver.poll p
    join bronze.poll_snapshot s on s.revision_id = p.revision_id; -- 588
  ```
  La segunda carga (`--from-bronze --force`) deja los mismos conteos: no
  duplica bronce ni sondeos y no lee el fichero.
- **Enabler**: `no`. Es un corte vertical CLI → bronce → plata → linaje,
  demostrable y divisible en tareas; no es una sola capa ni un refactor
  indivisible.

## Estado observado (2026-12-03)

- `head` de Alembic: `bd22327c1d90` (`gold materialized views`). La cadena es
  `2a1c9e836128` → `06a250c36252` → `368c5831061d` → `bcd8a7409aec` →
  `9f3c2a1b7d40` → `0fa48964369e` → `bd22327c1d90`.
- `ingestor/src/ingestor/models.py`: `bronze.ingestion` es el registro de
  ficheros (ruta, sha256, tamaño, fuente, estado, fecha). `silver.poll` tiene
  `revision_id` (BIGINT, no nulo) **sin** clave ajena.
- `ingestor/src/ingestor/polls/fetch.py`: solo stdlib; resuelve la revisión por
  la API, descarga el wikitexto con `oldid` y lo escribe de forma atómica en
  `data/raw/polls/wikipedia-en/<página>/{revid}.wikitext`
  (`snapshot_path`, `_write_snapshot`). El ciclo sin novedades comprueba el
  fichero y hace una sola llamada a la API.
- `ingestor/src/ingestor/polls/loaders/polls.py`: registra el snapshot en
  `bronze.ingestion` (`find_registered`/`register`/`mark` + `sha256`), aplica el
  guard por `max(poll.revision_id)`, parsea el fichero y llama a
  `load_polls`; el estado del fichero pasa a `processed`/`failed`.
- `ingestor/src/ingestor/polls/loaders/silver.py`: `load_polls` borra
  `poll_result`/`poll` e inserta las filas con el `revision_id` recibido.
- `ingestor/src/ingestor/commands/polls.py` y `cli.py`: `fetch-polls [--page]`
  (sin base de datos) y `ingest-polls [ruta] [--force]` (ruta por defecto
  `RAW_DIR/polls`).
- Tests: `conftest.py` traduce `bronze`/`silver`/`gold` a
  `polls_test_bronze`/`polls_test_silver`/`polls_test_gold` y hace
  `create_all`; `test_polls_fetch.py` comprueba los ficheros con `FakeOpener`;
  `test_polls_load.py` comprueba `bronze.ingestion`; `test_polls_run.py` (live)
  lee el snapshot más reciente y `bronze.ingestion`; `test_polls_schedule.py` y
  `test_gold.py` siembran `Poll` directamente.
- Base local: 588 sondeos (`max(revision_id) = 1383194971`), 69 filas en
  `bronze.ingestion` (65 de elecciones + 4 snapshots de sondeos) y 4 ficheros
  `.wikitext` en `data/raw/polls/wikipedia-en/2026-general/`. El snapshot
  `1383194971` no tiene fila de bronce en la base.
- Documentación afectada: `.agents/architecture.md`,
  `.agents/data-model.md`, `.agents/data-sources.md`, `.agents/environment.md`,
  `.agents/status.md`, `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md`,
  `README.md` y `docs/db/schema.drawio`.

## Decisiones

### 1. `bronze.poll_snapshot`: una fila por revisión

```python
class PollSnapshot(Base):
    """One Wikipedia polls revision stored as the bronze snapshot."""

    __tablename__ = "poll_snapshot"
    __table_args__: ClassVar[TableArgs] = {"schema": "bronze"}

    revision_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    page: Mapped[str | None] = mapped_column(Text)  # title; null from a local file
    wikitext: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64), unique=True)
    status: Mapped[str] = mapped_column(String(20), default="registered")
```

- **PK natural `revision_id`**: el id de revisión de MediaWiki es único y
  estable (como `ine_code` en geografía), y es la clave que ya usa
  `silver.poll`; evita una columna sustituta y un join extra.
- **`page` nullable**: `fetch-polls` guarda el título; un `.wikitext` local no
  lleva el título en la ruta, así que no se inventa. El linaje no depende de
  `page` (la clave es `revision_id`).
- **`sha256` único**: misma garantía que `bronze.ingestion`; una revisión nueva
  con contenido idéntico no duplica el snapshot. El `fetch` lo comprueba tras
  descargar y no inserta (R9).
- **`status`**: `registered` → `processed` | `failed`, el mismo vocabulario que
  `bronze.ingestion`. La tabla es el registro de sondeos; `bronze.ingestion`
  sigue siendo el de elecciones (R24).
- Sin `source`: la tabla es de sondeos de Wikipedia (`wikipedia-en`); no se
  añade una columna que no pide la acceptance. Si aparece otra wiki, será otra
  feature.
- Inmutabilidad: una vez insertada, la fila no se actualiza en contenido,
  `sha256` ni `page`; solo cambia `status` (R17).

### 2. `silver.poll.revision_id` → bronce

```python
revision_id: Mapped[int] = mapped_column(
    ForeignKey("bronze.poll_snapshot.revision_id")
)
```

La clave ajena hace que el linaje sea verificable por la base y consultable con
un `JOIN` (R19). No se añade índice: `silver.poll` tiene cientos de filas y el
guard usa `max()`; el coste es despreciable y un índice extra no aporta a este
volumen. La clave ajena restringe el borrado de un snapshot con sondeos; el
bronce es inmutable y no se borra.

### 3. `fetch-polls` escribe en Postgres y deja de escribir ficheros

```python
class FetchOutcome(NamedTuple):
    revid: int
    timestamp: str
    downloaded: bool


def fetch_snapshot(
    page: str = DEFAULT_PAGE,
    *,
    session_factory: sessionmaker,
    opener: Opener | None = None,
) -> FetchOutcome: ...
```

Flujo:

1. `resolve_revision(page, opener)` (una llamada a la API).
2. Si `session.get(PollSnapshot, revid)` existe → log «snapshot up to date»,
   `downloaded=False`, exit 0. No hay segunda llamada (R8).
3. `download_wikitext(revid, opener)`, `sha256` de los bytes y decodificación
   UTF-8.
4. Si ya hay una fila con ese `sha256` bajo otra revisión → log «content
   already stored as revision X», `downloaded=False`, exit 0 (R9).
5. `INSERT` con `revision_id`, `page`, `wikitext`, `sha256`, `status =
   registered`.

Se eliminan `snapshot_path`, `snapshot_dir`, `DEFAULT_SNAPSHOT_DIR`,
`_write_snapshot` y el parámetro `raw_dir`; `tempfile`/`os`/`Path` dejan de
usarse en `fetch.py`. El comando `fetch-polls` necesita base de datos (el
`cli.py` le pasa `SessionLocal`) y `--page` se conserva. Un fallo de red sigue
saliendo como `IngestError` (exit 1) y no deja fila (R10, R11).

### 4. `ingest-polls --from-bronze` y la ruta local

```python
def ingest_polls_bronze(
    session_factory: sessionmaker, force: bool = False
) -> list[PollsOutcome]: ...


def ingest_polls_path(
    session_factory: sessionmaker,
    path: Path,
    raw_dir: Path,
    force: bool = False,
) -> list[PollsOutcome]: ...
```

Ambas vías comparten `_load_snapshot(session_factory, revision_id, force,
file)`, que:

1. lee la fila de `bronze.poll_snapshot` (si no existe, `IngestError`);
2. aplica el estado (`processed` y sin `--force` → `skipped`) y el guard
   (`revision_id < max(silver.poll.revision_id)` y sin `--force` → warning y
   `skipped`, exit 0, R20);
3. parsea `snapshot.wikitext` y llama a `load_polls` en una transacción;
4. marca `processed` o, si algo falla, `failed` y propaga (R13, R14).

- **Desde bronce**: `ingest_polls_bronze` ejecuta primero
  `resolve_poll_elections` (también sin snapshots pendientes, R22), selecciona
  los `revision_id` en orden ascendente y procesa cada uno. No toca
  `data/raw/`; es la vía de despliegue (R12).
- **Desde fichero**: `ingest_snapshot` lee el `.wikitext`, calcula su sha y
  llama a `_ensure_snapshot`, que inserta la fila si la revisión no existe
  (`page=None`, `wikitext` del fichero, `sha256`, `registered`; R16). Si ya
  existe, **no la modifica**: se carga el wikitexto de bronce (R17). Si la
  revisión no existe pero el `sha256` ya está bajo otra revisión (un fichero
  copiado con otro nombre), reutiliza esa fila con un warning y devuelve su
  `revision_id`; la carga usa el id efectivo para no violar el único. Después
  `_load_snapshot` hace el trabajo común. Se conserva la comprobación de que el
  fichero está bajo `RAW_DIR` y el orden ascendente de `_snapshot_files`.
- **Registro**: los sondeos dejan de escribir `bronze.ingestion` (R24); el
  estado vive en `bronze.poll_snapshot`. `bronze.ingestion` no se toca para
  elecciones.
- **Un fallo por snapshot no aborta los demás**: `ingest_polls_path` y
  `ingest_polls_bronze` capturan `IngestError` por unidad y devuelven
  `PollsOutcome(..., "failed", revision_id)`; la CLI sale con 1 si alguno falla.

`PollsOutcome.file` pasa a `Path | None` (`None` cuando viene de bronce); el
resto de campos no cambia. No se añaden excepciones: se reutiliza `IngestError`.

### 5. CLI

- `fetch-polls` no cambia de opciones; `run_fetch(args, session_factory=...)`.
- `ingest-polls` añade `--from-bronze`:
  ```python
  if args.from_bronze:
      outcomes = ingest_polls_bronze(session_factory, force=args.force)
  else:
      outcomes = ingest_polls_path(
          session_factory, args.path or settings.raw_dir / "polls",
          settings.raw_dir, force=args.force,
      )
  ```
- Sin `--from-bronze`, el comportamiento de ruta es el actual (R15/R23). Con
  `--from-bronze`, la ruta posicional se ignora (documentado en `ingesta.md`).
- `cli.main` pasa `SessionLocal` a `polls.run_fetch` y mantiene el
  `except IngestError` con exit 1.

### 6. Migración

- `uv run alembic revision --autogenerate -m "bronze poll snapshots"` con
  `down_revision = "bd22327c1d90"`; el fichero queda como
  `<rev>_bronze_poll_snapshots.py`.
- Contenido generado y revisado:
  1. `op.create_table("poll_snapshot", ...)` en `bronze` con `revision_id`
     PK, `page` nullable, `wikitext` no nulo, `sha256` no nulo y único,
     `status` no nulo (default del modelo).
  2. `op.create_foreign_key(..., source_schema="silver",
     referent_schema="bronze")` de `poll.revision_id` a
     `poll_snapshot.revision_id`.
- **Única edición manual**: `postgresql_not_valid=True` en la creación de la
  clave ajena. La base local tiene 588 filas de `silver.poll` (revisión
  `1383194971`) sin fila en bronce: una clave ajena validada haría fallar
  `alembic upgrade head`. `NOT VALID` no comprueba las filas existentes pero
  **sí** valida las nuevas; el contenido y el linaje se completan con la
  recarga del snapshot (`ingest-polls ... --force`). No se borran sondeos ni se
  inventan filas de bronce. `alembic check` no compara el estado de validación
  (SQLAlchemy no lo refleja en las claves ajenas), así que no hay drift. El
  modelo no declara `postgresql_not_valid`: los esquemas de test se crean con
  `create_all` y una clave ajena validada.
- `downgrade`: `drop_constraint` de la clave ajena y `drop_table` de
  `poll_snapshot`; no se toca `silver` más allá de la restricción.
- El `CREATE SCHEMA IF NOT EXISTS bronze` no es necesario: el esquema existe
  desde `2a1c9e836128`; se revisa igualmente que la cadena desde cero lo crea.
- Evidencia local: `uv run alembic upgrade head` sobre la base con 588 sondeos,
  `uv run alembic check` sin drift y la recarga de `1383194971` con
  `ingest-polls ... --force` (linaje completo). Se documenta en
  `progress/impl_bronze_poll_snapshots.md`.

### 7. ERD (`docs/db/schema.drawio`)

- **Bronze polls**: la tabla `poll_snapshot` (columnas y PK/UK) sustituye al
  nodo de fichero como bronce; una flecha de `fetch-polls` (Wikipedia) a la
  tabla y una nota de que `data/raw/polls/*.wikitext` es una **entrada local
  opcional** de `ingest-polls`, no el almacenamiento de bronce.
- **Silver polls**: la fila `revision_id` de `poll` lleva el marcador de clave
  ajena y se añade una caja atenuada `poll_snapshot` (solo `revision_id`) con
  una arista `sp_rel_poll_snapshot_poll` (`ERone` → `ERzeroToMany`), como las
  de `party` y `election`.
- Se respeta el estilo nativo y las reglas del skill `database-erd-drawio`
  (contenedores de tabla, fila de PK/FK/UK, conectores a las filas).

### 8. Documentación

- `.agents/architecture.md`: el bronce de sondeos es `bronze.poll_snapshot`
  (Postgres), no un fichero; flujo `fetch-polls → bronze.poll_snapshot →
  silver`; `data/raw/polls/` solo como entrada local opcional.
- `.agents/data-model.md`: `bronze.poll_snapshot` (revisión, página, wikitexto,
  sha256, estado) y `silver.poll.revision_id` como FK; `bronze.ingestion`
  queda como registro de elecciones.
- `.agents/data-sources.md`: el snapshot vive en bronce; el fichero local es
  opcional; licencia y rarezas sin cambios.
- `docs/ingestor/ingesta.md`: `fetch-polls` escribe en bronce y no en disco;
  `ingest-polls --from-bronze`; estados; `page` nulo en la ruta local; linaje;
  el ciclo 2×/día.
- `ingestor/AGENTS.md`: `polls/fetch.py` con base de datos, `loaders/polls.py`
  con la tabla y `--from-bronze`, migración nueva y comandos.
- `.agents/status.md`: estado de la feature y de la migración.
- `.agents/environment.md`: el cron local encadena
  `ingest-polls --from-bronze` (mismo job, sin cambios de topología).
- `README.md`: el bloque de carga usa `ingest-polls --from-bronze`.

### 9. Tests (los escribe `test-generator`; el `implementer` no los edita)

| Área | Tests previstos |
| --- | --- |
| Modelo | `test_poll_snapshot_pk_and_columns`, `test_poll_revision_fk` (`test_polls_model.py`) |
| Migración | migración nueva con `poll_snapshot`, FK y `postgresql_not_valid=True`; `test_alembic_check_has_no_drift` (live) |
| Fetch | `test_fetch_writes_bronze_snapshot`, `test_fetch_no_news_single_api_call`, `test_fetch_identical_content_other_revision_not_duplicated`, `test_fetch_failure_leaves_no_snapshot`, `test_fetch_writes_no_wikitext_file` |
| Carga desde bronce | `test_ingest_from_bronze_loads_silver`, `test_ingest_marks_snapshot_processed`, `test_cli_from_bronze_flag`, `test_lineage_join_returns_page_and_wikitext` |
| Ruta local | `test_ingest_file_path_still_loads`, `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_uses_bronze_content_not_file`, `test_poll_ingest_does_not_touch_bronze_ingestion` |
| Guard e idempotencia | `test_guard_ignores_older_bronze_revision`, `test_reprocess_same_revision_no_duplicates`, `test_from_bronze_without_pending_still_resolves_elections` |
| Fallo | `test_ingest_failure_marks_failed_and_keeps_silver` |
| ERD | página «Bronze polls» con `poll_snapshot` y columnas; «Silver polls» con FK y caja atenuada |
| Docs | `test_docs_architecture`, `test_docs_data_model`, `test_docs_data_sources`, `test_docs_ingesta`, `test_docs_ingestor_agents`, `test_docs_environment_schedule`, `test_readme_data` |

- Los tests de base usan el fixture `db` (esquemas de test); los de fetch
  inyectan `FakeOpener` y nunca llaman a `urlopen` real (R25).
- `test_polls_fetch.py` se reescribe parcialmente: se retiran los tests que
  asumían ficheros (`snapshot_path`, `snapshot_dir`, escritura atómica, skip
  por fichero, `--page` a carpeta, descarga a `data/raw/`) y `test_stdlib_only`
  se sustituye por la comprobación de que el transporte HTTP sigue siendo
  `urllib` inyectable (el módulo ya importa SQLAlchemy). El resto de tests de
  bronce se añaden en T1/T7.
- Cualquier test que siembre un `Poll` directamente debe sembrar antes su
  `PollSnapshot` (la FK lo exige): `test_polls_load.py` (`_add_poll`),
  `test_polls_schedule.py` (`_seed_pending_poll`) y `test_gold.py` (sondeos de
  las vistas). El ciclo sin novedades de `test_polls_schedule.py` siembra el
  snapshot en bronce, no un fichero.
- `test_polls_run.py` (live) pasa de `bronze.ingestion` a
  `bronze.poll_snapshot` para el snapshot más reciente y comprueba el linaje.

## Fuentes de verdad del modelo

1. **ERD** — `docs/db/schema.drawio`: «Bronze polls» con `poll_snapshot` y sus
   columnas; «Silver polls» con `poll.revision_id` como FK y la caja atenuada
   `poll_snapshot`.
2. **Modelos** — `ingestor/src/ingestor/models.py`: clase `PollSnapshot` e
   `silver.poll.revision_id` con `ForeignKey("bronze.poll_snapshot.revision_id")`.
3. **Migración** — `ingestor/alembic/versions/<rev>_bronze_poll_snapshots.py`:
   tabla, clave ajena `NOT VALID`, `downgrade` que la deshace.

`alembic check` (R4) es la garantía de que los tres no divergen. No se tocan
`gold` ni `web/`: `gold.poll_flat`/`poll_trend` ya exponen `revision_id`.

## Ficheros

**Producción**

- `ingestor/src/ingestor/models.py` — `PollSnapshot` y FK de `Poll`.
- `ingestor/alembic/versions/<rev>_bronze_poll_snapshots.py` — migración.
- `ingestor/src/ingestor/polls/fetch.py` — escritura en bronce, sin ficheros.
- `ingestor/src/ingestor/polls/loaders/polls.py` — carga desde bronce y desde
  fichero, estados, guard y `PollsOutcome`.
- `ingestor/src/ingestor/commands/polls.py` — `--from-bronze` y sesión de
  `fetch-polls`.
- `ingestor/src/ingestor/cli.py` — inyección de `SessionLocal` en
  `fetch-polls`.

**Tests y fixtures** (los escribe `test-generator`)

- `ingestor/tests/test_polls_model.py`, `test_polls_fetch.py`,
  `test_polls_load.py`, `test_polls_schedule.py`, `test_polls_run.py` y
  `test_gold.py`; fixtures de `fixtures/wikipedia_polls/` sin cambios (el
  wikitexto de prueba ya existe).

**Documentación y ERD**

- `docs/db/schema.drawio`, `.agents/architecture.md`,
  `.agents/data-model.md`, `.agents/data-sources.md`,
  `.agents/environment.md`, `.agents/status.md`,
  `docs/ingestor/ingesta.md`, `ingestor/AGENTS.md` y `README.md`.

**Sin cambios**: `gold.py`, `docs/db/gold.md`, `web/`, dependencias,
`bronze.py` (sigue sirviendo a las elecciones) y los adaptadores/lexer.

## Firmas nuevas y cambios de contrato

- `models.PollSnapshot` con `revision_id`, `page`, `wikitext`, `sha256`,
  `status` (tabla `bronze.poll_snapshot`).
- `Poll.revision_id` con `ForeignKey("bronze.poll_snapshot.revision_id")`.
- `polls.fetch.fetch_snapshot(page=DEFAULT_PAGE, *, session_factory,
  opener=None) -> FetchOutcome`; `FetchOutcome(revid, timestamp, downloaded)`
  (sin `path`).
- `polls.loaders.polls.ingest_polls_bronze(session_factory, force=False) ->
  list[PollsOutcome]`.
- `polls.loaders.polls.PollsOutcome.file: Path | None` (`None` desde bronce).
- CLI `ingest-polls --from-bronze`.
- Se retiran `snapshot_path`, `snapshot_dir`, `DEFAULT_SNAPSHOT_DIR` y
  `_write_snapshot` de `fetch.py`.
- Sin excepciones nuevas: se reutiliza `IngestError` para la ruta inexistente,
  la revisión desconocida y los fallos de parseo/validación.

## Alternativas descartadas

1. **Guardar el wikitexto en `bronze.ingestion`**: mezcla el registro de
   ficheros de elecciones con el contenido de sondeos, obliga a columnas
   nulables para ambos y no da una PK de revisión; el `sha256` del registro no
   identifica una revisión. Se prefiere una tabla propia.
2. **Mantener el fichero de `data/raw/` y añadir una copia en Postgres**: dos
   fuentes de verdad, el ciclo «sin novedades» tendría que comprobar ambas y la
   documentación seguiría diciendo que el bronce es un fichero. Se descarta; el
   fichero queda solo como entrada local opcional.
3. **Almacenamiento de objetos**: el usuario decidió Postgres; añade
   infraestructura, credenciales y dependencias que no resuelven nada aquí.
4. **Un comando nuevo `ingest-polls-bronze`**: duplica el CLI y la resolución de
   elección; `--from-bronze` mantiene un solo comando y un solo camino de
   carga.
5. **Clave ajena validada y borrado/backfill de los 588 sondeos locales**:
   borrar datos derivados o inventar filas de bronce sin contenido. `NOT VALID`
   conserva los datos, valida lo nuevo y la recarga completa el linaje; la
   alternativa destructiva no está justificada.
6. **`snapshot_id` sustituto en `poll`**: un `id` extra y un join más para algo
   que la revisión ya identifica; la acceptance nombra `revision_id` y la PK
   natural es estable.
7. **`page NOT NULL` con un placeholder para la ruta local**: inventa el título
   que el fichero no lleva; `page` nullable es honesto y no afecta al linaje.
8. **Índice en `poll.revision_id`**: cientos de filas y un `max()`; no aporta
   al volumen actual. Se revisará si `silver.poll` crece.

## Riesgos y notas

- **Filas locales previas**: tras `alembic upgrade head`, los 588 sondeos
  locales no tienen fila de bronce hasta la recarga (la FK es `NOT VALID`). La
  evidencia final recarga `1383194971` y comprueba el `JOIN` completo. Sin esa
  recarga, un `JOIN` de linaje local devuelve 0 filas para ellos; los tests
  herméticos no dependen de la base local.
- **`page` nulo en la ruta local**: es esperado; `fetch-polls` sí guarda el
  título. La documentación lo dice para que no parezca un fallo.
- **`fetch-polls` ahora necesita Postgres**: el cron local y el README cambian
  a `ingest-polls --from-bronze`; no se implementa ni cambia el job
  (topología fuera de alcance).
- **Contenido idéntico en otra revisión**: no se inserta una segunda fila
  (sha único); el log indica la revisión ya almacenada. Es el mismo criterio de
  deduplicación que el bronce de ficheros.
- **Un fallo de parseo marca `failed`**: la fila de bronce queda con el
  wikitexto original y se puede reintentar; el rollback de `silver` conserva el
  último snapshot bueno.
- **Tests con FK**: cualquier `Poll` sembrado directamente necesita su
  `PollSnapshot`; el test-generator actualiza los seeds de `test_polls_load`,
  `test_polls_schedule` y `test_gold`.
- **Volumen**: el wikitexto ronda 650 KB por revisión; `TEXT`/TOAST lo maneja.
  El número de revisiones es pequeño (una por ciclo con novedades).

## Rama y PR

Pendiente de decisión del usuario; este spec **no** asume trabajo directo en
`main`. La convención de [`.agents/style.md`](../../.agents/style.md) es una
rama `feature/bronze-poll-snapshots` y un PR por feature; la 21 es sucesora de
la 20 en la iniciativa `polls-wikipedia`, que se cerró en `main` (commits
`e1e7023`, `c409bf7`, `dfb4362`). Si el usuario elige rama, el `leader` la
prepara con `github-handler` (fetch, base `main` y verificación del estado de la
PR de la 20) y registra remoto, base y SHAs en `progress/current.md`; si elige
trabajo directo, se autoriza expresamente como en la 20. Ninguna operación de
git/PR forma parte de la implementación.
