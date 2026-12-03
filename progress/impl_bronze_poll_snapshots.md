# Implementación — feature 21 `bronze_poll_snapshots`

- **Rama**: `feature/bronze-poll-snapshots` (base `main` en `dfb4362`), trabajo sin
  commitear en el working tree.
- **Contrato inmutable**: [`progress/tests_bronze_poll_snapshots.md`](tests_bronze_poll_snapshots.md)
  (leído completo; SHA-256 de sus tests verificados antes y después).
- **Estado**: **GREEN / final** (tras la corrección de la revisión, §9). T2, T4,
  T6, T8, T10, T12, T14 y T15 completadas; suite completa `334 passed` (0
  skipped), `ruff check`/`ruff format --check` y `alembic check` verdes,
  `./init.sh` exit 0. No se ha editado ningún test; las correcciones de contrato
  las hizo el `test-generator` (§5 y §9).

## 1. RED reproducido antes de tocar producción

```sh
cd ingestor
uv run pytest -q
```

- **Exit 1**, `52 failed, 281 passed in 34.60s`, **0 skipped**. Coincide con el
  contrato §4 (52/281/0).
- Baselines SHA-256 de §3 verificados contra el working tree antes de editar:
  los 8 tests + `conftest.py` coinciden exactamente (mismos valores que §3).
- Fallos agrupados por causa exactamente como §4: `ImportError: cannot import
  name 'PollSnapshot'`, `KeyError: 'bronze.poll_snapshot'`, `TypeError:
  fetch_snapshot() got an unexpected keyword argument 'session_factory'`, fetch
  que aún escribe fichero, migración ausente, ERD y docs sin las subcadenas.

## 2. Cambios de producción por tarea

### T2 — modelo, fetch a bronce, loader y CLI (R1, R2, R7, R12, R13, R18, R19, R23, R25)

- `ingestor/src/ingestor/models.py`: clase `PollSnapshot` (`bronze.poll_snapshot`:
  `revision_id` BigInteger PK, `page` Text nullable, `wikitext` Text NOT NULL,
  `sha256` String(64) único NOT NULL, `status` String(20) default `registered`).
  `Poll.revision_id` ahora `ForeignKey("bronze.poll_snapshot.revision_id")`.
- `ingestor/src/ingestor/polls/fetch.py`: `FetchOutcome(revid, timestamp,
  downloaded)` sin `path`; `fetch_snapshot(page=DEFAULT_PAGE, *,
  session_factory, opener=None)`. Flujo: resolver revisión → si existe en
  bronce, `up to date` sin segunda llamada → descargar → deduplicar por `sha256`
  bajo otra revisión → insertar `registered`. Eliminados `snapshot_path`,
  `snapshot_dir`, `DEFAULT_SNAPSHOT_DIR`, `_write_snapshot`, `tempfile`/`os`/
  `Path`/`re` y la escritura de ficheros. HTTP sigue siendo `urllib`
  inyectable.
- `ingestor/src/ingestor/polls/loaders/polls.py`: `PollsOutcome.file: Path |
  None`; `ingest_polls_bronze` (resolución de elección primero, selección
  ascendente, error por snapshot sin abortar el resto), `ingest_polls_path`
  (ruta local), `ingest_snapshot`, `_ensure_snapshot` (inserta `page=None` o
  reutiliza por sha con warning, sin sobrescribir), `_load_snapshot` (lee
  siempre el wikitexto de bronce, estado + guard + plata + `processed`/`failed`).
  El loader de sondeos ya no usa `bronze.ingestion`.
- `ingestor/src/ingestor/commands/polls.py`: `--from-bronze`; `run_fetch(args, *,
  session_factory)`.
- `ingestor/src/ingestor/cli.py`: inyecta `SessionLocal` en `fetch-polls`.

### T4 — migración (R3, R4, R26)

- `uv run alembic revision --autogenerate -m "bronze poll snapshots"` →
  `ingestor/alembic/versions/9620ac451df5_bronze_poll_snapshots.py`
  (`down_revision = "bd22327c1d90"`).
- Revisión manual de la migración: `op.create_table("poll_snapshot", ...,
  schema="bronze")` y `op.create_foreign_key(...)` de `silver.poll.revision_id`
  a `bronze.poll_snapshot.revision_id` con `postgresql_not_valid=True`.
  Además se nombró la FK (`poll_revision_id_fkey`) porque autogenerate la generó
  anónima y el `drop_constraint(None)` del downgrade habría fallado (warning
  explícito de Alembic); el `downgrade` la borra por nombre. Es la única
  corrección sobre lo generado, dentro del mismo bloque de la FK.
- `uv run alembic upgrade head` sobre la base local:
  `Running upgrade bd22327c1d90 -> 9620ac451df5, bronze poll snapshots` (sin
  error; 588 filas previas de `silver.poll`).
- `uv run alembic check`: `No new upgrade operations detected.`
- Estado en la base: `alembic_version = 9620ac451df5`;
  `pg_constraint` → `('poll_revision_id_fkey', convalidated = false)`.

### T6 — ERD (R5, R6)

`docs/db/schema.drawio`:

- Página **Bronze polls**: nodo de fichero sustituido por la tabla nativa
  `poll_snapshot` (`revision_id` PK, `page` NULL, `wikitext` NOT NULL, `sha256`
  UK, `status` NOT NULL), flecha `shape=step` desde «fetch-polls (Wikipedia
  API)», nota de `data/raw/polls/...` como entrada local opcional y la caja
  `ingestion` atenuada como referencia de elecciones.
- Página **Silver polls**: caja atenuada `poll_snapshot` (solo `revision_id`),
  fila `poll.revision_id` marcada `FK3` y arista
  `sp_rel_poll_snapshot_poll` (`ERone` → `ERzeroToMany`).
- El validador del skill (`validate_erd.py`) da los mismos 8 errores/6 avisos
  que el fichero de `HEAD` (ids `0`/`1` repetidos por las 5 páginas y tablas
  `gold` sin PK, preexistentes); no hay ningún error nuevo de tabla/arista.

### T8 — bordes de `fetch-polls` (R8, R9, R10, R11)

Cubierto en `fetch.py`: revisión existente = una única llamada API + exit 0;
sha idéntico bajo otra revisión = sin fila duplicada + exit 0; fallo de descarga
= `IngestError` (exit 1) sin fila; sin escritura de `.wikitext` (no queda ningún
`Path` de snapshot en el módulo).

### T10 — ruta local y registro (R15, R16, R17, R24)

`ingest_snapshot`/`_ensure_snapshot`: fila nueva con `page=None`, sha256 del
fichero y `registered`; revisión existente inmutable (se parsea el wikitexto de
bronce); sha repetido bajo otra revisión reutiliza la fila con warning;
`bronze.ingestion` no se toca para sondeos.

### T12 — guard, idempotencia, resolución y fallo (R14, R20, R21, R22)

`_load_snapshot`: `processed` sin `--force` → `skipped`; revisión anterior a
`max(silver.poll.revision_id)` → warning y `skipped` (exit 0); selección
ascendente desde bronce; `resolve_poll_elections` corre también sin snapshots
pendientes; fallo = rollback de `silver`, `status='failed'` y propagación
(CLI exit 1) sin abortar el resto de snapshots.

### T14 — documentación (R27, R28)

Actualizados: `.agents/architecture.md`, `.agents/data-model.md`,
`.agents/data-sources.md`, `.agents/environment.md` (cron a
`ingest-polls --from-bronze`, misma topología), `.agents/status.md`,
`docs/ingestor/ingesta.md`, `ingestor/AGENTS.md` y `README.md`. Sin cambios en
`web/` ni en la topología de despliegue.

## 3. T15 — verde y linaje local

Recarga (sin `fetch-polls`, para no mover `silver` fuera de la revisión local):

```sh
cd ingestor
uv run ingestor ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext --force
# ... processed revision 1383194971 (588 polls); exit 0
```

Evidencia SQL (base local):

| Consulta | Resultado |
| --- | --- |
| `select revision_id, page, status, sha256 from bronze.poll_snapshot` | `1383194971, NULL, processed, 75870f5b32c0a7eebb51d5f2e7cc65e6fb11c52fcfab6220376acca1b74015c5` |
| sha256 del fichero local | `75870f5b32c0...74015c5` (coincide) |
| `select count(*), count(distinct revision_id) from silver.poll` | `588, 1` |
| `poll JOIN poll_snapshot` por `revision_id` | `588` |
| `select count(*) from silver.poll_result` | `6285` |
| `select count(*) from bronze.ingestion` | `69` (sin filas nuevas de sondeos) |
| `select count(*) from bronze.poll_snapshot` | `1` |

Segunda recarga con `--force`: exit 0, `processed revision 1383194971 (588
polls)`; conteos idénticos (`bronze.poll_snapshot=1`, `silver.poll=588`,
`poll_result=6285`, linaje 588). Los 8 tests live de `test_polls_run.py` pasan,
incluido `test_snapshot_present_and_registered_processed` (sha, estado
`processed` y `linked == loaded`).

## 4. Verde final (gate completo)

```sh
cd ingestor
uv run pytest -q
# 333 passed in 32.89s; exit 0; 0 skipped
```

```sh
cd ingestor
uv run ruff check .            # All checks passed!
uv run ruff format --check .   # 57 files already formatted
uv run alembic check           # No new upgrade operations detected.
uv run alembic current         # 9620ac451df5 (head)
```

```sh
./init.sh                      # exit 0
# [OK] ruff check · ruff format · pytest · web tests · web lint · alembic check
# [OK] harness ready (18 warning(s), todos preexistentes de specs antiguas)
```

Verificación dirigida adicional (misma implementación): `107 passed` en
`test_polls_model.py`, `test_polls_fetch.py`, `test_polls_load.py`,
`test_polls_schedule.py`, `test_party_reload.py`, `test_close_minor.py` y el
test de docs de `test_gold.py`; `8 passed` en los live de `test_polls_run.py`.

## 5. Corrección del contrato resuelta (solo test)

El único fallo del gate anterior era
`test_gold.py::test_silver_metadata_has_no_new_aggregates`: comparaba el mapa
exacto de `Base.metadata.tables` contra `SILVER_TABLES` y no inventariaba la
tabla exigida por R1. El `test-generator` añadió `bronze.poll_snapshot` con sus
cinco columnas a `SILVER_TABLES` y refrescó el contrato (nuevo §9), sin añadir
filtros ni exclusiones: el invariante exacto se conserva.

- Nuevo SHA-256 de `ingestor/tests/test_gold.py`:
  `0c342f8361cf5e2a89ce4f2d1aba47e549763da032b992f04949ecc36ad29d20`
  (coincide con el contrato refrescado §3/§9).
- El resto de SHA-256 de §3 no cambia (verificado contra el working tree).
- El `implementer` no editó ningún test: solo comprobó los SHA y re-ejecutó el
  gate. No hay deuda de producción conocida.

## 6. Trazabilidad `R<n>` → test → resultado

| R | Test(s) | Resultado |
| --- | --- | --- |
| R1 | `test_poll_snapshot_pk_and_columns` | PASS |
| R2 | `test_poll_revision_fk` | PASS |
| R3 | `test_migration_creates_poll_snapshot_and_fk` + migración aplicada | PASS |
| R4 | `test_alembic_check_has_no_drift` + `alembic check` manual | PASS |
| R5 | `test_bronze_polls_page_shows_snapshot_flow` | PASS |
| R6 | `test_silver_polls_page_dimms_party_and_election` | PASS |
| R7 | `test_fetch_writes_bronze_snapshot`, `test_page_option_stores_title`, `test_injectable_urllib_transport` | PASS |
| R8 | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0` | PASS |
| R9 | `test_fetch_identical_content_other_revision_not_duplicated` | PASS |
| R10 | `test_fetch_failure_leaves_no_snapshot`, `test_cli_failure_exit_1` | PASS |
| R11 | `test_fetch_writes_no_wikitext_file` | PASS |
| R12 | `test_ingest_from_bronze_loads_silver`, `test_cli_from_bronze_flag`, `test_from_bronze_processes_pending_in_ascending_order` (dos pendientes 200/300 en orden ascendente) | PASS |
| R13 | `test_ingest_marks_snapshot_processed` | PASS |
| R14 | `test_ingest_failure_marks_failed_and_keeps_silver` | PASS |
| R15 | `test_ingest_file_path_still_loads`, `test_cli_registers_and_loads` | PASS |
| R16 | `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_cli_registers_and_loads` | PASS |
| R17 | `test_file_ingest_uses_bronze_content_not_file` | PASS |
| R18 | `test_ingest_from_bronze_loads_silver`, `test_ingest_file_path_still_loads` | PASS |
| R19 | `test_lineage_join_returns_page_and_wikitext` + live `test_snapshot_present_and_registered_processed` (588/588) | PASS |
| R20 | `test_guard_ignores_older_revision` (fichero local antiguo: warning, exit 0, silver intacto y **sin fila de bronce**), `test_guard_ignores_older_bronze_revision` (fila de bronce ya existente) | PASS |
| R21 | `test_reprocess_same_revision_no_duplicates` + doble `--force` local sin duplicados | PASS |
| R22 | `test_from_bronze_without_pending_still_resolves_elections` | PASS |
| R23 | `test_cli_from_bronze_flag` | PASS |
| R24 | `test_poll_ingest_does_not_touch_bronze_ingestion`, `test_cli_registers_and_loads` | PASS |
| R25 | `FakeOpener` + `test_no_real_urlopen_used` + esquemas de test; suite con 0 skips | PASS |
| R26 | migración con `postgresql_not_valid=True` + `upgrade head` real con 588 filas | PASS |
| R27 | `test_docs_architecture`, `test_data_model_v2_describes_polls_tables`, `test_docs_data_model`, `test_docs_data_sources`, `test_docs_ingesta` (x2) | PASS |
| R28 | `test_docs_ingestor_agents` (x2), `test_status_document_current`, `test_docs_environment_schedule`, `test_readme_data` | PASS |

## 7. Inventario de tests (SHA-256 final vs contrato refrescado)

Comparados contra el baseline del contrato refrescado §3 (no contra `HEAD`).
Todos coinciden; los dos únicos cambios respecto al contrato original son del
`test-generator`, no del implementer: `SILVER_TABLES` en `test_gold.py` (§5) y
el refuerzo R20 + el test de orden R12 en `test_polls_load.py` (§9 del contrato).

| Fichero | SHA-256 |
| --- | --- |
| `ingestor/tests/test_polls_model.py` | `dceb1c76d7a97c035a78378d4d16bfc0a9e0a9b301257cdca1fe9c12dd4a91ba` |
| `ingestor/tests/test_polls_fetch.py` | `747e8e958ad175a40eb483c399d67a25ca053a3c9a061e4aacd4cd77d0102753` |
| `ingestor/tests/test_polls_load.py` | `b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b` |
| `ingestor/tests/test_polls_schedule.py` | `a954008976561e6b0f19270368df4489b8671583737650889fb8c1a1784037b7` |
| `ingestor/tests/test_polls_run.py` | `65cdb0d1ca6db38dba05becf08eec03eccdbbcc890dac08a6feec71f053f8d0c` |
| `ingestor/tests/test_gold.py` | `0c342f8361cf5e2a89ce4f2d1aba47e549763da032b992f04949ecc36ad29d20` |
| `ingestor/tests/test_party_reload.py` | `c03ec476ce1e383c806ffdbb526b5332ea0fda4d9a5792359b9f1d4601d48b9a` |
| `ingestor/tests/test_close_minor.py` | `75287bef3413b913a912426a5196eb39ab43210d79bdc9b5d038757b90e6315f` |
| `ingestor/tests/conftest.py` | `b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100` |

Fixture de `ingestor/tests/fixtures/wikipedia_polls/` (11 ficheros): sin cambios
respecto al inventario §3 del contrato.

Ningún fichero de test, fixture, snapshot, asset, `progress/tests_*.md`,
`progress/current.md`, `feature_list.json` ni `specs/021_*` (salvo los checkboxes
T2/T4/T6/T8/T10/T12/T14/T15) fue editado por este agente. Los cambios de
`test_gold.py` (§5) y `test_polls_load.py` (§9) son del `test-generator`.

## 8. Desviaciones y pendientes

1. **FK nombrada**: además de `postgresql_not_valid=True`, la FK se nombró
   `poll_revision_id_fkey` (autogenerate la dejó anónima y su
   `drop_constraint(None)` habría fallado). Sin impacto en R3/R4/R26.
2. **Sin pendientes**: el test desactualizado se corrigió vía `test-generator` y
   el contrato se refrescó (§5). T15 está `[x]`; el gate final (`pytest`, lint,
   format, `alembic check` y `./init.sh`) está en verde.
3. No se han hecho commits, pushes ni operaciones de git/gh.

## 9. Corrección de la revisión (2026-12-03)

Atiende el `CHANGES_REQUESTED` de
[`progress/review_bronze_poll_snapshots.md`](review_bronze_poll_snapshots.md)
(R20; R12 quedó cubierto por el test nuevo del `test-generator`, contrato §10).

### Causa raíz (R20)

`ingest_snapshot` llamaba a `_ensure_snapshot` (inserta la fila `registered`)
antes de que `_load_snapshot` aplicara el guard
`revision_id < max(silver.poll.revision_id)` + `--force`. Un fichero local más
antiguo sin `--force` se saltaba en `silver`, pero dejaba una fila
`bronze.poll_snapshot (revision_id, registered)`, contradiciendo R20 y
`docs/ingestor/ingesta.md` («no se inserta ni se modifica bronce»).

### Fix (mínimo, sin abstracciones nuevas)

En `ingestor/src/ingestor/polls/loaders/polls.py`:

- Se extrae `_is_older(session_factory, revision_id, force)`: consulta
  `max(silver.poll.revision_id)`, emite el warning existente y devuelve `True`
  cuando el snapshot debe ignorarse. Con `--force` devuelve `False` sin consultar.
- `ingest_snapshot` ejecuta `_is_older` **antes** de leer el fichero y de
  `_ensure_snapshot`: un fichero local antiguo sin `--force` devuelve
  `PollsOutcome(path, "skipped", revision_id)` con warning, exit 0, silver
  intacto y **ninguna fila de bronce**.
- `_load_snapshot` usa el mismo helper para la vía `--from-bronze` y para el
  `revision_id` efectivo de la reutilización por sha; el resto del flujo
  (`processed`, parseo, plata, `processed`/`failed`) no cambia.
- `_ensure_snapshot` queda intacto: la reutilización por sha y la inmutabilidad
  del contenido/página/sha siguen igual (R9/R16/R17).

Con `--force` el guard no bloquea y el fichero antiguo se procesa como antes.
La vía `--from-bronze` conserva su comportamiento (incluido el test nuevo de
orden ascendente con dos pendientes).

### Evidencia RED y gate

RED del contrato §10 (generador, antes del fix): dirigido `1 failed, 2 passed`;
el fallo era `assert [200, 100] == [200]` en `test_guard_ignores_older_revision`
(la fila 100 sobraba). El reviewer reprodujo el mismo estado
`[(100, registered), (200, processed)]`. Sobre ese RED confirmado se aplicó el
fix de producción; no se ha tocado ningún test.

```sh
cd ingestor
uv run pytest -q \
  tests/test_polls_load.py::test_guard_ignores_older_revision \
  tests/test_polls_load.py::test_from_bronze_processes_pending_in_ascending_order \
  tests/test_polls_load.py::test_guard_ignores_older_bronze_revision
# 3 passed in 0.38s; exit 0

uv run pytest -q
# 334 passed in 34.39s; exit 0; 0 skipped

uv run ruff check .            # All checks passed!
uv run ruff format --check .   # 57 files already formatted
uv run alembic check           # No new upgrade operations detected.
uv run alembic current         # 9620ac451df5 (head)
```

```sh
./init.sh                      # exit 0
# [OK] ruff check · ruff format · pytest · web tests · web lint · alembic check
# [OK] harness ready (18 warning(s), preexistentes)
```

### Tests y estado final

- SHA-256 de `ingestor/tests/test_polls_load.py`:
  `b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b`
  (coincide con el contrato refrescado §3/§10). Todos los demás SHA de §3
  siguen iguales; `conftest.py` y las 11 fixtures no cambian. El implementer no
  editó ningún test.
- La evidencia T15 de §3/§4 sigue vigente: este fix solo altera el orden
  guard/insert de la ruta local y no se ejecutó ninguna recarga ni mutación de la
  base local en esta corrección (`alembic_version = 9620ac451df5`, 1 snapshot
  `processed`, 588 sondeos, JOIN 588, `poll_result` 6285).
- **Estado: GREEN / final.** Sin pendientes. Sin commits, pushes ni operaciones
  de git/gh.
