# Tasks — `election_seats`

Checklist for feature `id 22`. Each behavioral slice cycles `test-generator`
RED (tests, fixtures, `specs/022_election_seats/tests.md`, and persistent
handoff contract `progress/tests_election_seats.md`) → `leader` full contract
handoff → `implementer` minimal GREEN. The `implementer` never edits tests,
fixtures, or the handoff contract; the `leader` validates handoff evidence and
checks off generator test tasks. Final traceability goes into
`progress/impl_election_seats.md`.

- [x] T1 — **Walking skeleton (RED)**: `test-generator` creates
      `ingestor/tests/test_seats.py` with metadata assertions for
      `models.ElectionSeat` (`gold.election_seat` columns, PK, FKs,
      `uq_gold_election_seat_grain`,
      `ix_gold_election_seat_election_method_party`, `CHECK (seats > 0)`),
      default registry test (`"dhondt"`), `load_congress_seats()` basic check,
      and an end-to-end throwaway-schema test (`db` fixture) that seeds
      `silver` for `2023-07-23`, runs `refresh_gold(db,
      gold_schema=TEST_SCHEMAS["gold"])`, and asserts `gold.election_seat` rows
      with `method == "dhondt"` and expected seats. Updates
      `test_refresh_gold_concurrently_emits_concurrently` in
      `ingestor/tests/test_gold.py` for the `refresh_election_seats` call.
      Records RED output, writes `specs/022_election_seats/tests.md` and
      `progress/tests_election_seats.md`, and hands off to `leader`.
      Covers: R1, R7, R11, R14, R20.

- [x] T2 — **Walking skeleton (GREEN)**: after `leader` forwards the full
      contract, `implementer` reproduces RED, then adds `ElectionSeat` to
      `ingestor/src/ingestor/models.py`, creates
      `ingestor/src/ingestor/data/congress_seats.toml` (all 13 Congress
      elections `1986-06-22`–`2023-07-23` from `0702aamm.DAT` / BOE), creates
      `ingestor/src/ingestor/elections/seats.py` (`load_congress_seats`,
      `allocate_dhondt`, `register_method`, `get_method`, `registered_methods`,
      `refresh_election_seats`), wires `refresh_election_seats()` into
      `refresh_gold()` in `ingestor/src/ingestor/gold.py`, and updates
      `ingestor/src/ingestor/commands/gold.py` help text. Minimal code to turn
      T1 GREEN without editing tests.
      Covers: R1, R7, R11, R14, R20.

- [x] T3 — **Reference validation & D'Hondt edge cases (RED)**: `test-generator`
      extends `ingestor/tests/test_seats.py` with unit tests for: (a)
      `congress_seats.toml` invariants across all 13 elections (52 provinces,
      Ceuta/Melilla = 1, others ≥ 2, sum = 350, 2023 Madrid 37 / Barcelona 32 /
      Soria 2 / Ceuta 1 / Melilla 1) and malformed TOML/date/province/bounds/sum
      raising `IngestError`; (b) exact 3% threshold boundary (2.99% excluded,
      3.00% included, blank votes in `valid_votes` pushing a party below 3%);
      (c) LOREG Art. 163.1.d quotient tie broken by higher total votes; (d)
      exact equal-votes tie broken deterministically by lowest key; (e)
      unregistered method raising `IngestError`. Refreshes `tests.md` and
      `progress/tests_election_seats.md` and hands off to `leader`.
      Covers: R8, R9, R10, R12, R13, R15, R16.

- [x] T4 — **Reference validation & D'Hondt edge cases (GREEN)**: `implementer`
      hardens `load_congress_seats()`, `allocate_dhondt()`, and the method
      registry in `ingestor/src/ingestor/elections/seats.py` until T3 is GREEN.
      Covers: R8, R9, R10, R12, R13, R15, R16.

- [x] T5 — **2023 vector, multi-method extensibility & refresh idempotency
      (RED)**: `test-generator` creates the hermetic fixture
      `ingestor/tests/fixtures/seats/2023_province_votes.json` (52 provinces
      with votes and blank votes) and adds tests in
      `ingestor/tests/test_seats.py` for: (a) hermetic 2023 national totals
      (`pp 137`, `psoe 121`, `vox 33`, `sumar 31`, `erc 7`, `jxcat-junts 7`,
      `eh-bildu 6`, rest 8 = 350) and provincial totals (Madrid 37, Barcelona
      32, Soria 2, Ceuta 1, Melilla 1); (b) live local DB check of
      `gold.election_seat` for `2023-07-23` and 350 sum per loaded Congress
      election (skips when DB/data absent); (c) custom registered method
      persisting alongside `"dhondt"` without deleting or colliding with other
      methods; (d) double-run idempotency of `refresh_gold` (plain and
      `--concurrently`); (e) Congress election date absent from
      `congress_seats.toml` logging a warning and skipping without aborting;
      (f) `ingest` populating `gold.election_seat` and `ingest-polls` not
      touching it. Refreshes `tests.md` and `progress/tests_election_seats.md`
      and hands off to `leader`.
      Covers: R17, R18, R19, R21, R22, R23, R24.

- [x] T6 — **2023 vector, multi-method extensibility & refresh idempotency
      (GREEN)**: `implementer` ensures `refresh_election_seats()` and
      `refresh_gold()` handle method-scoped replacement, concurrent refresh
      atomicity, missing-date warning+skip, and exact 2023 reproduction until
      T5 is GREEN.
      Covers: R17, R18, R19, R21, R22, R23, R24.

- [x] T7 — **Migration, `votoscope_web` grants & `alembic check` (RED)**:
      `test-generator` adds a hermetic migration test in
      `ingestor/tests/test_seats.py` (locating `<rev>_gold_election_seat.py`,
      `down_revision = "9620ac451df5"`, table creation in `gold`, and
      `votoscope_web` `SELECT` grant) and updates `ingestor/tests/test_web_role.py`
      so `gold` `SELECT` and no-write checks include `relkind = 'r'`
      (`election_seat`). Refreshes `tests.md` and
      `progress/tests_election_seats.md` and hands off to `leader`.
      Covers: R2, R3, R5, R6.

- [x] T8 — **Migration, `votoscope_web` grants & `alembic check` (GREEN)**:
      `implementer` runs `uv run alembic revision --autogenerate -m "gold
      election seat"`, reviews the migration, adds `GRANT SELECT ON
      gold.election_seat TO votoscope_web` in `upgrade()`, runs `uv run alembic
      upgrade head`, runs `uv run ingestor refresh-gold`, and verifies `uv run
      alembic check` reports zero drift and T7 passes.
      Covers: R2, R3, R5, R6.

- [x] T9 — **ERD & documentation (RED)**: `test-generator` updates
      `test_drawio_gold_page` and doc assertions in `ingestor/tests/test_gold.py`
      and adds doc tests in `ingestor/tests/test_seats.py` verifying: `Gold`
      page of `docs/db/schema.drawio` contains `election_seat` with its 6
      columns and PK/FK/UK markers (while views/matviews keep no PK/FK), and
      `.agents/architecture.md`, `.agents/data-model.md`,
      `.agents/data-sources.md`, `.agents/status.md`, `docs/db/gold.md`,
      `docs/ingestor/ingesta.md`, and `ingestor/AGENTS.md` document
      `gold.election_seat`, `congress_seats.toml`, LOREG Art. 162 / census
      non-derivability, and `refresh-gold`. Refreshes `tests.md` and
      `progress/tests_election_seats.md` and hands off to `leader`.
      Covers: R4, R25, R26.

- [x] T10 — **ERD & documentation (GREEN)**: `implementer` updates
      `docs/db/schema.drawio` (`Gold` page, following `database-erd-drawio`
      style) and updates `.agents/architecture.md`, `.agents/data-model.md`,
      `.agents/data-sources.md`, `.agents/status.md`, `docs/db/gold.md`,
      `docs/ingestor/ingesta.md`, and `ingestor/AGENTS.md` until T9 is GREEN.
      Covers: R4, R25, R26.

- [x] T11 — **Final gate & traceability evidence**: `implementer` runs
      `uv run alembic upgrade head`, `uv run alembic check`,
      `uv run ingestor refresh-gold` (twice to confirm idempotency on local
      data), `uv run ruff check .`, `uv run pytest`, and `./init.sh` to GREEN,
      records commands, 2023 seat counts, unchanged test SHA baselines, and
      `R1`–`R26` traceability in `progress/impl_election_seats.md`. `leader`
      validates before launching `reviewer`.
      Covers: R1–R26.
