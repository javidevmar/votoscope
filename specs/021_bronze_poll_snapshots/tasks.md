# Tareas — `bronze_poll_snapshots`

Checklist de la feature 21. Orden TDD: cada tramo de comportamiento tiene primero
su test en rojo (`test-generator`), después el handoff al `leader` y la
implementación mínima (`implementer`). El `implementer` nunca edita tests,
fixtures ni el contrato persistente; el `leader` valida el handoff y refleja las
tareas de test. La trazabilidad final va en
`progress/impl_bronze_poll_snapshots.md`.

- [x] T1 — **Walking skeleton (RED)**: `test-generator` escribe en
      `ingestor/tests/test_polls_model.py`
      `test_poll_snapshot_pk_and_columns` (tabla `bronze.poll_snapshot`, PK
      `revision_id`, `page` nullable, `wikitext` no nulo, `sha256` único,
      `status`) y `test_poll_revision_fk` (FK a
      `bronze.poll_snapshot.revision_id`). En `ingestor/tests/test_polls_fetch.py`
      añade `test_fetch_writes_bronze_snapshot` con `FakeOpener` y el fixture
      `db`: una revisión nueva inserta la fila con `page`, wikitexto, sha256 y
      estado `registered`. En `ingestor/tests/test_polls_load.py` añade
      `test_ingest_from_bronze_loads_silver` (siembra un `PollSnapshot` y
      ejecuta el loader/CLI `--from-bronze`), `test_ingest_marks_snapshot_processed`,
      `test_cli_from_bronze_flag` y `test_lineage_join_returns_page_and_wikitext`
      (JOIN por `revision_id`); los seeds directos de `Poll` llevan su snapshot.
      Escribe el contrato persistente `progress/tests_bronze_poll_snapshots.md`
      y hace handoff al `leader`. Cubre: R1, R2, R7, R12, R13, R18, R19, R23,
      R25.

- [x] T2 — **Walking skeleton (GREEN)**: `implementer` añade `PollSnapshot` en
      `models.py` y la FK de `Poll.revision_id`; en `polls/fetch.py` escribe la
      fila en bronce; en `polls/loaders/polls.py` añade
      `ingest_polls_bronze`/`_load_snapshot`/`_ensure_snapshot` y el
      `PollsOutcome` con `file: Path | None`; en `commands/polls.py` y `cli.py`
      añade `--from-bronze` e inyecta `SessionLocal` en `fetch-polls`. Mínimo
      para poner verde T1; no edita tests. Cubre: R1, R2, R7, R12, R13, R18,
      R19, R23, R25.

- [x] T3 — **Migración y `alembic check` (RED)**: `test-generator` añade el test
      que localiza la migración nueva (`<rev>_bronze_poll_snapshots.py`,
      `down_revision = "bd22327c1d90"`) y comprueba que crea
      `bronze.poll_snapshot`, la clave ajena de `silver.poll.revision_id` y
      `postgresql_not_valid=True`; mantiene/actualiza
      `test_alembic_check_has_no_drift` (live, se salta sin base). Actualiza el
      contrato persistente y hace handoff al `leader`. Cubre: R3, R4, R26.

- [x] T4 — **Migración y `alembic check` (GREEN)**: `implementer` ejecuta
      `uv run alembic revision --autogenerate -m "bronze poll snapshots"`,
      revisa, añade `postgresql_not_valid=True` a la clave ajena, aplica
      `uv run alembic upgrade head` sobre la base local (588 sondeos) y comprueba
      `uv run alembic check` sin drift. Cubre: R3, R4, R26.

- [x] T5 — **ERD (RED)**: `test-generator` amplía `test_polls_model.py` para
      comprobar la página «Bronze polls» (`poll_snapshot` con `revision_id`,
      `page`, `wikitext`, `sha256`, `status`) y la página «Silver polls»
      (`poll.revision_id` como FK y caja atenuada `poll_snapshot`, como `party`
      y `election`); actualiza `test_bronze_polls_page_shows_snapshot_flow` y
      `test_silver_polls_page_dimms_party_and_election`. Actualiza el contrato
      persistente y hace handoff al `leader`. Cubre: R5, R6.

- [x] T6 — **ERD (GREEN)**: `implementer` actualiza `docs/db/schema.drawio`
      siguiendo el estilo nativo y el skill `database-erd-drawio`: tabla
      `poll_snapshot` en «Bronze polls», flujo `fetch-polls` → tabla, nota de
      `data/raw/polls/` como entrada local opcional, y en «Silver polls» la FK
      de `poll.revision_id` con la caja atenuada y la arista. Cubre: R5, R6.

- [x] T7 — **Bordes de `fetch-polls` (RED)**: `test-generator` añade en
      `test_polls_fetch.py` `test_fetch_no_news_single_api_call` (revisión ya en
      bronce: una llamada a la API, sin descarga ni fila nueva, exit 0),
      `test_fetch_identical_content_other_revision_not_duplicated` (mismo
      sha256 bajo otra revisión), `test_fetch_failure_leaves_no_snapshot`
      (fallo de red: exit 1 y ninguna fila) y `test_fetch_writes_no_wikitext_file`
      (ningún `.wikitext` bajo un `RAW_DIR` temporal). Retira los tests de
      escritura de fichero y sustituye `test_stdlib_only` por la comprobación
      del transporte `urllib` inyectable; en `test_polls_schedule.py` actualiza
      `test_no_news_fetch_makes_one_api_call` para sembrar el `PollSnapshot` en
      bronce. Actualiza el contrato persistente y hace handoff al `leader`.
      Cubre: R8, R9, R10, R11.

- [x] T8 — **Bordes de `fetch-polls` (GREEN)**: `implementer` completa en
      `polls/fetch.py` la comprobación por `revision_id`, la deduplicación por
      `sha256` y el flujo de error sin escritura; elimina la escritura de
      ficheros y los helpers `snapshot_path`/`snapshot_dir`/`_write_snapshot`.
      Cubre: R8, R9, R10, R11.

- [x] T9 — **Ruta local y registro (RED)**: `test-generator` añade en
      `test_polls_load.py` `test_ingest_file_path_still_loads`,
      `test_file_ingest_creates_bronze_snapshot_page_null`,
      `test_file_ingest_uses_bronze_content_not_file` (se modifica el fichero y
      la recarga con `--force` sigue parseando el wikitexto de bronce) y
      `test_poll_ingest_does_not_touch_bronze_ingestion`; actualiza los tests
      existentes que asertaban filas de `Ingestion`. Actualiza el contrato
      persistente y hace handoff al `leader`. Cubre:
      R15, R16, R17, R24.

- [x] T10 — **Ruta local y registro (GREEN)**: `implementer` conecta
      `ingest_snapshot` con `_ensure_snapshot` (`page=None`, sha256 del fichero,
      `registered`), hace que `_load_snapshot` lea siempre el wikitexto de
      bronce y retira el uso de `bronze.ingestion` en el loader de sondeos.
      Cubre: R15, R16, R17, R24.

- [x] T11 — **Guard, idempotencia, resolución y fallo (RED)**:
      `test-generator` añade `test_guard_ignores_older_bronze_revision`
      (warning y exit 0), `test_reprocess_same_revision_no_duplicates` (conteos
      de bronce y `poll` estables con `--force`),
      `test_from_bronze_without_pending_still_resolves_elections` y
      `test_ingest_failure_marks_failed_and_keeps_silver` (rollback, estado
      `failed`, exit 1). Actualiza los seeds de `test_polls_schedule.py` y
      `test_gold.py` para sembrar el `PollSnapshot` de cada `Poll` directo y
      cambia los conteos de `Ingestion` a `PollSnapshot`. Actualiza el contrato
      persistente y hace handoff al `leader`. Cubre: R14, R20, R21, R22.

- [x] T12 — **Guard, idempotencia, resolución y fallo (GREEN)**: `implementer`
      completa en el loader el estado `processed`/`failed`, el guard por
      `max(poll.revision_id)`, la selección ascendente desde bronce y el pase de
      resolución también sin snapshots pendientes. Cubre: R14, R20, R21, R22.

- [x] T13 — **Documentación (RED)**: `test-generator` actualiza los tests de
      documentación (`test_docs_architecture`, `test_docs_data_model`,
      `test_docs_data_sources`, `test_docs_ingesta`,
      `test_docs_ingestor_agents`, `test_docs_environment_schedule` y
      `test_readme_data`) con las subcadenas nuevas: `poll_snapshot`,
      `--from-bronze`, el bronce en Postgres, `data/raw` como entrada local
      opcional y el linaje de `poll.revision_id`. Actualiza el contrato
      persistente y hace handoff al `leader`. Cubre:
      R27, R28.

- [x] T14 — **Documentación (GREEN)**: `implementer` actualiza
      `.agents/architecture.md`, `.agents/data-model.md`,
      `.agents/data-sources.md`, `docs/ingestor/ingesta.md`,
      `ingestor/AGENTS.md`, `.agents/status.md`, `.agents/environment.md`
      (comando del cron a `ingest-polls --from-bronze`, sin cambiar la
      topología) y `README.md`. Cubre: R27, R28.

- [x] T15 — **Verde final y linaje local**: `implementer` ejecuta
      `uv run alembic upgrade head`, `uv run alembic check`, `uv run pytest` y
      `./init.sh` en verde; recarga el snapshot local `1383194971` con
      `ingest-polls ../data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext --force`
      (sin ejecutar `fetch-polls`, para no dejar `silver` en una revisión que no
      está en `data/raw/`, que es la que leen los tests live) y comprueba que los
      588 sondeos enlazan con `bronze.poll_snapshot`, que una segunda carga con
      `--force` no duplica y que los conteos se mantienen; anota comandos,
      conteos y la trazabilidad `R<n>` → test en
      `progress/impl_bronze_poll_snapshots.md`. El `leader` valida. Cubre: R3,
      R4, R18, R19, R21, R27, R28.
