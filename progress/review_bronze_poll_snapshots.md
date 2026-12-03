# Review — feature 21 `bronze_poll_snapshots`

**Verdict:** APPROVED

Re-reviewed on 2026-12-03 after the previous `CHANGES_REQUESTED`. Branch
`feature/bronze-poll-snapshots` (base `main` `dfb4362`), working tree
uncommitted. All verification below was read-only; only this review file was
written.

## Re-review of the three required changes

### 1. R20 production defect — resolved

- `ingest_snapshot` now computes the revision id and calls `_is_older` **before
  reading the file and before `_ensure_snapshot`**
  (`ingestor/src/ingestor/polls/loaders/polls.py:93-113`). `_is_older`
  (`:187-201`) queries `max(silver.poll.revision_id)`, emits the existing
  warning and returns `True` for an older snapshot unless `--force`.
- The strengthened regression `test_guard_ignores_older_revision`
  (`ingestor/tests/test_polls_load.py:595-613`) loads revision 200, processes a
  local revision-100 file without `--force`, and asserts: CLI exit 0, warning
  `older than`, silver unchanged at revision 200, and exactly one bronze row
  (`[200]`). The pre-fix behavior left `(100, registered)` as well (contract §10
  RED: `assert [200, 100] == [200]`; the previous review reproduced
  `[(100, registered), (200, processed)]`).
- `--force` still processes an older file:
  `test_force_reloads_processed_and_older`
  (`test_polls_load.py:616-626`) ends with silver at revision 100.
- Sha reuse is unchanged:
  `test_file_ingest_reuses_snapshot_by_sha` (`:505-519`) passes.
- `--from-bronze` is unchanged:
  `test_ingest_from_bronze_loads_silver` (`:405-422`),
  `test_guard_ignores_older_bronze_revision` (`:629-642`) and
  `test_reprocess_same_revision_no_duplicates` (`:645-...`) pass.
- `docs/ingestor/ingesta.md:134` now matches the implementation: the guard
  does not insert or modify bronze.

I reproduced the final behavior with the strengthened test and the targeted
suite (`4 passed`), and the full `334 passed` run below.

### 2. Tests — resolved

- R20: the local-file regression assertion is present at
  `ingestor/tests/test_polls_load.py:610-613`; it fails with the pre-fix code
  (one extra `100` row) and passes now.
- R12: `test_from_bronze_processes_pending_in_ascending_order`
  (`test_polls_load.py:377-402`) seeds pending snapshots 300 and then 200
  (insertion order reverse of revision order), runs `ingest_polls_bronze`, and
  asserts outcomes `[(200, "processed"), (300, "processed")]`, both statuses
  `processed`, and final silver at revision 300. A descending implementation
  would process 300 first and then skip 200 as older than `max = 300`, failing
  the outcome/status assertions. The test is meaningful, not just a name.
- Test scope: the only modified test files are the eight files listed in
  contract §2 (`test_polls_model.py`, `test_polls_fetch.py`,
  `test_polls_load.py`, `test_polls_schedule.py`, `test_polls_run.py`,
  `test_gold.py`, `test_party_reload.py`, `test_close_minor.py`);
  `conftest.py` and all 11 `tests/fixtures/wikipedia_polls/` files are
  unchanged. The R20/R12 additions are the documented test-generator correction
  in contract §10; `test_gold.py` is the documented §9 correction. No test file
  has an mtime after the final contract/implementation handoff, and the
  implementer report §9 states no test was edited by the implementer. All test
  SHAs match the contract baselines below.
- Full suite: `334 passed`, `0 skipped`.

### 3. `specs/021_bronze_poll_snapshots/tests.md` — resolved in substance

- The file exists. It has one row for every `R1–R28` and every `T1–T15`, and
  every referenced test name exists in the suite (checked against the test
  files). R12 maps to the new ascending-order test; R20 maps to the strengthened
  guard test plus `test_guard_ignores_older_bronze_revision`.
- The contract no longer claims a `tests.md` waiver: contract §8 now records
  that the file exists and that it is the generator artifact required by
  `.agents/specs.md`.
- Non-blocking wording defect: `tests.md:34` and the notes at `:69-71` still
  describe R20 as “currently RED pending the production fix” and point at
  contract §9 (the earlier `test_gold.py` correction); the final state is GREEN
  and the R20 correction is contract §10. The mapping and coverage are correct;
  this is a stale status sentence, not a stale requirement/test mapping. It
  should be refreshed by `test-generator` before the commit, but it does not
  change the verdict.

## Requirements ↔ tests traceability

| Req | Test / verification | Status |
| --- | --- | --- |
| R1 | `test_poll_snapshot_pk_and_columns` (`test_polls_model.py`) checks the table, PK, nullable `page`, NOT NULL `wikitext`/`sha256`, unique `sha256` and default `status=registered`. | [x] |
| R2 | `test_poll_revision_fk` checks the FK to `bronze.poll_snapshot.revision_id`. | [x] |
| R3 | `test_migration_creates_poll_snapshot_and_fk` checks the migration, table, FK, `postgresql_not_valid=True` and downgrade; migration `9620ac451df5` is applied on the real DB. | [x] |
| R4 | `test_alembic_check_has_no_drift` (live) and `uv run alembic check` on the real DB both pass. | [x] |
| R5 | `test_bronze_polls_page_shows_snapshot_flow` checks the ERD page, table, columns, PK/UK and local-input note. | [x] |
| R6 | `test_silver_polls_page_dimms_party_and_election` checks the dimmed `poll_snapshot` box, `FK3` and relationship edge. | [x] |
| R7 | `test_fetch_writes_bronze_snapshot`, `test_page_option_stores_title`, `test_injectable_urllib_transport`. | [x] |
| R8 | `test_fetch_no_news_single_api_call`, `test_cli_fetch_no_news_exit_0`. | [x] |
| R9 | `test_fetch_identical_content_other_revision_not_duplicated`. | [x] |
| R10 | `test_fetch_failure_leaves_no_snapshot`, `test_cli_failure_exit_1`. | [x] |
| R11 | `test_fetch_writes_no_wikitext_file` (temporary `RAW_DIR` remains empty). | [x] |
| **R12** | **`test_from_bronze_processes_pending_in_ascending_order`** (`test_polls_load.py:377-402`): two pending snapshots, insertion 300→200, exact outcomes `[(200, processed), (300, processed)]`, both `processed`, final silver 300; a descending run fails. Also `test_ingest_from_bronze_loads_silver`, `test_cli_from_bronze_flag`. | **[x]** |
| R13 | `test_ingest_marks_snapshot_processed`, `test_ingest_from_bronze_loads_silver`. | [x] |
| R14 | `test_ingest_failure_marks_failed_and_keeps_silver` covers `failed`, exit 1 and previous silver intact. It fails during validation before the silver write, so rollback-after-partial-write is not exercised (non-blocking test-strength note). | [x] |
| R15 | `test_ingest_file_path_still_loads`, `test_cli_registers_and_loads`. | [x] |
| R16 | `test_file_ingest_creates_bronze_snapshot_page_null`, `test_file_ingest_reuses_snapshot_by_sha`, `test_cli_registers_and_loads`. | [x] |
| R17 | `test_file_ingest_uses_bronze_content_not_file` (modified local file cannot overwrite bronze content/page/sha). | [x] |
| R18 | `test_ingest_from_bronze_loads_silver`, `test_ingest_file_path_still_loads` check `poll.revision_id`. | [x] |
| R19 | `test_lineage_join_returns_page_and_wikitext`; live `test_snapshot_present_and_registered_processed` (588/588 lineage). | [x] |
| **R20** | **`test_guard_ignores_older_revision`** (`test_polls_load.py:595-613`): older local file without `--force` warns, exits 0, leaves silver untouched and **no bronze row**; `test_guard_ignores_older_bronze_revision` covers an older registered bronze row. The previous defect (insert before guard) is fixed in `polls.py:93-113`. | **[x]** |
| R21 | `test_reprocess_same_revision_no_duplicates` (same revision/sha with `--force`, stable bronze/poll/poll_result counts). | [x] |
| R22 | `test_from_bronze_without_pending_still_resolves_elections` (election pass runs, exit 0). | [x] |
| R23 | `test_cli_from_bronze_flag` (CLI accepts `--from-bronze`). | [x] |
| R24 | `test_poll_ingest_does_not_touch_bronze_ingestion`. | [x] |
| R25 | Isolated `polls_test_*` schemas, `FakeOpener`, `test_no_real_urlopen_used`, `test_injectable_urllib_transport`; suite has 0 skips. | [x] |
| R26 | `test_migration_creates_poll_snapshot_and_fk` requires `postgresql_not_valid=True`; real `upgrade head` applied over 588 existing polls and the FK is `convalidated = false`. | [x] |
| R27 | `test_docs_architecture`, `test_data_model_v2_describes_polls_tables`, `test_docs_data_model`, `test_docs_data_sources`, `test_docs_ingesta` (both modules); docs now match the guard implementation. | [x] |
| R28 | `test_docs_ingestor_agents`, `test_status_document_current`, `test_docs_environment_schedule`, `test_readme_data`. | [x] |

No requirement lacks a concrete test or an approved verification method.

## Tasks complete

All tasks in `specs/021_bronze_poll_snapshots/tasks.md` are `[x]`:

- T1 [x] — generator contract §6/§4; RED evidence, 52 failed / 281 passed /
  0 skipped.
- T2 [x] — model/fetch/loader/CLI in impl §2; GREEN.
- T3 [x] — migration test in contract §6; RED.
- T4 [x] — migration `9620ac451df5` applied; `alembic check` green; impl §2.
- T5 [x] — ERD tests; RED.
- T6 [x] — ERD updated; impl §2; ERD tests green.
- T7 [x] — fetch edge tests; RED.
- T8 [x] — fetch implementation; GREEN.
- T9 [x] — local path/registry tests; RED.
- T10 [x] — local path implementation; GREEN.
- T11 [x] — guard/idempotency/resolution/failure tests; RED, including the
  strengthened R20 test in contract §10 (`1 failed, 2 passed`).
- T12 [x] — loader guard/state/resolution; GREEN, including the R20 fix and the
  ascending-order behavior.
- T13 [x] — documentation tests; RED.
- T14 [x] — documentation updated; GREEN.
- T15 [x] — final gate and local lineage in impl §3/§4/§9; independently
  re-verified below.

## RED / GREEN / contract inventory

- **Initial RED:** contract §4 and impl §1 report exit 1, **52 failed, 281
  passed, 0 skipped**, 333 collected; failures were behavior failures (missing
  `PollSnapshot`, migration/ERD/docs, old file-writing fetch contract), not
  collection or environment failures.
- **Correction RED:** contract §10 reports the strengthened R20 test as
  `1 failed, 2 passed` in the targeted run and `1 failed, 333 passed` in the
  full suite; the failure was the pre-fix bronze row (`assert [200, 100] ==
  [200]`). The production fix was applied after that RED.
- **Final GREEN (re-run in this review):**
  - `cd ingestor && uv run pytest -q` → **334 passed in 33.88s, 0 skipped**.
  - `uv run ruff check .` → `All checks passed!`
  - `uv run ruff format --check .` → `57 files already formatted`.
  - `uv run alembic check` → `No new upgrade operations detected.`
  - `uv run alembic current` → `9620ac451df5 (head)`.
  - `./init.sh` → **exit 0**, all checks OK (18 pre-existing `MUST` warnings
    for old specs, including feature 21).
- **Targeted R20/R12/force checks:** `4 passed in 0.33s` for
  `test_guard_ignores_older_revision`,
  `test_from_bronze_processes_pending_in_ascending_order`,
  `test_force_reloads_processed_and_older` and
  `test_guard_ignores_older_bronze_revision`.
- **Test inventory / SHA-256** (working tree vs contract §3, not HEAD):
  - `test_polls_model.py` `dceb1c76d7a97c035a78378d4d16bfc0a9e0a9b301257cdca1fe9c12dd4a91ba`
  - `test_polls_fetch.py` `747e8e958ad175a40eb483c399d67a25ca053a3c9a061e4aacd4cd77d0102753`
  - `test_polls_load.py` `b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b`
  - `test_polls_schedule.py` `a954008976561e6b0f19270368df4489b8671583737650889fb8c1a1784037b7`
  - `test_polls_run.py` `65cdb0d1ca6db38dba05becf08eec03eccdbbcc890dac08a6feec71f053f8d0c`
  - `test_gold.py` `0c342f8361cf5e2a89ce4f2d1aba47e549763da032b992f04949ecc36ad29d20`
  - `test_party_reload.py` `c03ec476ce1e383c806ffdbb526b5332ea0fda4d9a5792359b9f1d4601d48b9a`
  - `test_close_minor.py` `75287bef3413b913a912426a5196eb39ab43210d79bdc9b5d038757b90e6315f`
  - `conftest.py` `b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100`
  - The 11 `tests/fixtures/wikipedia_polls/` hashes match contract §3.
- **Ownership:** the two test corrections are the documented generator changes
  (`test_gold.py` `SILVER_TABLES` in contract §9; `test_polls_load.py` R20/R12
  in contract §10). No implementer test edit was found; test mtimes precede the
  final loader fix, and all hashes match the generator contract.

## Checkpoints

- C1 [x] — harness files, six agents, two commands exist; `./init.sh` exit 0.
- C2 [x] — one feature `in_progress` (21); ids/names unique; done features green;
  `progress/current.md` describes the active session; no closed-session history
  entry is expected yet.
- C3 [x] — layers/boundaries and naming/logging/errors follow the docs; no new
  dependency; no secrets; no debug prints/TODOs. ERD ↔ models ↔ migration are
  synchronized and `alembic check` is green. The `ingesta.md` guard text now
  matches `polls.py`.
- C4 [x] — `./init.sh` green; ingestor `334 passed`, 0 skips; web tests/lint
  passed via the gate; generator RED/GREEN, ownership and SHA evidence present.
  No remote CI run because nothing is pushed (pending).
- C5 [x] — working tree contains only the intended feature/spec/progress
  changes; no commits or push; `feature_list.json` is `in_progress`; the user
  commit gate remains pending and the session is not closed.
- C6 [x] — `requirements.md`, `design.md`, `tasks.md` and `tests.md` exist; the
  Demo layers are exercised by the loader/fetch tests and the real-DB lineage
  evidence; every `R1–R28` has a test or approved verification; every `T1–T15`
  is `[x]`; `impl` contains the R→test map; this review is APPROVED. Non-blocking
  note: refresh the stale R20 status wording in `tests.md:34,69-71`.
- C7 [x] — branch/base and epic order recorded below; no push/PR was
  authorized; no aggregate PR exists; feature 21 is correctly `in_progress`.

## Branch / PR evidence

- Current branch: `feature/bronze-poll-snapshots`; HEAD `dfb4362`
  (`docs(openwiki): add generated evidence index and update workflow`).
- Local `main` and `origin/main` both point at `dfb4362`; the feature branch
  reflog shows it was created from `HEAD` at 2026-12-03 18:07. No feature commit
  has been made.
- `git ls-remote --heads origin` shows `main` at `dfb4362` and no remote
  `feature/bronze-poll-snapshots`; `gh pr list --head
  feature/bronze-poll-snapshots --state all` is empty.
- Feature 20 (`poll_source_drift`) is `done` in `main` (`e1e7023`, `c409bf7`,
  `dfb4362`); feature 21 is `in_progress`; there is no feature 22. The base/PR
  actions are therefore pending, not fabricated. No push/PR/merge approval was
  inferred, and this review ran no state-changing git/gh command.

## E2E evidence

- **Real DB, read-only** (`docker compose exec -T db psql -U votoscope -d
  votoscope`):
  - `alembic_version = 9620ac451df5`.
  - `bronze.poll_snapshot`: one row `revision_id=1383194971`, `page NULL`,
    `status=processed`,
    `sha256=75870f5b32c0a7eebb51d5f2e7cc65e6fb11c52fcfab6220376acca1b74015c5`.
  - `silver.poll`: 588 rows, 1 distinct revision; `poll JOIN poll_snapshot` =
    588; `poll_result` = 6285; `bronze.ingestion` = 69.
  - `pg_constraint` `poll_revision_id_fkey`: `convalidated = false`; PK and
    unique `sha256` indexes exist.
- **R20 isolated check:** the strengthened test ran against the isolated
  `polls_test_*` schemas and proved the older local file leaves exactly the
  revision-200 bronze row. **R12 isolated check:** the two-pending test proved
  ascending processing (`200` before `300`).
- **Demo:** the `design.md` demo layers were exercised previously (real-DB
  local reload and `--from-bronze` idempotency in impl §3; the previous review
  also verified the migration downgrade/upgrade). This re-review re-verified the
  resulting real-DB state read-only and the full test suite; no real DB mutation
  was performed here.
- **Gate:** `./init.sh` exit 0; `334 passed`, 0 skipped; ruff, format, alembic
  check and alembic current all green.

## Remaining required changes

None. The three previous required changes are resolved and the full gate is
green.

## Non-blocking observations

1. `specs/021_bronze_poll_snapshots/tests.md:34` and `:69-71` still describe
   R20 as “currently RED pending the production fix” and cite contract §9; the
   final state is GREEN and the correction evidence is contract §10. The
   R1–R28/T1–T15 mapping and test names are correct; refresh the stale wording
   via `test-generator` before the commit (not a coverage gap).
2. R14's `test_ingest_failure_marks_failed_and_keeps_silver` fails during
   validation before `load_polls` writes, so it does not exercise a rollback
   after a partial silver write. The transaction context in production is
   correct; a stronger test would be useful but is not required by this
   re-review.
3. `bronze.poll_snapshot.revision_id` is a natural PK but the DB still has a
   `nextval('bronze.poll_snapshot_revision_id_seq')` default; all code supplies
   the id. Setting `autoincrement=False` (and the matching migration state)
   would avoid accidental generated revision ids.
4. `ingest_polls_bronze` selects every snapshot and `_load_snapshot` loads the
   full `wikitext` before skipping `processed` rows. Correct today; a future
   `status != 'processed'` query would be cheaper as history grows.
5. `test_alembic_check_has_no_drift` runs `alembic check` against the DB with
   `include_schemas=True`; concurrent pytest runs can expose the session-scoped
   `polls_test_*` schemas as drift. The clean sequential run passes; consider
   isolating or excluding the test schemas.
6. `./init.sh` emits 18 pre-existing `requirements.md has no MUST clause`
   warnings, including feature 21; this is consistent with the repo's Spanish
   `DEBE` specs and was already accepted for earlier specs.
