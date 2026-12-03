# Contrato de tests — `bronze_poll_snapshots` (feature 21)

**THIS IS THE TESTS**

- **Feature**: 21 `bronze_poll_snapshots` (iniciativa `polls-wikipedia`), estado
  `in_progress`, `sdd: true`. Rama `feature/bronze-poll-snapshots`.
- **Spec aprobado**: [`specs/021_bronze_poll_snapshots/requirements.md`](../specs/021_bronze_poll_snapshots/requirements.md),
  [`design.md`](../specs/021_bronze_poll_snapshots/design.md),
  [`tasks.md`](../specs/021_bronze_poll_snapshots/tasks.md) y
  [`tests.md`](../specs/021_bronze_poll_snapshots/tests.md) (creado por el
  `test-generator`; una fila por R1–R28 y T1–T15). La trazabilidad resumida sigue
  también en §5/§6.
- **Alcance de este contrato**: todos los tests, helpers y seeds de test de las
  tareas RED T1, T3, T5, T7, T9, T11 y T13, más las correcciones de la revisión
  (§10). **Ningún** fichero de producción, documentación, ERD, migración,
  `feature_list.json` ni `progress/current.md` ha sido editado por este agente.
- **Fecha**: 2026-12-03. **Working directory de los comandos**: `ingestor/`
  (los tests leen el repo desde `Path(__file__).resolve().parents[2]`).

## 1. Entorno y hermetismo

- Postgres local **disponible**: `docker compose ps` muestra
  `1poller-db-1 ... Up 8 days (healthy)` y `localhost:5434` acepta conexión. Los
  tests de base corren contra los esquemas de test de `conftest.py`
  (`polls_test_bronze`, `polls_test_silver`, `polls_test_gold`); la suite RED no
  tiene ningún `skipped` (0 skips).
- `data/raw/polls/wikipedia-en/2026-general/` contiene los 4 `.wikitext` locales,
  así que el test live de `test_polls_run.py` se ejecuta (no se salta); falla por
  el modelo ausente, no por entorno.
- Ningún test nuevo llama a Wikipedia: el transporte se inyecta con `FakeOpener`
  (`test_polls_fetch.py`, `test_polls_schedule.py`) y
  `test_no_real_urlopen_used` prohíbe el `urlopen` real. Los tests de base no
  tocan los esquemas reales: usan el fixture `db`.
- `ruff check tests/` y `ruff format --check` en verde tras los cambios.

## 2. Inventario de propiedad

### Añadidos

| Fichero | Contenido |
| --- | --- |
| `progress/tests_bronze_poll_snapshots.md` | Este contrato. |
| `specs/021_bronze_poll_snapshots/tests.md` | Trazabilidad requisito/tarea → test (R1–R28, T1–T15). |

No se añaden fixtures ni assets: el wikitexto de prueba ya existe en
`ingestor/tests/fixtures/wikipedia_polls/` y el diseño §«Tests y fixtures» dice
que no cambian.

### Modificados (solo tests)

| Fichero | Cambio |
| --- | --- |
| `ingestor/tests/test_polls_model.py` | `test_poll_snapshot_pk_and_columns` (R1), `test_poll_revision_fk` (R2), `test_migration_creates_poll_snapshot_and_fk` (R3/R26), helpers ERD `_table_container`/`_column_rows`/`_row_values`, y ERD actualizado: `test_bronze_polls_page_shows_snapshot_flow` (R5) y `test_silver_polls_page_dimms_party_and_election` (R6); `test_data_model_v2_describes_polls_tables` (R27). |
| `ingestor/tests/test_polls_fetch.py` | Reescritura del contrato de fichero a bronce: tests nuevos `test_fetch_writes_bronze_snapshot`, `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0`, `test_fetch_identical_content_other_revision_not_duplicated`, `test_fetch_failure_leaves_no_snapshot`, `test_fetch_writes_no_wikitext_file`, `test_page_option_stores_title`, `test_injectable_urllib_transport`; adaptados `test_no_real_urlopen_used` y `test_logs_revision_and_outcome`; retirados los tests de fichero (`snapshot_path`, `snapshot_dir`, escritura atómica, skip por fichero, `--page` a carpeta, descarga a `data/raw/`) y `test_stdlib_only`. Docs: `test_docs_architecture`, `test_docs_ingestor_agents`, `test_docs_ingesta` (R27/R28). |
| `ingestor/tests/test_polls_load.py` | Helpers `_add_snapshot`, `_seed_bronze`, `_ingest_bronze`; seeds de `Poll` con su `PollSnapshot` (`_add_poll`); tests nuevos de bronce (`test_ingest_from_bronze_loads_silver`, `test_from_bronze_processes_pending_in_ascending_order`, `test_ingest_marks_snapshot_processed`, `test_cli_from_bronze_flag`, `test_lineage_join_returns_page_and_wikitext`), de ruta local (`test_ingest_file_path_still_loads`, `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_file_ingest_uses_bronze_content_not_file`, `test_poll_ingest_does_not_touch_bronze_ingestion`), de guard/idempotencia (`test_guard_ignores_older_revision` reforzado con «sin fila de bronce», `test_guard_ignores_older_bronze_revision`, `test_reprocess_same_revision_no_duplicates`), de resolución (`test_from_bronze_without_pending_still_resolves_elections`) y de fallo (`test_ingest_failure_marks_failed_and_keeps_silver`). Assertions existentes pasan de `bronze.ingestion` a `bronze.poll_snapshot` (`test_cli_registers_and_loads`, `test_skip_processed`, `_assert_failed`). Docs R27/R28. |
| `ingestor/tests/test_polls_schedule.py` | `_add_snapshot`/`_state` sobre `PollSnapshot`; `_seed_pending_poll` siembra su snapshot; `test_no_news_fetch_makes_one_api_call` siembra el snapshot en bronce; `test_missing_page_fails_cycle` usa el fixture `db`; `test_docs_environment_schedule` exige `ingest-polls --from-bronze` (R28). |
| `ingestor/tests/test_polls_run.py` | El test live pasa de `bronze.ingestion` a `bronze.poll_snapshot` y comprueba el linaje `poll ↔ poll_snapshot` (R19); `test_docs_data_sources` exige `bronze.poll_snapshot` (R27). |
| `ingestor/tests/test_gold.py` | `_seed_polls` siembra el `PollSnapshot` de cada `Poll` directo (revisiones 10/11/12), como exige la FK; corrección posterior (2026-12-03, §9): `SILVER_TABLES` incluye `bronze.poll_snapshot` con sus cinco columnas. |
| `ingestor/tests/test_party_reload.py` | `test_docs_data_model` exige `bronze.poll_snapshot` (R27). |
| `ingestor/tests/test_close_minor.py` | `test_readme_data` exige `uv run ingestor ingest-polls --from-bronze` y `test_status_document_current` exige `poll_snapshot` (R28). |

### Eliminados

En `test_polls_fetch.py` se retiran los tests que asumían fichero (diseño §9 y
T7): `test_fetch_downloads_fixed_revision`, `test_fetch_creates_missing_directories`,
`test_download_failure_leaves_no_snapshot`, `test_snapshot_write_is_atomic`,
`test_fetch_skips_existing_revision`, `test_page_option_title_and_dir`,
`test_default_dir`, `test_cli_fetch_polls_downloads`,
`test_cli_fetch_polls_no_news` y `test_stdlib_only`. Su cobertura se sustituye
por los tests de bronce indicados arriba.

### Fuera de alcance (no tocado)

El working tree contiene cambios ajenos a este contrato
(`feature_list.json`, `progress/current.md` y `specs/021_bronze_poll_snapshots/`,
del `leader`/`spec-author`). No los ha escrito este agente. No se ha editado
`models.py`, `polls/fetch.py`, `polls/loaders/polls.py`, `commands/polls.py`,
`cli.py`, `alembic/`, `docs/db/schema.drawio`, `.agents/`, `docs/ingestor/`,
`ingestor/AGENTS.md`, `README.md` ni `web/`.

**Declaración de propiedad**: solo el `test-generator` puede editar los ficheros
de test listados y sus fixtures/assets. El `implementer` no debe crear, editar ni
borrar tests, fixtures, snapshots, aserciones o expectativas; si necesita
cobertura nueva o un test corregido, devuelve `tests_requested` al `leader`.

## 3. SHA-256 (bytes finales e inventario completo)

Baseline que el `reviewer`/`implementer` deben comparar (no contra HEAD): estos
son los bytes que produjeron el RED de §4.

| Fichero | SHA-256 final (contrato) | SHA-256 en HEAD `dfb4362` |
| --- | --- | --- |
| `ingestor/tests/test_polls_model.py` | `dceb1c76d7a97c035a78378d4d16bfc0a9e0a9b301257cdca1fe9c12dd4a91ba` | `9c9870968e34baf9d106ad1ba3889b1fef15fdd9a67921c6cc888a045d82682b` |
| `ingestor/tests/test_polls_fetch.py` | `747e8e958ad175a40eb483c399d67a25ca053a3c9a061e4aacd4cd77d0102753` | `66f241b20e80994943640b515cc9bc823f21f5f43b5b36a4724a11dc35eefcb7` |
| `ingestor/tests/test_polls_load.py` | `b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b` | `c379b93d8b7fcbec64ade278fdf595521dfdaa76ef6f688d610c44bdfd7fab82` |
| `ingestor/tests/test_polls_schedule.py` | `a954008976561e6b0f19270368df4489b8671583737650889fb8c1a1784037b7` | `9b2f3f07cc08aa2b90a133aed57f27a7da4c655c6afdd0b4d739dc3f0036b8f1` |
| `ingestor/tests/test_polls_run.py` | `65cdb0d1ca6db38dba05becf08eec03eccdbbcc890dac08a6feec71f053f8d0c` | `215e5acb8eb7ac142b56558413c39a93f1d586fdf0e1796d4e7503e47ef37b64` |
| `ingestor/tests/test_gold.py` | `0c342f8361cf5e2a89ce4f2d1aba47e549763da032b992f04949ecc36ad29d20` | `24c4d2bfdd4b62344499da188b0eafee76aff8c671e0a4fa3bd980b159ef7341` |
| `ingestor/tests/test_party_reload.py` | `c03ec476ce1e383c806ffdbb526b5332ea0fda4d9a5792359b9f1d4601d48b9a` | `46e79d350f4c2ece52b34d18fc8a71f228f036d021953806b0127bb865c98922` |
| `ingestor/tests/test_close_minor.py` | `75287bef3413b913a912426a5196eb39ab43210d79bdc9b5d038757b90e6315f` | `fdcad8f3b448c1aa8fb173ae5a66204de4f589faa3517b1581c2d3cc6d98a70c` |
| `ingestor/tests/conftest.py` (sin cambios) | `b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100` | igual |
| `progress/tests_bronze_poll_snapshots.md` (nuevo) | sin baseline previo | — |

### Fixtures de `ingestor/tests/fixtures/wikipedia_polls/` (inventario completo, sin cambios)

| Fichero | SHA-256 |
| --- | --- |
| `api_missing.json` | `40ffa5091701e87be2d9276978f26ea8c67ee9ff55cf4574855a9890355946d3` |
| `api_revision.json` | `423e50159c560226b6dd20fe6c8b63762173ff78ed17ddc70ff5521071a0d5c3` |
| `load_other.wikitext` | `c9bbdfef8c07ea0b916ce7a1a0eb87fedc95654bbfd87ed491c6de5ded247ae4` |
| `load_small.wikitext` | `9266d4b2c6c7e5abfede035039ee08c4b2cc4fb254b61ca57910493994093f32` |
| `real_2023_tail.wikitext` | `2111316aa9f0278f25c9a7481040afe0fa0a1240e4bef6e244222587ae304373` |
| `real_2026_head.wikitext` | `0fd0c08bfec9aa38f7d3b73888b49a30015c6e58c37a22b17a4d178f9380b90b` |
| `synthetic_cells.wikitext` | `83187f0812fda7fb07a25c0884d8289f076538348a2dc657ea41f32c49530877` |
| `synthetic_colspan.wikitext` | `a6815c7952a4e0c090c5ba4f7546fe8a9c33273ee0f4b51d3c77e03ffbaaee5c` |
| `synthetic_columns.wikitext` | `adb91b21eeb509d12dd956532d8498903667763c965686e02237da88f2d09ab1` |
| `synthetic_dates.wikitext` | `7e29ecd8b9296a35172220c82a39445e08f39de5c8f95fc8836a29b84bb4d443` |
| `synthetic_out_of_scope.wikitext` | `4fe8d688fb46923c48f19c3e064441869c9381282d889fdc7f8a74182764b3e6` |

## 4. Comandos y RED real (histórico, antes de la implementación)

Estos resultados son el RED que el `implementer` reprodujo antes de tocar
producción. El estado **actual** del working tree es GREEN: ver §9.

### Canónico

```sh
cd ingestor
uv run pytest -q
```

Resultado real en la fase RED (bytes del contrato original): **exit 1**,
`52 failed, 281 passed in 33.13s`, **0 skipped** (333 tests). Colección
correcta: `333 tests collected`.

### Dirigido (solo áreas de esta feature)

```sh
cd ingestor
uv run pytest -q --tb=no tests/test_polls_model.py tests/test_polls_fetch.py \
  tests/test_polls_load.py tests/test_polls_schedule.py tests/test_polls_run.py
```

Resultado real en la fase RED: **exit 1**, `47 failed, 50 passed in 1.30s`.

### Fallos reales y causa (todos, comportamiento faltante)

Agrupados por causa; cada uno es la ausencia de una pieza que T2/T4/T6/T8/T10/
T14 debe aportar, no un fallo de sintaxis, colección ni entorno.

| Causa | Tests |
| --- | --- |
| `ImportError: cannot import name 'PollSnapshot'` (modelo ausente, T2) | `test_polls_load.py`: `test_cli_registers_and_loads`, `test_ingest_from_bronze_loads_silver`, `test_ingest_marks_snapshot_processed`, `test_cli_from_bronze_flag`, `test_lineage_join_returns_page_and_wikitext`, `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_file_ingest_uses_bronze_content_not_file`, `test_poll_ingest_does_not_touch_bronze_ingestion`, `test_skip_processed`, `test_guard_ignores_older_bronze_revision`, `test_reprocess_same_revision_no_duplicates`, `test_resolution_links_after_fieldwork`, `test_resolution_leaves_unmatched_and_null_fieldwork`, `test_resolution_runs_without_pending_snapshots`, `test_from_bronze_without_pending_still_resolves_elections`, `test_resolution_is_idempotent`, `test_missing_signature_fails`, `test_fewer_than_two_parties_fails`, `test_pct_turnout_and_seats_out_of_range_fail`, `test_empty_snapshot_fails_and_keeps_silver`, `test_ingest_failure_marks_failed_and_keeps_silver`; `test_polls_fetch.py`: `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0`, `test_fetch_identical_content_other_revision_not_duplicated`; `test_polls_schedule.py`: `test_no_news_fetch_makes_one_api_call`, `test_no_news_cycle_writes_nothing`; `test_polls_run.py`: `test_snapshot_present_and_registered_processed`; `test_gold.py`: `test_poll_flat_shape_and_nulls`, `test_poll_trend_ordered_by_fieldwork`. |
| `KeyError: 'bronze.poll_snapshot'` / FK vacía (modelo, T2) | `test_polls_model.py::test_poll_snapshot_pk_and_columns`, `test_poll_revision_fk` (`assert set() == {'bronze.poll_snapshot.revision_id'}`). |
| `TypeError: fetch_snapshot() got an unexpected keyword argument 'session_factory'` (contrato de fetch, T2/T8) | `test_polls_fetch.py`: `test_fetch_writes_bronze_snapshot`, `test_fetch_failure_leaves_no_snapshot`, `test_page_option_stores_title`, `test_no_real_urlopen_used`, `test_logs_revision_and_outcome`. |
| El fetch antiguo aún escribe fichero (T8/R11) | `test_polls_fetch.py::test_fetch_writes_no_wikitext_file` (`assert not [.../1380713440.wikitext]`). |
| Migración nueva ausente (T4/R3) | `test_polls_model.py::test_migration_creates_poll_snapshot_and_fk` (`expected one <rev>_bronze_poll_snapshots.py migration`). |
| ERD sin la tabla/caja (T6/R5/R6) | `test_polls_model.py::test_bronze_polls_page_shows_snapshot_flow` (`missing table poll_snapshot`), `test_silver_polls_page_dimms_party_and_election` (`missing poll_snapshot reference box`). |
| Docs sin las subcadenas nuevas (T14/R27/R28) | `test_polls_fetch.py::test_docs_architecture` (`bronze.poll_snapshot`), `test_docs_ingestor_agents` (`poll_snapshot`), `test_docs_ingesta` (`poll_snapshot`); `test_polls_load.py::test_docs_ingesta`, `test_docs_ingestor_agents`; `test_polls_run.py::test_docs_data_sources` (`bronze.poll_snapshot`); `test_polls_schedule.py::test_docs_environment_schedule` (`ingest-polls --from-bronze`); `test_party_reload.py::test_docs_data_model`; `test_close_minor.py::test_readme_data` (`uv run ingestor ingest-polls --from-bronze`), `test_status_document_current` (`poll_snapshot`); `test_polls_model.py::test_data_model_v2_describes_polls_tables` (`` `bronze.poll_snapshot` ``). |

### Tests que ya pasan y por qué (invariantes conservados)

- `test_polls_load.py::test_ingest_file_path_still_loads` (R15): la ruta local
  ya carga hoy; la feature debe conservarla.
- `test_polls_load.py::test_guard_ignores_older_revision` (R20, variante
  fichero): el guard por `max(poll.revision_id)` ya existe.
- `test_polls_fetch.py::test_cli_failure_exit_1` (R10, exit 1): el fallo de red
  ya sale con 1.
- `test_gold.py::test_alembic_check_has_no_drift` (R4): pasa en este punto
  porque todavía no hay cambio de modelo/migración. **Tras T2 (modelo) fallará
  hasta que T4 aplique la migración**; es la garantía live de R4 y se salta sin
  Postgres.
- Los tests de resolución que no siembran `Poll` y los de parsers siguen verdes.

## 5. Trazabilidad `R<n>` → tests

| Requisito | Test(s) |
| --- | --- |
| R1 modelo `bronze.poll_snapshot` (columnas, PK, sha único, estado por defecto) | `test_poll_snapshot_pk_and_columns` (`ingestor/tests/test_polls_model.py`) |
| R2 FK `silver.poll.revision_id` → bronce | `test_poll_revision_fk` |
| R3 migración Alembic con tabla y FK | `test_migration_creates_poll_snapshot_and_fk` (localiza `<rev>_bronze_poll_snapshots.py`, `down_revision = "bd22327c1d90"`, `poll_snapshot`, FK `silver.poll.revision_id` → `bronze.poll_snapshot.revision_id`, `postgresql_not_valid=True`, `downgrade`) |
| R4 `alembic check` sin drift | `test_alembic_check_has_no_drift` (`ingestor/tests/test_gold.py`, live; se salta sin base). Guarda de fuente: el test de migración de R3. |
| R5 página «Bronze polls» con `poll_snapshot` y columnas | `test_bronze_polls_page_shows_snapshot_flow` |
| R6 «Silver polls» con FK y caja atenuada | `test_silver_polls_page_dimms_party_and_election` |
| R7 fetch inserta revisión nueva en bronce | `test_fetch_writes_bronze_snapshot`, `test_page_option_stores_title`, `test_injectable_urllib_transport` |
| R8 sin novedades: una llamada API, exit 0 | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0` |
| R9 sha idéntico bajo otra revisión no duplica | `test_fetch_identical_content_other_revision_not_duplicated` |
| R10 fallo de descarga: exit 1 sin fila | `test_fetch_failure_leaves_no_snapshot`, `test_cli_failure_exit_1` |
| R11 fetch no escribe `.wikitext` | `test_fetch_writes_no_wikitext_file` |
| R12 `--from-bronze` carga pendientes en orden ascendente, sin ficheros | `test_from_bronze_processes_pending_in_ascending_order` (dos pendientes, inserción 300→200), `test_ingest_from_bronze_loads_silver`, `test_cli_from_bronze_flag` |
| R13 marca `processed` | `test_ingest_marks_snapshot_processed`, `test_ingest_from_bronze_loads_silver` |
| R14 fallo: rollback de silver, `failed`, exit 1 | `test_ingest_failure_marks_failed_and_keeps_silver` |
| R15 la ruta local sigue cargando | `test_ingest_file_path_still_loads`, `test_cli_registers_and_loads` |
| R16 fila nueva desde fichero: `page` nulo, sha, `registered`; reutiliza por sha | `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_cli_registers_and_loads` |
| R17 revisión existente: carga wikitexto de bronce, no modifica la fila | `test_file_ingest_uses_bronze_content_not_file` |
| R18 `silver.poll.revision_id` escribe el id del snapshot | `test_ingest_from_bronze_loads_silver`, `test_ingest_file_path_still_loads` |
| R19 JOIN de linaje devuelve page/wikitext/sha256 | `test_lineage_join_returns_page_and_wikitext`, live `test_snapshot_present_and_registered_processed` |
| R20 revisión anterior sin `--force`: warning, exit 0, silver intacto y **sin fila de bronce** | `test_guard_ignores_older_revision` (fichero local; GREEN tras el fix guard-before-insert, §10), `test_guard_ignores_older_bronze_revision` (bronce) |
| R21 reproceso con `--force` no duplica | `test_reprocess_same_revision_no_duplicates` |
| R22 `--from-bronze` sin pendientes resuelve elección | `test_from_bronze_without_pending_still_resolves_elections` |
| R23 CLI acepta `--from-bronze` | `test_cli_from_bronze_flag` |
| R24 no toca `bronze.ingestion` | `test_poll_ingest_does_not_touch_bronze_ingestion`, `test_cli_registers_and_loads` |
| R25 tests herméticos (esquemas de test, red inyectada) | Evidencia de suite: `conftest.py` (sin cambios) crea los esquemas de test desde `models.py`; `_use_cli`/`db`; `FakeOpener`, `test_no_real_urlopen_used`, `test_injectable_urllib_transport`; 0 llamadas de red y 0 skips de base. |
| R26 migración sobre filas de `silver.poll` sin bronce | `test_migration_creates_poll_snapshot_and_fk` (exige `postgresql_not_valid=True`) + **verificación aprobada**: aplicación real de T4/T15 sobre la base local con 588 sondeos (evidencia en `progress/impl_bronze_poll_snapshots.md`). No se inventa un test que manipule la base real. |
| R27 docs architecture/data-model/data-sources/ingesta | `test_docs_architecture` (`test_polls_fetch.py`), `test_data_model_v2_describes_polls_tables` (`test_polls_model.py`) y `test_docs_data_model` (`test_party_reload.py`), `test_docs_data_sources` (`test_polls_run.py`), `test_docs_ingesta` (`test_polls_fetch.py` y `test_polls_load.py`) |
| R28 docs AGENTS/status/environment/README | `test_docs_ingestor_agents` (`test_polls_fetch.py`, `test_polls_load.py`), `test_status_document_current` (`test_close_minor.py`), `test_docs_environment_schedule` (`test_polls_schedule.py`), `test_readme_data` (`test_close_minor.py`) |

## 6. Tareas RED → tests escritos; estado de implementación

| Tarea RED | Tests escritos |
| --- | --- |
| T1 (R1, R2, R7, R12, R13, R18, R19, R23, R25) | `test_poll_snapshot_pk_and_columns`, `test_poll_revision_fk`; `test_fetch_writes_bronze_snapshot`; `test_ingest_from_bronze_loads_silver`, `test_from_bronze_processes_pending_in_ascending_order`, `test_ingest_marks_snapshot_processed`, `test_cli_from_bronze_flag`, `test_lineage_join_returns_page_and_wikitext`; seeds con `PollSnapshot` en `_add_poll`/`_seed_pending_poll`/`_seed_polls`. |
| T3 (R3, R4, R26) | `test_migration_creates_poll_snapshot_and_fk`; `test_alembic_check_has_no_drift` conservado (live). |
| T5 (R5, R6) | `test_bronze_polls_page_shows_snapshot_flow`, `test_silver_polls_page_dimms_party_and_election` (actualizados; helpers `_table_container`, `_column_rows`, `_row_values`). |
| T7 (R8, R9, R10, R11) | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0`, `test_fetch_identical_content_other_revision_not_duplicated`, `test_fetch_failure_leaves_no_snapshot`, `test_fetch_writes_no_wikitext_file`; retirados los tests de fichero; `test_injectable_urllib_transport` sustituye `test_stdlib_only`; `test_no_news_fetch_makes_one_api_call` siembra bronce. |
| T9 (R15, R16, R17, R24) | `test_ingest_file_path_still_loads`, `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_file_ingest_uses_bronze_content_not_file`, `test_poll_ingest_does_not_touch_bronze_ingestion`; `_assert_failed`/`test_cli_registers_and_loads`/`test_skip_processed` pasan de `Ingestion` a `PollSnapshot`. |
| T11 (R14, R20, R21, R22) | `test_guard_ignores_older_revision` (reforzado: sin fila de bronce), `test_guard_ignores_older_bronze_revision`, `test_reprocess_same_revision_no_duplicates`, `test_from_bronze_without_pending_still_resolves_elections`, `test_ingest_failure_marks_failed_and_keeps_silver`; seeds de `test_polls_schedule.py` y `test_gold.py`; `_state` cuenta `PollSnapshot`. |
| T12 (R14, R20, R21, R22) | Los mismos tests de T11, más `test_from_bronze_processes_pending_in_ascending_order` (R12). |
| T13 (R27, R28) | Docs tests de §5: `test_docs_architecture`, `test_docs_data_model`, `test_docs_data_sources`, `test_docs_ingesta` (x2), `test_docs_ingestor_agents` (x2), `test_docs_environment_schedule`, `test_readme_data`, `test_status_document_current`, `test_data_model_v2_describes_polls_tables`. |

Estado tras la revisión: T2, T4, T6, T8, T10, T12, T14 y T15 están implementadas y
verdes en `progress/impl_bronze_poll_snapshots.md`, salvo el defecto de orden del
guard (T12/R20) que el `implementer` debe corregir. El `leader` refleja las
tareas T1/T3/T5/T7/T9/T11/T13 desde este contrato; `tasks.md` no se modifica.

## 7. Criterios de GREEN (para el `implementer`)

1. Reproducir este RED antes de tocar producción (los 52 fallos son de
   comportamiento faltante; el baseline previo del `leader` era verde).
2. Implementar el mínimo de T2/T4/T6/T8/T10/T12/T14 sin editar tests. En
   particular, el orden T2 → T4 importa para `test_alembic_check_has_no_drift`:
   tras añadir `PollSnapshot`/FK el check live falla hasta aplicar la migración.
3. `uv run alembic upgrade head` sobre la base local (588 sondeos) debe aplicar
   la FK `NOT VALID` sin fallar (R26) y `uv run alembic check` quedar sin drift
   (R4).
4. La recarga de T15 (`ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext --force`)
   debe dejar los 588 sondeos enlazados con `bronze.poll_snapshot`; el test live
   de `test_polls_run.py` comprueba el JOIN y el sha.
5. Suite completa en verde (`uv run pytest -q`) y sin skips inesperados; los
   ficheros de test deben conservar los SHA de §3 (el `reviewer` compara contra
   este contrato, no contra HEAD).

## 8. Huecos de alcance

Ninguno. No se ha necesitado `REQUIREMENTS_MISSING` ni `GATE_OPEN`: el spec
aprobado cubre R1–R28 y T1–T15, y cada requisito tiene test o verificación
aprobada (R26 por aplicación real, según requirements «Notas de verificación»).
`specs/021_bronze_poll_snapshots/tests.md` existe (lo crea el `test-generator`,
como exige `.agents/specs.md`); §5/§6 de este contrato son su resumen y la
corrección de la revisión está en §10.

## 9. Corrección del contrato (2026-12-03)

### Defecto: invariante de metadatos desactualizado

El `implementer` llegó a GREEN con un único fallo:
`ingestor/tests/test_gold.py::test_silver_metadata_has_no_new_aggregates`
(evidencia bloqueante en
[`progress/impl_bronze_poll_snapshots.md`](../progress/impl_bronze_poll_snapshots.md)
§5). El test compara el mapa **exacto** de todas las tablas de
`Base.metadata.tables` que no son `gold.*` contra el diccionario
`SILVER_TABLES`; la feature 21 añade la tabla exigida por R1
`bronze.poll_snapshot` (`revision_id`, `page`, `wikitext`, `sha256`, `status`),
que no estaba en ese diccionario. Era una omisión del contrato: §2 solo asignaba
a `test_gold.py` el cambio de `_seed_polls`, no la actualización de
`SILVER_TABLES`.

### Corrección exacta (solo test)

En `ingestor/tests/test_gold.py`, dentro de `SILVER_TABLES`, se añade la entrada
junto a `bronze.ingestion`:

```python
    "bronze.poll_snapshot": [
        "revision_id",
        "page",
        "wikitext",
        "sha256",
        "status",
    ],
```

No se ha añadido ningún filtro ni exclusión amplia: `actual == SILVER_TABLES`
sigue siendo un invariante exacto y cualquier tabla futura no inventariada
seguirá rompiéndolo. No se ha modificado ningún otro test, fixture ni asset.

### Comandos y resultado real (GREEN)

```sh
cd ingestor
uv run pytest -q tests/test_gold.py
# 47 passed in 31.20s; exit 0

uv run pytest -q
# 333 passed in 33.32s; exit 0; 0 skipped

uv run ruff check tests/
# All checks passed!

uv run ruff format --check tests/
# 16 files already formatted
```

### SHA-256 final de `ingestor/tests/test_gold.py`

| Fichero | SHA-256 final (este contrato) | SHA-256 en HEAD `dfb4362` |
| --- | --- | --- |
| `ingestor/tests/test_gold.py` | `0c342f8361cf5e2a89ce4f2d1aba47e549763da032b992f04949ecc36ad29d20` | `24c4d2bfdd4b62344499da188b0eafee76aff8c671e0a4fa3bd980b159ef7341` |

El baseline de §3 ya refleja este SHA; los demás SHA de §3 no cambian. La
trazabilidad `R<n>` → test de §5 no cambia: `test_silver_metadata_has_no_new_aggregates`
es el invariante de la feature 15 (R12) que protege
`bronze`/`silver` de agregados nuevos, ahora con la tabla de bronce de la
feature 21 inventariada.

**Alcance**: en esta corrección el `test-generator` solo ha editado
`ingestor/tests/test_gold.py` y este contrato. No ha editado código de
producción, documentación, ERD, migraciones, `feature_list.json` ni
`progress/current.md`; el working tree contiene además los cambios de producción
y documentación del `implementer`, ajenos a este agente. No se ha ejecutado
`./init.sh`, ni commit, push o operación de git/gh.

## 10. Corrección de la revisión (2026-12-03)

Atiende las «Required changes» de
[`progress/review_bronze_poll_snapshots.md`](../progress/review_bronze_poll_snapshots.md):
R20 (el guard local inserta en bronce antes de evaluarse), R12 (sin test de orden
ascendente con dos pendientes) y el `tests.md` ausente.

### Cambios exactos (solo tests/spec de tests)

1. **R20 — `test_guard_ignores_older_revision` reforzado**
   (`ingestor/tests/test_polls_load.py`): tras cargar la revisión 200 y procesar
   sin `--force` el fichero local 100, además de `exit 0`, warning `older than`,
   `skipped` implícito y silver intacto en 200, exige que
   `bronze.poll_snapshot` contenga **solo** la revisión 200 (ninguna fila 100).
   La implementación actual deja `[(100, registered), (200, processed)]`, así que
   el test queda **RED** como regresión del defecto confirmado por el reviewer.
2. **R12 — nuevo `test_from_bronze_processes_pending_in_ascending_order`**
   (`ingestor/tests/test_polls_load.py`): siembra los snapshots pendientes 300 y
   después 200 (orden de inserción inverso al de revisión) y ejecuta
   `ingest_polls_bronze`. Exige outcomes `[(200, processed), (300, processed)]`,
   ambos estados `processed` y silver final en la revisión 300. Una
   implementación descendente procesaría 300 y luego saltaría 200 por el guard,
   dejándolo `registered`; el test lo detecta. **Hoy pasa**: es una guarda de
   regresión real, no un RED fabricado.
3. **`specs/021_bronze_poll_snapshots/tests.md` creado**: tablas con una fila por
   R1–R28 y T1–T15 y los tests que los prueban (incluidos R20 con el test
   reforzado y R12 con el test de orden). Sustituye la afirmación de §8 sobre una
   exención de `tests.md`; el fichero existe.

No se ha retirado ni debilitado ningún test existente. Los únicos ficheros de
test tocados en esta revisión son `ingestor/tests/test_polls_load.py` y el nuevo
`specs/021_bronze_poll_snapshots/tests.md`.

### Comandos y salida real

Dirigido a los tests nuevos/reforzados:

```sh
cd ingestor
uv run pytest -q --tb=short \
  tests/test_polls_load.py::test_guard_ignores_older_revision \
  tests/test_polls_load.py::test_from_bronze_processes_pending_in_ascending_order \
  tests/test_polls_load.py::test_guard_ignores_older_bronze_revision
# exit 1: 1 failed, 2 passed in 0.42s
```

Fallo real de R20:

```text
tests/test_polls_load.py:611: in test_guard_ignores_older_revision
    assert [
E   assert [200, 100] == [200]
E     Left contains one more item: 100
WARNING ingestor.polls.loaders.polls:polls.py:168 snapshot revision 100 is older
than the loaded revision 200; ignored (use --force)
```

El comportamiento esperado por R20 y por `docs/ingestor/ingesta.md` es que el
guard se evalúe **antes** de insertar: un fichero local más antiguo sin
`--force` no debe crear fila de bronce. La causa en producción es
`ingest_snapshot` (`polls/loaders/polls.py:108`) llamando a `_ensure_snapshot`
antes de que `_load_snapshot` aplique el guard (`:167-174`). Era un fallo de
comportamiento de producción, no del test; el `implementer` debía corregirlo
(resuelto después; ver «Resolución»).

Suite completa (con el R20 aún en rojo, antes del fix de producción):

```sh
uv run pytest -q
# exit 1: 1 failed, 333 passed in 33.22s; 0 skipped
```

Los 333 tests restantes están en verde, incluido el nuevo test de orden R12.
Lint/format:

```sh
uv run ruff check tests/          # All checks passed!
uv run ruff format --check tests/ # 16 files already formatted
```

### Resolución (re-review APPROVED)

El `implementer` corrigió el defecto moviendo el guard **antes** de la inserción
en bronce: un fichero local más antiguo sin `--force` avisa, sale con 0, deja
`silver` intacto y no crea fila en `bronze.poll_snapshot`.
`test_guard_ignores_older_revision` pasó a verde sin cambios posteriores en los
tests. La re-review verificó el fix y aprobó la feature 21; el suite final queda
en **334 passed, 0 skipped**. La evidencia RED anterior (§10) se conserva como
histórico del defecto y de la corrección del contrato.

### SHA-256 final de los ficheros cambiados

| Fichero | SHA-256 final (este contrato) | SHA-256 en HEAD `dfb4362` |
| --- | --- | --- |
| `ingestor/tests/test_polls_load.py` | `b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b` | `c379b93d8b7fcbec64ade278fdf595521dfdaa76ef6f688d610c44bdfd7fab82` |
| `specs/021_bronze_poll_snapshots/tests.md` (nuevo) | sin baseline previo | — |

§3 ya refleja el SHA nuevo de `test_polls_load.py`; los demás SHA no cambian.

**Alcance**: esta revisión solo ha editado `ingestor/tests/test_polls_load.py`,
`specs/021_bronze_poll_snapshots/tests.md` y este contrato. No ha editado código
de producción, documentación, ERD, migraciones, `feature_list.json` ni
`progress/current.md`; los cambios de producción/documentación del working tree
son del `implementer`. No se ha ejecutado `./init.sh`, ni commit, push o
operación de git/gh.
