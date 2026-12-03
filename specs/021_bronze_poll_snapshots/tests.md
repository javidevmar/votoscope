# Tests — `bronze_poll_snapshots` (feature 21)

Trazabilidad requisito/tarea → test. Escrita por el `test-generator`; el
`implementer` no edita este fichero ni los tests. Contrato detallado y evidencia
RED/GREEN: [`progress/tests_bronze_poll_snapshots.md`](../../progress/tests_bronze_poll_snapshots.md).

Los tests viven en `ingestor/tests/`. Los de base usan el fixture `db`
(esquemas `polls_test_bronze`/`polls_test_silver`/`polls_test_gold`); los de
`fetch` inyectan `FakeOpener` y no llaman a la red.

## Requisitos

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R1 | T1 | `test_poll_snapshot_pk_and_columns` (`ingestor/tests/test_polls_model.py`) |
| R2 | T1 | `test_poll_revision_fk` (`ingestor/tests/test_polls_model.py`) |
| R3 | T3, T4 | `test_migration_creates_poll_snapshot_and_fk` (`ingestor/tests/test_polls_model.py`) |
| R4 | T3, T4, T15 | `test_alembic_check_has_no_drift` (`ingestor/tests/test_gold.py`, live; se salta sin Postgres) + `uv run alembic check` documentado en `progress/impl_bronze_poll_snapshots.md` |
| R5 | T5, T6 | `test_bronze_polls_page_shows_snapshot_flow` (`ingestor/tests/test_polls_model.py`) |
| R6 | T5, T6 | `test_silver_polls_page_dimms_party_and_election` (`ingestor/tests/test_polls_model.py`) |
| R7 | T1, T2 | `test_fetch_writes_bronze_snapshot`, `test_page_option_stores_title`, `test_injectable_urllib_transport` (`ingestor/tests/test_polls_fetch.py`) |
| R8 | T7, T8 | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0` (`ingestor/tests/test_polls_fetch.py`) |
| R9 | T7, T8 | `test_fetch_identical_content_other_revision_not_duplicated` (`ingestor/tests/test_polls_fetch.py`) |
| R10 | T7, T8 | `test_fetch_failure_leaves_no_snapshot`, `test_cli_failure_exit_1` (`ingestor/tests/test_polls_fetch.py`) |
| R11 | T7, T8 | `test_fetch_writes_no_wikitext_file` (`ingestor/tests/test_polls_fetch.py`) |
| R12 | T1, T2, T12 | `test_from_bronze_processes_pending_in_ascending_order`, `test_ingest_from_bronze_loads_silver`, `test_cli_from_bronze_flag` (`ingestor/tests/test_polls_load.py`) |
| R13 | T1, T2 | `test_ingest_marks_snapshot_processed`, `test_ingest_from_bronze_loads_silver` (`ingestor/tests/test_polls_load.py`) |
| R14 | T11, T12 | `test_ingest_failure_marks_failed_and_keeps_silver` (`ingestor/tests/test_polls_load.py`) |
| R15 | T9, T10 | `test_ingest_file_path_still_loads`, `test_cli_registers_and_loads` (`ingestor/tests/test_polls_load.py`) |
| R16 | T9, T10 | `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_cli_registers_and_loads` (`ingestor/tests/test_polls_load.py`) |
| R17 | T9, T10 | `test_file_ingest_uses_bronze_content_not_file` (`ingestor/tests/test_polls_load.py`) |
| R18 | T1, T2 | `test_ingest_from_bronze_loads_silver`, `test_ingest_file_path_still_loads` (`ingestor/tests/test_polls_load.py`) |
| R19 | T1, T2, T15 | `test_lineage_join_returns_page_and_wikitext` (`ingestor/tests/test_polls_load.py`), `test_snapshot_present_and_registered_processed` (`ingestor/tests/test_polls_run.py`, live) |
| R20 | T11, T12 | `test_guard_ignores_older_revision` (local file: warning, exit 0, silver unchanged and **no bronze row**; resolved/GREEN after moving the guard before the bronze insert in `polls/loaders/polls.py`), `test_guard_ignores_older_bronze_revision` (`ingestor/tests/test_polls_load.py`) |
| R21 | T11, T12 | `test_reprocess_same_revision_no_duplicates` (`ingestor/tests/test_polls_load.py`) |
| R22 | T11, T12 | `test_from_bronze_without_pending_still_resolves_elections` (`ingestor/tests/test_polls_load.py`) |
| R23 | T1, T2 | `test_cli_from_bronze_flag` (`ingestor/tests/test_polls_load.py`) |
| R24 | T9, T10 | `test_poll_ingest_does_not_touch_bronze_ingestion`, `test_cli_registers_and_loads` (`ingestor/tests/test_polls_load.py`) |
| R25 | T1, T7, T11 | Evidencia de suite: fixture `db`/`polls_engine` (`ingestor/tests/conftest.py`, sin cambios), `FakeOpener` + `test_no_real_urlopen_used` (`ingestor/tests/test_polls_fetch.py`); `uv run pytest -q` con 0 skips de base |
| R26 | T4, T15 | `test_migration_creates_poll_snapshot_and_fk` (`postgresql_not_valid=True`) + verificación aprobada: `uv run alembic upgrade head` real sobre la base con 588 sondeos sin bronce, documentada en `progress/impl_bronze_poll_snapshots.md` |
| R27 | T13, T14 | `test_docs_architecture`, `test_docs_ingesta` (`ingestor/tests/test_polls_fetch.py`); `test_data_model_v2_describes_polls_tables` (`ingestor/tests/test_polls_model.py`); `test_docs_data_model` (`ingestor/tests/test_party_reload.py`); `test_docs_data_sources`, live `test_snapshot_present_and_registered_processed` (`ingestor/tests/test_polls_run.py`); `test_docs_ingesta` (`ingestor/tests/test_polls_load.py`) |
| R28 | T13, T14 | `test_docs_ingestor_agents` (`ingestor/tests/test_polls_fetch.py` y `ingestor/tests/test_polls_load.py`), `test_status_document_current`, `test_readme_data` (`ingestor/tests/test_close_minor.py`), `test_docs_environment_schedule` (`ingestor/tests/test_polls_schedule.py`) |

## Tareas

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R1, R2, R7, R12, R13, R18, R19, R23, R25 | T1 | `test_poll_snapshot_pk_and_columns`, `test_poll_revision_fk`, `test_fetch_writes_bronze_snapshot`, `test_ingest_from_bronze_loads_silver`, `test_ingest_marks_snapshot_processed`, `test_cli_from_bronze_flag`, `test_lineage_join_returns_page_and_wikitext` |
| R1, R2, R7, R12, R13, R18, R19, R23, R25 | T2 | Los mismos tests de T1 (GREEN de producción) |
| R3, R4, R26 | T3 | `test_migration_creates_poll_snapshot_and_fk`; `test_alembic_check_has_no_drift` |
| R3, R4, R26 | T4 | `test_migration_creates_poll_snapshot_and_fk`; `test_alembic_check_has_no_drift`; `uv run alembic upgrade head` real documentado |
| R5, R6 | T5 | `test_bronze_polls_page_shows_snapshot_flow`, `test_silver_polls_page_dimms_party_and_election` |
| R5, R6 | T6 | Los mismos tests ERD de T5 |
| R8, R9, R10, R11 | T7 | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0`, `test_fetch_identical_content_other_revision_not_duplicated`, `test_fetch_failure_leaves_no_snapshot`, `test_fetch_writes_no_wikitext_file`, `test_injectable_urllib_transport` |
| R8, R9, R10, R11 | T8 | Los mismos tests de T7 |
| R15, R16, R17, R24 | T9 | `test_ingest_file_path_still_loads`, `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_file_ingest_uses_bronze_content_not_file`, `test_poll_ingest_does_not_touch_bronze_ingestion` |
| R15, R16, R17, R24 | T10 | Los mismos tests de T9 |
| R14, R20, R21, R22 | T11 | `test_ingest_failure_marks_failed_and_keeps_silver`, `test_guard_ignores_older_revision`, `test_guard_ignores_older_bronze_revision`, `test_reprocess_same_revision_no_duplicates`, `test_from_bronze_without_pending_still_resolves_elections` |
| R14, R20, R21, R22 | T12 | Los mismos tests de T11, más `test_from_bronze_processes_pending_in_ascending_order` (R12) |
| R27, R28 | T13 | `test_docs_architecture`, `test_docs_data_model`, `test_docs_data_sources`, `test_docs_ingesta` (x2), `test_docs_ingestor_agents` (x2), `test_docs_environment_schedule`, `test_readme_data`, `test_status_document_current`, `test_data_model_v2_describes_polls_tables` |
| R27, R28 | T14 | Los mismos tests de T13 (GREEN de documentación) |
| R3, R4, R18, R19, R21, R27, R28 | T15 | `test_snapshot_present_and_registered_processed` (live, linaje), los tests de migración/drift, `test_reprocess_same_revision_no_duplicates`, docs; suite completa y evidencia SQL en `progress/impl_bronze_poll_snapshots.md` |

## Notas

- R4 y R26 tienen además verificación live aprobada (requirements «Notas de
  verificación»): `alembic check` sin drift y `upgrade head` sobre la base con
  588 sondeos. No se sustituyen por tests que manipulen la base real.
- R20 está resuelto y en verde: el `implementer` movió el guard antes de
  insertar en bronce en `polls/loaders/polls.py`, de modo que un fichero local
  más antiguo sin `--force` avisa, sale con 0, deja `silver` intacto y no crea
  fila en `bronze.poll_snapshot`. La re-review lo verificó y aprobó la feature;
  evidencia histórica del RED en el contrato §10 y en
  `progress/review_bronze_poll_snapshots.md`.
