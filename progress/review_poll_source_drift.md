# Review — feature 20 `poll_source_drift`

**Verdict:** APPROVED

Feature 20 (`poll_source_drift`, iniciativa `polls-wikipedia`), spec
`specs/020_poll_source_drift/`, contrato persistente
`progress/tests_poll_source_drift.md` e informe
`progress/impl_poll_source_drift.md`. Trabajo directo sobre `main` autorizado
por el usuario (`design.md` §«Autorización de rama»), cambios sin commitear.

## Requirements ↔ tests traceability

- R1: [x] `test_colspan_repeats_cell_in_data_row[2]`/`[3]`
  (`ingestor/tests/test_wikitext.py:245`, texto y atributos conservados),
  `test_colspan_and_rowspan_combine` (`:273`),
  `test_synthetic_colspan_row_expands_and_skips_empty`
  (`test_wikipedia_polls.py:180`), `test_load_synthetic_colspan_snapshot`
  (`test_polls_load.py:196`) y `test_real_revision_1383194971_parses_588`
  (`test_wikipedia_polls.py:200`).
- R2: [x] `test_colspan_absent_one_or_invalid_is_single_cell`
  (`test_wikitext.py:265`; cinco parametrizaciones: ausente, `1`, `abc`, `0`,
  `-2`).
- R3: [x] `test_synthetic_colspan_row_expands_and_skips_empty` (fila vacía y
  separadora, sin `column count mismatch`),
  `test_load_synthetic_colspan_snapshot` y
  `test_completeness_arithmetic_no_lost_rows` (`test_polls_run.py:153`, usa
  `is_separator_row`).
- R4: [x] `test_completeness_arithmetic_no_lost_rows` (603 = 588 + 15 cuando el
  snapshot es `1383194971`), `test_synthetic_colspan_row_expands_and_skips_empty`
  (6 = 3 + 3) y `test_real_revision_1383194971_parses_588`.
- R5: [x] `test_real_revision_1383194971_parses_588` (588 filas y 5 con
  `fa == fv`), `test_completeness_arithmetic_no_lost_rows`,
  `test_silver_matches_snapshot_parse` (`test_polls_run.py:87`) y la recarga
  E2E de T13 (`silver.poll` = 588, verificada contra el Postgres local).
- R6: [x] `test_load_synthetic_colspan_snapshot`: `media`/`reestimator` de las
  tres firmas del fixture (`("Medio", None)`, `(None, "Target Point")`,
  `(None, None)`); recarga real 490 / 54 no nulos.
- R7: [x] `test_catalog_poll_labels` (`test_parties.py:234`),
  `test_catalog_poll_labels_have_colors` (`test_gold.py:1356`),
  `test_load_fa_fv_columns_catalog_colors` (`test_polls_load.py:230`),
  `test_party_labels_resolve_through_catalog`
  (`test_wikipedia_polls.py:111`) y `test_synthetic_columns_mapping` (`:155`).
- R8: [x] `test_live_poll_brands_colored` (`test_gold.py:1367`); ejecutado con
  `1383194971` cargada: **1 passed** (sin skip).
- R9: [x] `./init.sh` en la raíz: **exit 0** (ruff check/format, pytest, web
  tests/lint y `alembic check` sin drift).
- R10: [x] `test_docs_polls_run_completeness` (`test_polls_run.py:195`) y
  `test_docs_polls_run_cotejo` (`:223`, al menos cinco filas).
- R11: [x] `test_docs_data_sources_quirks` (`test_polls_run.py:260`).
- R12: [x] `test_docs_ingestor_agents` (`test_wikitext.py:353`).
- R13: [x] `test_row_mismatch_warns_and_skips`
  (`test_wikipedia_polls.py:560`, sin cambios) y ausencia de
  `column count mismatch` en los tests de `colspan`.

La trazabilidad coincide entre `requirements.md`, `design.md`, `tests.md`, el
contrato y el informe de implementación. No hay `R<n>` sin test o verificación
aprobada (R9 usa la ejecución del arnés, método previsto en el propio spec).

## Tasks complete

- T1–T13: [x] — `specs/020_poll_source_drift/tasks.md` no tiene ningún `[ ]`.
  T1/T3/T5/T7/T9/T11 están reflejadas por el `leader` desde el handoff del
  `test-generator`; T2/T4/T6/T8/T10/T12/T13 las marcó el `implementer` según
  `progress/impl_poll_source_drift.md:179-183`.

## RED / GREEN / contract inventory

- RED: contrato `progress/tests_poll_source_drift.md:205-248` (exit 1,
  **15 failed, 303 passed, 1 skipped**) con la tabla de fallos por
  comportamiento faltante; reproducción del implementer en
  `progress/impl_poll_source_drift.md:14-25` (mismos 15 fallos y mismo skip).
  La corrección T6 del generador está documentada en
  `tests_poll_source_drift.md:265-300` y el hash refrescado de
  `test_wikipedia_polls.py` (`3a8cb9e6…`) coincide con el working tree.
- GREEN reproducible: `cd ingestor && uv run pytest -q -rs` → **319 passed**
  (33.58 s), sin skips; `./init.sh` → **exit 0**.
- Inventario y SHA-256 contra el contrato (no contra HEAD): coinciden byte a
  byte los seis tests modificados, `conftest.py` y los once fixtures, incluido
  `synthetic_colspan.wikitext` (`a6815c79…`):
  `test_wikitext.py` `820c23b6…`, `test_wikipedia_polls.py` `3a8cb9e6…`,
  `test_polls_load.py` `c379b93d…`, `test_polls_run.py` `215e5acb…`,
  `test_parties.py` `a2ca6061…`, `test_gold.py` `24c4d2bf…`,
  `conftest.py` `b3931a0a…`. También se verificaron los SHA de HEAD que recoge
  el contrato (`git show HEAD:…`), así que la comparación es contra el baseline
  correcto. Sin tests/fixtures añadidos, borrados ni relajados fuera del
  inventario; las únicas aserciones retiradas son las de `FA` sustituidas por
  `ZZ` en `test_unknown_label_creates_party_with_warning`, con aserciones
  equivalentes sobre `ZZ`.

## Checkpoints

- C1: [x] — piezas base y agentes completos; `./init.sh` exit 0.
- C2: [x] — una sola feature `in_progress` (20); ids/nombres únicos; features
  `done` verdes. Nota: `progress/current.md` conserva entradas de bitácora de
  sesiones anteriores (2026-11-02), preexistentes; el protocolo de cierre las
  moverá a `progress/history.md`. No afecta a la feature 20.
- C3: [x] — capas y fronteras respetadas (CLI → loader → adaptador → lexer →
  catálogo → `silver`); sin cambios de esquema, ERD, migraciones, loader,
  `web/` ni dependencias; `alembic check` sin drift; logging y errores sin
  cambios; sin `print()` ni TODOs; documentación actualizada en el mismo
  cambio.
- C4: [x] — 319 pytest verdes, ruff check/format limpios, web tests/lint verdes,
  `alembic check` sin drift; RED/GREEN, inventario y SHA-256 contra el contrato
  verificados; sin skips inexplicados.
- C5: [ ] pendiente del cierre — no hay commits ni push (correcto: falta el OK
  del usuario); `git status` solo contiene los cambios de la feature 20 más los
  preexistentes documentados (`.gitignore`, `web/lib/`, `feature_list.json` y
  `progress/current.md`); `progress/history.md` aún no tiene la entrada de esta
  sesión.
- C6: [x] — los tres archivos del spec existen; EARS con ids estables y tabla
  acceptance ↔ R; `tests.md` mapea R1–R13 y las tareas del generador; T1–T13
  `[x]`; mapa `R<n>` → test en el informe de implementación.
- C7: [x] — trabajo directo en `main` autorizado explícitamente y registrado en
  `design.md:290-295`; no hay rama de feature ni PR que preparar. Épica
  `polls-wikipedia` en orden ascendente: 18 y 19 `done` (PR #22 y #23
  mergeados), 20 es la única `in_progress` y 21 sigue `pending`. Sin PR para la
  20: pendiente de autorización, no fabricado.

## Branch/PR evidence

- Rama actual `main`; no existe `feature/poll_source_drift` y no se ha creado
  ninguna rama. Autorización explícita del usuario en
  `specs/020_poll_source_drift/design.md:290-295`.
- Sin commits, pushes ni PR para la feature 20; no se ha ejecutado `gh` ni
  ninguna operación de git que cambie estado.
- Predecesoras de la épica: feature 19 `done` (commit squash `202aea6`,
  PR #23) y feature 18 `done` (PR #22), verificado en el log de `main`; no hay
  generación ni implementación en paralelo. La feature 21 permanece `pending`.
- Acciones pendientes (no autorizadas): commit atómico tras el OK del usuario;
  no se ha solicitado push ni PR. No se infiere permiso de merge.

## E2E evidence

- Snapshot `data/raw/polls/wikipedia-en/2026-general/1383194971.wikitext`:
  **674.932 bytes**, sha256 `75870f5b32c0a7eebb51d5f2e7cc65e6fb11c52fcfab6220376acca1b74015c5`;
  es el más reciente del directorio (no se descargó `1384277278`).
- Recarga real verificada contra el Postgres local:
  `silver.poll` con `revision_id = 1383194971` = **588**; `media` no nulo =
  **490**; `reestimator` no nulo = **54**; `silver.poll_result` = **6.285**;
  `silver.party` `fa` `#F07901` y `fv` `#E84D00`; `bronze.ingestion` =
  `processed`.
- Completitud: **603 declaradas = 588 cargadas + 15 saltadas** (10 cabeceras +
  3 separadoras + 2 resultados), comprobado por
  `test_completeness_arithmetic_no_lost_rows` y por el parseo real; desglose
  por anualidad 2023 71 / 2024 168 / 2025 178 / 2026 171, coincidente con la
  base.
- Cotejo: la fila de `Sondaxe/La Voz de Galicia` (26–28 Oct 2026, muestra
  1.200, participación 77,2; PP 29,2; PSOE 26,9; FA/FV 7,2 con `colspan="2"`)
  coincide con el wikitexto y con `silver`; `## Cotejo` conserva seis filas.
- La subsección «Referencia rápida de wikitables» de
  `.agents/data-sources.md` se conserva y es coherente con el lexer (el
  snapshot no usa `||`/`!!` en línea; el lexer expande `rowspan` y `colspan`).

## Required changes (if any)

Ninguno.

## Observaciones no bloqueantes

- `./init.sh` emite el warning preexistente «feature 20 requirements.md has no
  MUST clause» porque el validador busca `MUST` literal y el spec usa `DEBE`
  (EARS en español); ocurre en las 17 features y no rompe el gate.
- El working tree contiene cambios ajenos a esta feature, ya documentados en
  `progress/tests_poll_source_drift.md:40-48`: `.gitignore`, `web/lib/`,
  `feature_list.json` (estado `in_progress`) y `progress/current.md`. No los ha
  escrito el implementer de la 20; deben tenerse en cuenta al commitear y no
  forman parte de su alcance.
- `.agents/data-sources.md` incluye la subsección preexistente «Referencia
  rápida de wikitables», conservada intacta y coherente con el comportamiento
  del lexer.
