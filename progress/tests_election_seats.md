# Test contract — feature 22 `election_seats`

- **Feature:** `id 22` `election_seats` (epic `web-sections`), status
  `in_progress`.
- **Branch / checkout:** `feature/election-seats` in the shared checkout
  `/Users/javier/Developer/1poller`.
- **Approved spec:** `specs/022_election_seats/{requirements,design,tasks}.md`,
  approved by the human on 2026-12-03. No gate is open.
- **Scope of this handoff:** test-generator RED for tasks T1, T3, T5, T7 and T9
  (the complete test surface for R1–R26). The implementer owns production code
  and must not edit any file listed in the ownership inventory.
- **Traceability table:** `specs/022_election_seats/tests.md`.

## Deliverables

| Action | Path | Bytes | SHA-256 |
| --- | --- | --- | --- |
| create | `ingestor/tests/test_seats.py` | 33690 | `13cb7ac8ad01bc850461542abef7b8d8a46f27a502004590f31962318c1ac341` |
| create | `ingestor/tests/fixtures/seats/2023_province_votes.json` | 17346 | `85d20be8fff7b79c99c4ce17805c0ca8d10bcd365b8e7674b5fc16da139bc555` |
| modify | `ingestor/tests/test_gold.py` | — | `afb2ffcf808a44d178323c93e228ff49f1c77e9bdd8b4da02a4265d642d6844c` |
| modify | `ingestor/tests/test_web_role.py` | — | `0f304f249531894a0486a3812f87a7bd78046992cf7c510bfb517bc5e4c6c392` |
| create | `specs/022_election_seats/tests.md` | — | (traceability table) |
| create | `progress/tests_election_seats.md` | — | (this contract) |

No test, fixture or asset was deleted.

## Commands and working directory

All commands run from **`/Users/javier/Developer/1poller/ingestor`**:

```sh
uv run ruff check tests/test_seats.py tests/test_gold.py tests/test_web_role.py
uv run ruff format --check tests/test_seats.py tests/test_gold.py tests/test_web_role.py
uv run pytest tests/test_gold.py tests/test_seats.py tests/test_web_role.py -q --no-header
```

`test_gold.py` must run **before** `test_seats.py` in an ad-hoc combined run:
the session-scoped `polls_engine` fixture keeps the throwaway schemas alive
until the end of the pytest session, and `test_alembic_check_has_no_drift`
fails if those schemas exist. This is pre-existing ordering behavior, not a
feature failure; the normal `uv run pytest` collection order (alphabetical) is
fine.

## Expected RED (before implementation)

Exit code: **1**. Result of the exact command above:

```text
51 failed, 49 passed, 1 skipped in 32.11s
```

The 45 failures in `test_seats.py` are missing behavior, not test errors:

- `KeyError: 'gold.election_seat'` — the ORM model/table does not exist yet
  (`test_election_seat_metadata_*`, `test_refresh_gold_*`,
  `test_missing_election_date_warns_and_skips`, `test_ingest_*`).
- `ImportError: cannot import name ... from 'ingestor.elections'` (module
  `ingestor.elections.seats` absent) — reference loader, D'Hondt, registry,
  hermetic 2023 vector (`_seats()` raises inside each test).
- `AssertionError` for the absent migration, absent drawio container and
  absent documentation tokens.
- The one **passing** test is `test_2023_fixture_has_every_province`: it only
  validates the new fixture.
- The one **skip** is `test_live_2023_seat_vector`:
  `gold.election_seat missing (uv run alembic upgrade head)`. The live check is
  designed to skip when the local database is absent or not migrated.

The 6 failures outside `test_seats.py`:

```text
FAILED tests/test_gold.py::test_refresh_gold_concurrently_emits_concurrently
FAILED tests/test_gold.py::test_drawio_gold_page
FAILED tests/test_gold.py::test_docs_gold_contract
FAILED tests/test_gold.py::test_docs_data_model_gold
FAILED tests/test_gold.py::test_docs_ingesta_and_agents_gold
FAILED tests/test_web_role.py::test_role_has_usage_and_select_on_every_gold_view
```

Representative tracebacks (full output was captured during generation; the
persistent evidence is the summary above):

```text
tests/test_seats.py:131: KeyError: 'gold.election_seat'
  table = Base.metadata.tables["gold.election_seat"]

tests/test_gold.py:803: AssertionError: assert 0 == 1
  # refresh_gold did not invoke refresh_election_seats
  assert len(seat_calls) == 1

tests/test_gold.py::test_drawio_gold_page
  AssertionError: uq_gold_election_seat_grain   # absent from g_matviews_note

tests/test_web_role.py:124: AssertionError: assert None == 'r'
  # gold.election_seat absent; no relkind='r' relation to grant SELECT

tests/test_seats.py::test_docs_election_seat_gold_layer
  AssertionError: (('docs', 'db', 'gold.md'), 'gold.election_seat')
```

`uv run ruff check ...` and `uv run ruff format --check ...` pass on the three
test files (exit 0). No syntax or environment failure is part of this RED.

Full failed list from the recorded run:

```text
FAILED tests/test_gold.py::test_refresh_gold_concurrently_emits_concurrently
FAILED tests/test_gold.py::test_drawio_gold_page - AssertionError: uq_gold_el...
FAILED tests/test_gold.py::test_docs_gold_contract - AssertionError: election...
FAILED tests/test_gold.py::test_docs_data_model_gold - AssertionError: assert...
FAILED tests/test_gold.py::test_docs_ingesta_and_agents_gold - AssertionError...
FAILED tests/test_seats.py::test_election_seat_metadata_columns - KeyError: '...
FAILED tests/test_seats.py::test_election_seat_metadata_constraints - KeyErro...
FAILED tests/test_seats.py::test_migration_creates_gold_election_seat - Asser...
FAILED tests/test_seats.py::test_reference_file_is_packaged - ImportError: ca...
FAILED tests/test_seats.py::test_reference_file_covers_every_congress_election
FAILED tests/test_seats.py::test_reference_file_2023_allocation - ImportError...
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[missing-province]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[unknown-province]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[ceuta-not-one]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[melilla-zero]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[province-below-two]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[total-not-350]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[boolean-seat]
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_election[string-seat]
FAILED tests/test_seats.py::test_reference_file_accepts_valid_election - Impo...
FAILED tests/test_seats.py::test_reference_file_rejects_bad_date - ImportErro...
FAILED tests/test_seats.py::test_reference_file_rejects_invalid_toml - Import...
FAILED tests/test_seats.py::test_reference_file_rejects_missing_file - Import...
FAILED tests/test_seats.py::test_default_method_is_dhondt - ImportError: cann...
FAILED tests/test_seats.py::test_get_method_rejects_unknown_name - ImportErro...
FAILED tests/test_seats.py::test_register_method_adds_custom_method - ImportE...
FAILED tests/test_seats.py::test_register_method_rejects_invalid_names[] - Im...
FAILED tests/test_seats.py::test_register_method_rejects_invalid_names[   ]
FAILED tests/test_seats.py::test_register_method_rejects_invalid_names[xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx]
FAILED tests/test_seats.py::test_register_method_rejects_duplicates - ImportE...
FAILED tests/test_seats.py::test_dhondt_three_percent_boundary - ImportError:...
FAILED tests/test_seats.py::test_dhondt_blank_votes_raise_the_threshold - Imp...
FAILED tests/test_seats.py::test_dhondt_allocates_by_exact_quotient - ImportE...
FAILED tests/test_seats.py::test_dhondt_returns_only_parties_with_seats - Imp...
FAILED tests/test_seats.py::test_dhondt_quotient_tie_goes_to_more_total_votes
FAILED tests/test_seats.py::test_dhondt_equal_votes_tie_is_deterministic - Im...
FAILED tests/test_seats.py::test_dhondt_handles_empty_constituencies - Import...
FAILED tests/test_seats.py::test_2023_national_seat_totals - ImportError: can...
FAILED tests/test_seats.py::test_2023_provincial_allocations - ImportError: c...
FAILED tests/test_seats.py::test_refresh_gold_populates_election_seat - KeyEr...
FAILED tests/test_seats.py::test_refresh_gold_concurrently_populates_election_seat
FAILED tests/test_seats.py::test_refresh_gold_is_idempotent_for_seats - KeyEr...
FAILED tests/test_seats.py::test_refresh_gold_concurrently_is_idempotent_for_seats
FAILED tests/test_seats.py::test_custom_method_persists_alongside_dhondt - Im...
FAILED tests/test_seats.py::test_missing_election_date_warns_and_skips - KeyE...
FAILED tests/test_seats.py::test_ingest_populates_election_seat - ImportError...
FAILED tests/test_seats.py::test_ingest_polls_does_not_touch_election_seat - ...
FAILED tests/test_seats.py::test_drawio_gold_election_seat_page - assert 0 == 1
FAILED tests/test_seats.py::test_docs_election_seat_gold_layer - AssertionErr...
FAILED tests/test_seats.py::test_docs_election_seat_sources_and_status - Asse...
FAILED tests/test_web_role.py::test_role_has_usage_and_select_on_every_gold_view
```


## Test module: `ingestor/tests/test_seats.py`

Hermetic sections need no database, network, `refs/` or `data/raw/`. The `db`
tests use `conftest.py`'s throwaway schemas (`TEST_SCHEMAS`) exactly like
`test_gold.py`; the live test skips without a reachable/migrated local database.

### Metadata and migration (R1, R2)

- `test_election_seat_metadata_columns` — `gold.election_seat` exists in
  `Base.metadata`, schema `gold`, columns in order
  `id, election_id, party_id, province_ine_code, method, seats`; PK `id`; four
  FK columns non-null; `method` `String(30)`; `province_ine_code` `String(2)`;
  `seats`/`election_id`/`party_id` `Integer`; no `info["view"]` /
  `info["matview"]`.
- `test_election_seat_metadata_constraints` — `uq_gold_election_seat_grain` on
  `(election_id, method, province_ine_code, party_id)`,
  `ix_gold_election_seat_election_method_party` on
  `(election_id, method, party_id)`, check `election_seat_seats_positive`
  containing `seats > 0`, and FKs to `silver.election.id`,
  `silver.party.id`, `silver.province.ine_code`.
- `test_migration_creates_gold_election_seat` — exactly one
  `*_gold_election_seat.py` migration; `down_revision = "9620ac451df5"`;
  `create_table("election_seat", ..., schema="gold")`; grant matching
  `GRANT SELECT ON gold.election_seat TO votoscope_web` (case-insensitive);
  unique/index/check names; `drop_table("election_seat")` in downgrade.

### Reference data (R7, R8, R9, R10)

- `test_reference_file_is_packaged` — `CONGRESS_SEATS_PATH` exists and is
  `congress_seats.toml`.
- `test_reference_file_covers_every_congress_election` — exactly the 13 dates
  `1986-06-22 … 2023-07-23`; each has exactly codes `"01" … "52"`; `"51" == 1`;
  `"52" == 1`; every other province `>= 2`; sum `350`.
- `test_reference_file_2023_allocation` — `28: 37`, `08: 32`, `42: 2`,
  `51: 1`, `52: 1`.
- `test_reference_file_accepts_valid_election` — a crafted 52-province file
  summing 350 loads.
- `test_reference_file_rejects_invalid_election[*]` — missing province,
  unknown code `"53"`, Ceuta `2`, Melilla `0`, province `1`, total `351`,
  boolean `true`, string `"250"` all raise `IngestError`.
- `test_reference_file_rejects_bad_date` — key `"2023-13-01"` raises
  `IngestError`.
- `test_reference_file_rejects_invalid_toml` — malformed TOML raises
  `IngestError`.
- `test_reference_file_rejects_missing_file` — absent path raises
  `IngestError`.

### Registry and exact D'Hondt (R11–R16)

- `test_default_method_is_dhondt` — `DEFAULT_METHOD == "dhondt"`,
  `registered_methods()[0] == "dhondt"`, `get_method("dhondt")` callable.
- `test_get_method_rejects_unknown_name` — unknown name raises `IngestError`
  naming it.
- `test_register_method_adds_custom_method` — monkeypatches
  `seats._METHODS` to a copy, registers `custom-test`, `get_method` returns the
  same callable and `registered_methods()` contains it.
- `test_register_method_rejects_invalid_names[""]`, `["   "]`,
  `["x"*31]` — `IngestError`.
- `test_register_method_rejects_duplicates` — re-registering `dhondt` raises
  `IngestError`.
- `test_dhondt_three_percent_boundary` — `{"a": 299}` over 10,000 → `{}`;
  `{"a": 300}` → `{"a": 1}`.
- `test_dhondt_blank_votes_raise_the_threshold` — `300/10,000` included,
  `300/10,001` excluded (blank votes are inside `valid_votes`).
- `test_dhondt_allocates_by_exact_quotient` — `{"a": 120, "b": 60}`, 4 seats →
  `{"a": 3, "b": 1}` (the 60 tie goes to `a` by total votes).
- `test_dhondt_returns_only_parties_with_seats` — zero-seat parties absent.
- `test_dhondt_quotient_tie_goes_to_more_total_votes` —
  `{"a": 50, "b": 100}`, 2 seats → `{"b": 2}`.
- `test_dhondt_equal_votes_tie_is_deterministic` — equal votes and quotient:
  lowest key wins (`a` over `b`, `y` over `z`), independent of dict order.
- `test_dhondt_handles_empty_constituencies` — empty mapping, 0 seats and all
  parties below threshold return `{}`.

### Hermetic 2023 vector (R18, R19, R24)

- `test_2023_fixture_has_every_province` — 52 provinces, integer blank votes,
  positive integer votes.
- `_allocate_2023()` helper loads `congress_seats.toml` and the fixture, runs
  `allocate_dhondt` per province with `valid = sum(party votes) + blanks`.
- `test_2023_national_seat_totals` — exact dict:
  `pp 137, psoe 121, vox 33, sumar 31, erc 7, jxcat-junts 7, eh-bildu 6,
  eaj-pnv 5, cca 1, bng 1, u-p-n 1`; total 350.
- `test_2023_provincial_allocations` — Madrid `28` 37
  (`pp 16, psoe 10, sumar 6, vox 5`), Barcelona `08` 32
  (`psoe 13, sumar 5, pp 5, erc 4, jxcat-junts 3, vox 2`), Soria `42`
  (`pp 1, psoe 1`), Ceuta `51` (`pp 1`), Melilla `52` (`pp 1`).

### Gold persistence and refresh (R1, R14, R16, R17, R20–R23)

Helpers (all use the `db` fixture and schema translation):

- `_ensure_geography(session, province)` — CCAA/province/municipality/polling
  station for `28` (CCAA `13`) or `08` (CCAA `09`), get-or-create.
- `_seed_election(db, date, votes, province="28", blank_votes=0)` — election
  `type="congress"`, parties/candidacies (codes `01`, `02`, …), one
  `silver.turnout` and one `silver.vote` per party; returns `election` id and
  slug→`party_id` map.
- `_seat_rows(db, election_id=None)` — select from the translated
  `gold.election_seat` table and return dict rows.

Tests:

- `test_refresh_gold_populates_election_seat` — 2023 Madrid with `pp 1000` and
  `psoe 1000` (exact tie) → exactly 2 rows, `method='dhondt'`, province `28`,
  `pp 19`, `psoe 18`, total 37.
- `test_refresh_gold_concurrently_populates_election_seat` — same via
  `refresh_gold(..., concurrently=True)`.
- `test_refresh_gold_is_idempotent_for_seats` — two plain runs return identical
  rows (2 rows, no duplicates).
- `test_refresh_gold_concurrently_is_idempotent_for_seats` — two concurrent
  runs return identical rows.
- `test_custom_method_persists_alongside_dhondt` — monkeypatches `_METHODS`,
  registers `custom-test`; calls
  `refresh_election_seats(db, methods=("dhondt", "custom-test"),
  seats_by_election={date(2023,7,23): {"28": 37}}, gold_schema=TEST_SCHEMAS["gold"])`;
  both methods persist; a second call with `methods=("dhondt",)` keeps the
  custom rows byte-identical and does not duplicate `dhondt` rows.
- `test_missing_election_date_warns_and_skips` — known `2023-07-23` plus a
  synthetic Congress election `2027-01-01`; `refresh_gold` logs a `WARNING`
  whose message contains `2027-01-01`, creates no seat rows for the unknown
  election, keeps the known rows, and still refreshes `gold.election_summary`
  for both elections.
- `test_ingest_populates_election_seat` — seeds geography `04`, points the CLI
  at the test factory, and monkeypatches `cli.refresh_gold` to the real
  `refresh_gold(..., gold_schema=TEST_SCHEMAS["gold"])`. The `02200806`
  `party_reload` fixture carries a synthetic `2008-06-15` date absent from
  `congress_seats.toml`, so the test stubs only
  `seats.load_congress_seats` to return `{2008-06-15: {"04": 6}}`; the real
  ingest → `refresh_gold` → `gold.election_seat` chain then persists
  `method='dhondt'` rows for province `04` summing to 6.
- `test_ingest_polls_does_not_touch_election_seat` — inserts one sentinel row
  (`method='sentinel'`, 7 seats), runs the `ingest-polls` CLI with
  `fixtures/wikipedia_polls/load_small.wikitext`, asserts `refresh_gold` is not
  called and the sentinel row is untouched.
- `test_live_2023_seat_vector` — skips if Postgres, the table or the 2023
  election is missing; otherwise asserts the exact national and provincial
  2023 vectors and that every loaded Congress election whose date is in
  `congress_seats.toml` sums to 350.

## Updates to existing test files

### `ingestor/tests/test_gold.py`

- `test_refresh_gold_concurrently_emits_concurrently(monkeypatch)` —
  monkeypatches `gold.refresh_election_seats` (with `raising=False`) and asserts
  it is invoked once with the same session factory and `gold_schema="gold"`,
  while the existing concurrent/autocommit assertions stay unchanged.
  **Implementation requirement:** `gold.py` must expose
  `refresh_election_seats` as a module attribute (a normal
  `from ingestor.elections.seats import refresh_election_seats` import) so the
  monkeypatch sees the call.
- `test_drawio_gold_page` — now also asserts the `election_seat` table
  container has the six columns and PK/FK/UK `partialRectangle` markers; the
  no-constraint check is scoped to the six view/matview containers (not the
  whole page); `g_matviews_note` must mention `election_seat`,
  `uq_gold_election_seat_grain` and
  `ix_gold_election_seat_election_method_party`.
- `test_docs_gold_contract` — additionally requires `election_seat` and
  `congress_seats.toml` in `docs/db/gold.md`, and `dhondt` (case-insensitive).
- `test_docs_data_model_gold` — additionally requires `gold.election_seat`,
  `congress_seats.toml` and `dhondt` inside the v2 section.
- `test_docs_ingesta_and_agents_gold` — additionally requires
  `election_seat`, `congress_seats.toml`, `seats.py` in
  `docs/ingestor/ingesta.md`; `elections/seats.py`, `congress_seats.toml`,
  `gold.election_seat` in `ingestor/AGENTS.md`; `gold.election_seat` in
  `.agents/status.md`; and accepts either `gold (matviews y vistas)` or
  `gold (tablas, matviews y vistas)` in `.agents/architecture.md`, plus
  `gold.election_seat` there.

### `ingestor/tests/test_web_role.py`

- `test_role_has_usage_and_select_on_every_gold_view` — the “every gold
  relation has SELECT” query now uses `relkind IN ('r', 'v', 'm')`; it
  explicitly requires `gold.election_seat` to exist with `relkind = 'r'` and
  `SELECT` for `votoscope_web`.
- `test_role_cannot_write_or_create_in_gold` — the no-write query now uses
  `relkind IN ('r', 'v', 'm')`, so `gold.election_seat` is included.

## Fixture: `ingestor/tests/fixtures/seats/2023_province_votes.json`

- Shape: `{ "01" … "52": { "blank_votes": int, "votes": {party_key: int} } }`.
- Extracted from the official local files in `refs/congreso/02202307/`:
  - `07022307.DAT` (file 07, province totals, district `9`): blank votes
    (positions 126–133) and provincial seats (150–155) used to verify the
    extraction.
  - `08022307.DAT` (file 08, province candidacy results, district `9`): party
    votes (positions 21–28).
  - `03022307.DAT` (file 03): candidacy acronyms, used to build readable keys.
- 52 provinces, 550 positive vote rows, 24,487,414 candidature votes and
  200,673 blank votes.
- Party keys: canonical slugs for the eleven seat-winning parties
  (`pp`, `psoe`, `vox`, `sumar`, `erc`, `jxcat-junts`, `eh-bildu`, `eaj-pnv`,
  `cca`, `bng`, `u-p-n`), including every regional Sumar/PSOE/PP candidacy
  under the same slug; other parties use `<acronym>-<six-digit code>` so two
  different candidacies with the same acronym never merge.
- Independent verification during generation: exact D'Hondt over this fixture
  plus `congress_seats.toml` reproduces the official `08022307.DAT` seat column
  in all 52 provinces with **0 discrepancies** (350 seats total), and the
  national totals match R18/R19 exactly.

## R mapping (summary; full table in `specs/022_election_seats/tests.md`)

| Requirement | Tests |
| --- | --- |
| R1 | `test_election_seat_metadata_columns`, `test_election_seat_metadata_constraints`, `test_refresh_gold_populates_election_seat` |
| R2 | `test_migration_creates_gold_election_seat` |
| R3 | `test_alembic_check_has_no_drift` (existing `test_gold.py`) |
| R4 | `test_drawio_gold_election_seat_page`, `test_drawio_gold_page` |
| R5, R6 | `test_role_has_usage_and_select_on_every_gold_view`, `test_role_cannot_write_or_create_in_gold` |
| R7, R8 | `test_reference_file_is_packaged`, `test_reference_file_covers_every_congress_election`, `test_reference_file_accepts_valid_election` |
| R9 | `test_reference_file_rejects_*` |
| R10 | `test_reference_file_2023_allocation` |
| R11, R12 | `test_default_method_is_dhondt`, `test_get_method_rejects_unknown_name`, `test_register_method_*` |
| R13, R14 | `test_dhondt_three_percent_boundary`, `test_dhondt_blank_votes_raise_the_threshold`, `test_dhondt_allocates_by_exact_quotient`, `test_dhondt_returns_only_parties_with_seats`, `test_dhondt_handles_empty_constituencies` |
| R15, R16 | `test_dhondt_quotient_tie_goes_to_more_total_votes`, `test_dhondt_equal_votes_tie_is_deterministic`, `test_refresh_gold_populates_election_seat` |
| R17 | `test_custom_method_persists_alongside_dhondt` |
| R18, R19 | `test_2023_national_seat_totals`, `test_2023_provincial_allocations`, `test_live_2023_seat_vector` |
| R20–R23 | `test_refresh_gold_*`, `test_custom_method_persists_alongside_dhondt`, `test_missing_election_date_warns_and_skips`, `test_ingest_populates_election_seat`, `test_ingest_polls_does_not_touch_election_seat`, `test_refresh_gold_concurrently_emits_concurrently` |
| R24 | `test_2023_fixture_has_every_province`, `test_2023_*`, live check skips hermetically |
| R25 | `test_docs_election_seat_gold_layer`, `test_docs_gold_contract`, `test_docs_data_model_gold` |
| R26 | `test_docs_election_seat_sources_and_status`, `test_docs_ingesta_and_agents_gold` |

## Implementation notes that the tests rely on

These are the spec-approved surfaces; do not “fix” the tests by changing them.

- New module `ingestor/src/ingestor/elections/seats.py` exporting
  `CONGRESS_SEATS_PATH`, `DEFAULT_METHOD`, `ALL_PROVINCE_CODES`,
  `load_congress_seats(path=...)`, `allocate_dhondt`, `register_method`,
  `get_method`, `registered_methods`, `refresh_election_seats`, and a private
  `_METHODS` dict initialized with `{"dhondt": allocate_dhondt}`.
- `load_congress_seats` accepts a `Path` (positional in the tests) and raises
  `IngestError` for unreadable/invalid files and invariant violations.
- `allocate_dhondt` returns only parties with `seats > 0`, uses exact integer /
  `Fraction` arithmetic, and breaks equal quotient+votes ties by lowest key.
- `register_method` rejects names that are empty/whitespace, longer than 30
  characters, or already registered, with `IngestError`.
- `refresh_election_seats(session_factory, *, methods=(DEFAULT_METHOD,),
  seats_by_election=None, gold_schema="gold")` must accept those keywords and
  delete/reinsert only the requested methods in one transaction. It must call
  the module-level `load_congress_seats()` (no direct inline TOML read) and
  look up `DEFAULT_METHOD`/the registry at call time, so the tests can stub the
  reference loader and the registry.
- `gold.refresh_gold` must call `gold.refresh_election_seats(...)` (module-level
  import) with `gold_schema=gold_schema`.
- Missing election dates log a `WARNING` whose message contains the ISO date
  (`2027-01-01` in the test).
- Migration file must be named `*_gold_election_seat.py`, revise
  `9620ac451df5`, include the explicit `GRANT SELECT ... votoscope_web`, and
  drop the index/table in `downgrade()`.
- The drawio `Gold` page must contain the `election_seat` table container with
  PK/FK/UK `partialRectangle` markers and the note must mention the new
  unique/index names.
- Documentation tokens asserted: see the two docs tests and the updated
  `test_gold.py` assertions above.

## Ownership inventory (baseline after generation)

All files under `ingestor/tests/` (excluding `__pycache__`), SHA-256 of the
bytes after the final formatting pass. `A` = added in this feature, `M` =
modified, `-` = unchanged. The only additions/modifications are the four
deliverables above; every other row is a baseline proving the implementer
must not rewrite existing tests or fixtures.

```text
A  85d20be8fff7b79c99c4ce17805c0ca8d10bcd365b8e7674b5fc16da139bc555  ingestor/tests/fixtures/seats/2023_province_votes.json
M  afb2ffcf808a44d178323c93e228ff49f1c77e9bdd8b4da02a4265d642d6844c  ingestor/tests/test_gold.py
A  13cb7ac8ad01bc850461542abef7b8d8a46f27a502004590f31962318c1ac341  ingestor/tests/test_seats.py
M  0f304f249531894a0486a3812f87a7bd78046992cf7c510bfb517bc5e4c6c392  ingestor/tests/test_web_role.py
-  b3931a0a72fb5e9fcf5c534292d2803b82449b7f640a7dca87a94d2d4e832100  ingestor/tests/conftest.py
-  6261f20084240fd983e353808e234b409cfb7cc94dd120120cf8fc695ebccb92  ingestor/tests/fixtures/02202307/02022307.DAT
-  34ba14f8e41d8e85c30e2b3d33c0e23a07f4e164b23940b7baf8ccb5e6445e14  ingestor/tests/fixtures/02202307/03022307.DAT
-  caa3fd25af0b0ada9313996bbb2fdcf36bc5ffb4a1f209c27646b42de430ac1b  ingestor/tests/fixtures/02202307/05022307.DAT
-  7340585f4000ac94a54633aa14f6482e3f66948ad683723002fb2206dc259163  ingestor/tests/fixtures/02202307/09022307.DAT
-  c4acbb5efa8823225024ca0c062544562b9b0e3934885464d65b10a9828451d6  ingestor/tests/fixtures/02202307/10022307.DAT
-  1f0e8c25748002f7a9e17af5ac352507150426de8e12d229b941fe1baab96c31  ingestor/tests/fixtures/party_catalog/brands_2023.txt
-  243d4997423835183997ebcb4034f92155e8df42e3de7b95805cc93d3cf7c2f0  ingestor/tests/fixtures/party_reload/02200806/02020806.DAT
-  e84934d2818deb74703e0b532fc224298583cf42891705e909616e8ad416cd0f  ingestor/tests/fixtures/party_reload/02200806/03020806.DAT
-  7b2e8f10ff224ebefe225bcfb8fbf2bc1f1235dfa9583c1e5783f7a4526b0e29  ingestor/tests/fixtures/party_reload/02200806/09020806.DAT
-  6e8fe98841b25e9c50557c364983e193e026a61041dae98fc5b581c7270b2645  ingestor/tests/fixtures/party_reload/02200806/10020806.DAT
-  3d4b07e0360fa07c6dc8b8794ec684515b98918cc275a03dadea9be8f0d538a9  ingestor/tests/fixtures/party_reload/02201905/02021905.DAT
-  cbe5e07374b4434b6d706d1e0ef9d24ec0639dfbc91156eb432bd88011116820  ingestor/tests/fixtures/party_reload/02201905/03021905.DAT
-  bd9d0a01e4e91c0d684f70554c168dfb20ea7e57bf98674cd4ebb7f16cf1d07b  ingestor/tests/fixtures/party_reload/02201905/09021905.DAT
-  0446b87d38143cc8eeccc1b1dcf95cefbaf2e63fd93b5d9bcd001efa779b56b1  ingestor/tests/fixtures/party_reload/02201905/10021905.DAT
-  38eab7b2c909974cc54b230161b4386b3f19ff70f49c794be2e8f1369109b0cd  ingestor/tests/fixtures/party_reload/02202601/02022601.DAT
-  e6023a7be926cfd84d8d37b2a2020ed05b27f79af92d5d788af4f87299a8aad1  ingestor/tests/fixtures/party_reload/02202601/03022601.DAT
-  d38af4b46ee60110aca672789e1e58f39e7aee5dcbbf4e9521437e96375cdba2  ingestor/tests/fixtures/party_reload/02202601/09022601.DAT
-  3c3cdf591cd716137f06b0b0676d95e5f0e49751d716e64521c033d5dcbb038b  ingestor/tests/fixtures/party_reload/02202601/10022601.DAT
-  40ffa5091701e87be2d9276978f26ea8c67ee9ff55cf4574855a9890355946d3  ingestor/tests/fixtures/wikipedia_polls/api_missing.json
-  423e50159c560226b6dd20fe6c8b63762173ff78ed17ddc70ff5521071a0d5c3  ingestor/tests/fixtures/wikipedia_polls/api_revision.json
-  c9bbdfef8c07ea0b916ce7a1a0eb87fedc95654bbfd87ed491c6de5ded247ae4  ingestor/tests/fixtures/wikipedia_polls/load_other.wikitext
-  9266d4b2c6c7e5abfede035039ee08c4b2cc4fb254b61ca57910493994093f32  ingestor/tests/fixtures/wikipedia_polls/load_small.wikitext
-  2111316aa9f0278f25c9a7481040afe0fa0a1240e4bef6e244222587ae304373  ingestor/tests/fixtures/wikipedia_polls/real_2023_tail.wikitext
-  0fd0c08bfec9aa38f7d3b73888b49a30015c6e58c37a22b17a4d178f9380b90b  ingestor/tests/fixtures/wikipedia_polls/real_2026_head.wikitext
-  83187f0812fda7fb07a25c0884d8289f076538348a2dc657ea41f32c49530877  ingestor/tests/fixtures/wikipedia_polls/synthetic_cells.wikitext
-  a6815c7952a4e0c090c5ba4f7546fe8a9c33273ee0f4b51d3c77e03ffbaaee5c  ingestor/tests/fixtures/wikipedia_polls/synthetic_colspan.wikitext
-  adb91b21eeb509d12dd956532d8498903667763c965686e02237da88f2d09ab1  ingestor/tests/fixtures/wikipedia_polls/synthetic_columns.wikitext
-  7e29ecd8b9296a35172220c82a39445e08f39de5c8f95fc8836a29b84bb4d443  ingestor/tests/fixtures/wikipedia_polls/synthetic_dates.wikitext
-  4fe8d688fb46923c48f19c3e064441869c9381282d889fdc7f8a74182764b3e6  ingestor/tests/fixtures/wikipedia_polls/synthetic_out_of_scope.wikitext
-  75287bef3413b913a912426a5196eb39ab43210d79bdc9b5d038757b90e6315f  ingestor/tests/test_close_minor.py
-  9740bb86732d955ea3123f06700ae1e279e5839030c8e96b1bb315f90541b39b  ingestor/tests/test_parsers.py
-  a2ca6061e595d9e22c5d670f4635ef08399ef50858a2364b88b03f815b853cf4  ingestor/tests/test_parties.py
-  6f5d2870189768c9613a966bf5a64802d738ede2772d6a92204a3ee58601fd78  ingestor/tests/test_party_polls.py
-  c03ec476ce1e383c806ffdbb526b5332ea0fda4d9a5792359b9f1d4601d48b9a  ingestor/tests/test_party_reload.py
-  747e8e958ad175a40eb483c399d67a25ca053a3c9a061e4aacd4cd77d0102753  ingestor/tests/test_polls_fetch.py
-  b0b17dfa7c828e19da6b09f99ecfb826ff87adeaa61d9d4752ede6439518331b  ingestor/tests/test_polls_load.py
-  dceb1c76d7a97c035a78378d4d16bfc0a9e0a9b301257cdca1fe9c12dd4a91ba  ingestor/tests/test_polls_model.py
-  65cdb0d1ca6db38dba05becf08eec03eccdbbcc890dac08a6feec71f053f8d0c  ingestor/tests/test_polls_run.py
-  a954008976561e6b0f19270368df4489b8671583737650889fb8c1a1784037b7  ingestor/tests/test_polls_schedule.py
-  5550a55ee3f425b7bf33551fcfeb6304aab5bd43fef45d6e4a95bb9486483dbc  ingestor/tests/test_rules.py
-  3a8cb9e6649bd40eb3cf9c91413c86afe124b41f9ed0b8772e05b5605ff927cc  ingestor/tests/test_wikipedia_polls.py
-  820c23b6c5902f7462ee92427e734183fa1661504887d46ce32e1300bf60f5d0  ingestor/tests/test_wikitext.py
```

No test file under `web/` is in scope: features 23 and 24 consume
`gold.election_seat` next and own their tests.
