# Tests — `poll_source_drift`

Feature 20 (`poll_source_drift`, iniciativa `polls-wikipedia`), spec aprobado en
[`requirements.md`](requirements.md), [`design.md`](design.md) y
[`tasks.md`](tasks.md). Contrato persistente del `test-generator`:
[`../../progress/tests_poll_source_drift.md`](../../progress/tests_poll_source_drift.md).

Todos los tests viven en `ingestor/tests/` y se ejecutan con
`cd ingestor && uv run pytest -q`.

## Requirements → tests

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R1 | T1, T3 | `test_colspan_repeats_cell_in_data_row[2]`, `test_colspan_repeats_cell_in_data_row[3]` y `test_colspan_and_rowspan_combine` (`ingestor/tests/test_wikitext.py`); `test_synthetic_colspan_row_expands_and_skips_empty` (`ingestor/tests/test_wikipedia_polls.py`); `test_load_synthetic_colspan_snapshot` (`ingestor/tests/test_polls_load.py`); `test_real_revision_1383194971_parses_588` (id., se salta sin snapshot) |
| R2 | T3 | `test_colspan_absent_one_or_invalid_is_single_cell` (5 parametrizaciones: ausente, `1`, `abc`, `0`, `-2`) (`ingestor/tests/test_wikitext.py`) |
| R3 | T1, T5 | `test_synthetic_colspan_row_expands_and_skips_empty` (`ingestor/tests/test_wikipedia_polls.py`); `test_load_synthetic_colspan_snapshot` (`ingestor/tests/test_polls_load.py`); `test_completeness_arithmetic_no_lost_rows` y `test_real_revision_1383194971_parses_588` |
| R4 | T1, T5 | `test_synthetic_colspan_row_expands_and_skips_empty` (declaradas = cargadas + 3); `test_completeness_arithmetic_no_lost_rows` (603 = 588 + 15 cuando el snapshot es `1383194971`); `test_real_revision_1383194971_parses_588`; `test_silver_matches_snapshot_parse` (`ingestor/tests/test_polls_run.py`, revisado sin cambios) |
| R5 | T5, T13 | `test_real_revision_1383194971_parses_588` (588 filas; 5 con `fa == fv`, las combinadas por `colspan="2"`); `test_completeness_arithmetic_no_lost_rows`; `test_silver_matches_snapshot_parse`; evidencia E2E de T13 en `docs/ingestor/polls_run.md` (R10) |
| R6 | T9 | `test_load_synthetic_colspan_snapshot` (`ingestor/tests/test_polls_load.py`): `media`/`reestimator` de las tres firmas del fixture |
| R7 | T7 | `test_catalog_poll_labels` (`ingestor/tests/test_parties.py`); `test_catalog_poll_labels_have_colors` (`ingestor/tests/test_gold.py`); `test_load_fa_fv_columns_catalog_colors` (`ingestor/tests/test_polls_load.py`); `test_party_labels_resolve_through_catalog` y `test_synthetic_columns_mapping` (`ingestor/tests/test_wikipedia_polls.py`) |
| R8 | T7, T13 | `test_live_poll_brands_colored` (`ingestor/tests/test_gold.py`; se salta sin Postgres o sin sondeos cargados) |
| R9 | T13 | `./init.sh` en la raíz (método de verificación del arnés; no hay unit test) |
| R10 | T11, T13 | `test_docs_polls_run_completeness` (`ingestor/tests/test_polls_run.py`) |
| R11 | T11 | `test_docs_data_sources_quirks` (`ingestor/tests/test_polls_run.py`) |
| R12 | T11 | `test_docs_ingestor_agents` (`ingestor/tests/test_wikitext.py`) |
| R13 | T1 | `test_row_mismatch_warns_and_skips` (`ingestor/tests/test_wikipedia_polls.py`, guard existente sin cambios) y la ausencia de `column count mismatch` en los tests sintéticos de `colspan` |

## Tasks → tests

| Task | Test(s) |
| --- | --- |
| T1 (walking skeleton RED) | Fixture `ingestor/tests/fixtures/wikipedia_polls/synthetic_colspan.wikitext`; `test_load_synthetic_colspan_snapshot` (`ingestor/tests/test_polls_load.py`); `test_synthetic_colspan_row_expands_and_skips_empty` (`ingestor/tests/test_wikipedia_polls.py`); guard `test_row_mismatch_warns_and_skips` |
| T3 (bordes del lexer RED) | `test_colspan_repeats_cell_in_data_row` (`[2]`, `[3]`), `test_colspan_absent_one_or_invalid_is_single_cell` (5 casos) y `test_colspan_and_rowspan_combine` (`ingestor/tests/test_wikitext.py`) |
| T5 (revisión real RED) | `test_real_revision_1383194971_parses_588` (`ingestor/tests/test_wikipedia_polls.py`); `test_completeness_arithmetic_no_lost_rows` (`ingestor/tests/test_polls_run.py`); `test_silver_matches_snapshot_parse` revisado sin cambios |
| T7 (catálogo FA/FV RED) | `test_catalog_poll_labels` (`ingestor/tests/test_parties.py`); `test_catalog_poll_labels_have_colors` y `test_live_poll_brands_colored` (`ingestor/tests/test_gold.py`); `test_load_fa_fv_columns_catalog_colors` (`ingestor/tests/test_polls_load.py`); `test_party_labels_resolve_through_catalog` y `test_synthetic_columns_mapping` (`ingestor/tests/test_wikipedia_polls.py`); adaptación de `test_unknown_label_creates_party_with_warning` a `ZZ` |
| T9 (roles de la firma RED) | `test_load_synthetic_colspan_snapshot`, bloque de `media`/`reestimator` (`ingestor/tests/test_polls_load.py`) |
| T11 (documentación RED) | `test_docs_polls_run_completeness` y `test_docs_data_sources_quirks` (`ingestor/tests/test_polls_run.py`); `test_docs_ingestor_agents` (`ingestor/tests/test_wikitext.py`) |
| T13 (verde final y evidencia) | `./init.sh`; recarga real de `1383194971`; `test_live_poll_brands_colored`; informe E2E que satisface `test_docs_polls_run_completeness` |

T2, T4, T6, T8, T10 y T12 son tareas de implementación: no las posee el
`test-generator` y no tienen test propio.
