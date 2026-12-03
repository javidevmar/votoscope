# Design — `election_seats`

Feature `id 22` of [`feature_list.json`](../../feature_list.json) (epic
`web-sections`). Scope: calculate Congreso de los Diputados seats per province
in the Python ingestor using D'Hondt behind an extensible method registry,
persist them in `gold.election_seat`, version the official provincial seat
allocations in `ingestor/src/ingestor/data/congress_seats.toml`, integrate
idempotent refresh with `ingest` and `refresh-gold`, keep `models.py` ↔ Alembic
migration ↔ ERD (`docs/db/schema.drawio`) synchronized, and update project docs.

## Slice

- **Entry point:** `uv run ingestor refresh-gold [--concurrently]` and
  `uv run ingestor ingest <path>` (when at least one election is `processed`).
  Observable result: rows in `gold.election_seat` keyed by
  `(election_id, method, province_ine_code, party_id)` with `method = 'dhondt'`
  and `seats > 0`, readable by `votoscope_web`.
- **Layers:** CLI (`commands/gold.py`, `commands/elections.py`) → gold refresh
  orchestrator (`gold.py`) → seat allocator, registry & reference loader
  (`elections/seats.py`, `data/congress_seats.toml`) → silver read & gold table
  persistence (`models.ElectionSeat`, PostgreSQL `gold.election_seat`) →
  read-only web role & contract (`votoscope_web`, `docs/db/gold.md`).
- **Demo:** against the local PostgreSQL database with the 13 Congress elections
  loaded:
  ```sh
  cd ingestor
  uv run alembic upgrade head
  uv run alembic check
  uv run ingestor refresh-gold
  uv run ingestor refresh-gold   # idempotent second run
  ```
  followed by SQL checks on `gold.election_seat`:
  ```sql
  -- 2023 national totals (sum of provinces = 350: PP 137, PSOE 121, VOX 33, Sumar 31, ERC 7, Junts 7, EH Bildu 6, rest 8)
  SELECT p.slug, sum(s.seats) AS seats
    FROM gold.election_seat s
    JOIN silver.election e ON e.id = s.election_id
    JOIN silver.party p ON p.id = s.party_id
   WHERE e.type = 'congress' AND e.date = '2023-07-23' AND s.method = 'dhondt'
   GROUP BY p.slug
   ORDER BY seats DESC, p.slug;

  -- 2023 provincial spot checks (Madrid 37, Barcelona 32, Soria 2, Ceuta 1, Melilla 1)
  SELECT s.province_ine_code, sum(s.seats) AS seats
    FROM gold.election_seat s
    JOIN silver.election e ON e.id = s.election_id
   WHERE e.type = 'congress' AND e.date = '2023-07-23' AND s.method = 'dhondt'
     AND s.province_ine_code IN ('28', '08', '42', '51', '52')
   GROUP BY s.province_ine_code
   ORDER BY s.province_ine_code;
  ```
- **Enabler:** `no`. This is a complete, demoable vertical slice from CLI entry
  point through domain calculation and reference data to persisted PostgreSQL
  `gold` output and verified read-only contract; features 23 (`web_elections`)
  and 24 (`web_election_territory`) consume `gold.election_seat` next.

## Observed state (2026-12-03)

- **Alembic head:** `9620ac451df5` (`bronze poll snapshots`). Chain:
  `2a1c9e836128` → `06a250c36252` → `368c5831061d` → `bcd8a7409aec` →
  `9f3c2a1b7d40` → `0fa48964369e` → `bd22327c1d90` → `9620ac451df5`.
- **`gold` schema today:** four materialized views (`election_summary`,
  `result_by_area`, `result_by_station`, `station_turnout`, marked
  `info={"matview": True}`) and two plain views (`poll_flat`, `poll_trend`,
  marked `info={"view": True}`). `alembic/env.py`'s `include_object` skips
  tables with `info["view"]` or `info["matview"]`; ordinary `Base` models in
  `gold` are managed by Alembic autogenerate and `alembic check` automatically.
- **Test harness (`ingestor/tests/conftest.py`):** translates
  `bronze`/`silver`/`gold` to `polls_test_bronze`/`polls_test_silver`/
  `polls_test_gold`. `BASE_TABLES` selects every table in
  `Base.metadata.sorted_tables` without `info["view"]` or `info["matview"]`,
  creates them via `create_all`, and clears them in reverse topological order
  before each test. Adding `ElectionSeat(Base)` in `gold` integrates with
  `conftest.py` automatically.
- **Web read-only role (`9f3c2a1b7d40`):** `votoscope_web` has `USAGE` on
  `gold`, `SELECT` on existing relations, and `ALTER DEFAULT PRIVILEGES IN
  SCHEMA gold GRANT SELECT ON TABLES TO votoscope_web`, with zero access to
  `silver`/`bronze` and zero write privileges in `gold`.
- **Empirical verification of all 13 loaded Congress elections (1986–2023):**
  every official Ministerio del Interior infoelectoral `0702aamm.DAT` file in
  `refs/congreso/` (columns 150–155, *Número de «Escaños» a distribuir*)
  contains all 52 INE province codes (`01`–`52`), sums to exactly `350` seats,
  assigns Ceuta (`51`) = `1`, Melilla (`52`) = `1`, and every other province ≥
  `2`. Running exact-arithmetic D'Hondt (3% threshold over `candidature_votes +
  blank_votes`, LOREG Art. 163.1.d tie-breaker) on `silver.vote` +
  `silver.turnout` against these allocations matches Ministerio del Interior's
  official per-province outcomes (`0802aamm.DAT`) with **0 discrepancies across
  all 13 elections (676 province-elections, 4,550 seats)**.
  - Verified 2023-07-23 national totals: `pp: 137`, `psoe: 121`, `vox: 33`,
    `sumar: 31`, `erc: 7`, `jxcat-junts: 7`, `eh-bildu: 6`, `eaj-pnv: 5`,
    `cca: 1`, `bng: 1`, `u-p-n: 1` (rest = 8; total = 350).
  - Verified 2023-07-23 provincial spot checks:
    - Madrid (`28`): 37 (`pp 16, psoe 10, sumar 6, vox 5`)
    - Barcelona (`08`): 32 (`psoe 13, sumar 5, pp 5, erc 4, jxcat-junts 3, vox 2`)
    - Soria (`42`): 2 (`pp 1, psoe 1`)
    - Ceuta (`51`): 1 (`pp 1`)
    - Melilla (`52`): 1 (`pp 1`)

## Files

| Action | File | What changes |
| --- | --- | --- |
| modify | `ingestor/src/ingestor/models.py` | Add `ElectionSeat(Base)` ORM model in `schema="gold"` with PK, FKs, `uq_gold_election_seat_grain`, `ix_gold_election_seat_election_method_party`, and `CHECK (seats > 0)`. |
| create | `ingestor/src/ingestor/data/congress_seats.toml` | Versioned official provincial seat allocations for all 13 Congress elections (`1986-06-22`–`2023-07-23`), sourced from Ministerio del Interior `0702aamm.DAT` / BOE Real Decreto de convocatoria. |
| create | `ingestor/src/ingestor/elections/seats.py` | Reference loader & validator (`load_congress_seats`), exact D'Hondt allocator (`allocate_dhondt`), extensible method registry (`register_method`, `get_method`, `registered_methods`), and transactional DB refresh (`refresh_election_seats`). |
| modify | `ingestor/src/ingestor/gold.py` | Call `refresh_election_seats()` inside `refresh_gold()` after refreshing the four materialized views (and `ANALYZE {gold_schema}.election_seat`). |
| modify | `ingestor/src/ingestor/commands/gold.py` | Update CLI help text / docstring to reflect refreshing gold matviews and computed `election_seat` table (signature unchanged). |
| create | `ingestor/alembic/versions/<rev>_gold_election_seat.py` | Autogenerated + reviewed migration revising `9620ac451df5`: creates `gold.election_seat`, constraints/indexes, and explicit `GRANT SELECT ON gold.election_seat TO votoscope_web`. |
| modify | `docs/db/schema.drawio` | Add `election_seat` table container (with PK/FK/UK markers) to the `Gold` page and update `g_title` / `g_matviews_note`. |
| modify | `.agents/architecture.md` | Document `gold.election_seat` table alongside matviews and views in the Gold layer and its refresh via `ingest` / `refresh-gold`. |
| modify | `.agents/data-model.md` | Document `gold.election_seat` schema/constraints/indexes and `congress_seats.toml` reference data. |
| modify | `.agents/data-sources.md` | Document official provincial seat reference source (`0702aamm.DAT` cols 150–155 / BOE Real Decreto, LOREG Art. 162) and why electoral census cannot derive it (Barcelona 30 vs 32). |
| modify | `docs/db/gold.md` | Add `election_seat` to Relations, Indexes, Refresh, Web contract (national/CCAA/provincial seats), and Semantics. |
| modify | `docs/ingestor/ingesta.md` | Update `refresh-gold`, `ingest`, and `Esquema gold` sections to include `gold.election_seat` and `congress_seats.toml`. |
| modify | `ingestor/AGENTS.md` | List `elections/seats.py`, `data/congress_seats.toml`, the new migration, and `gold.election_seat`. |
| modify | `.agents/status.md` | Record the new migration and feature 22 completion state. |
| create | `ingestor/tests/fixtures/seats/2023_province_votes.json` | Hermetic 2023-07-23 provincial vote & blank-vote totals (52 provinces, written by `test-generator`) for CI-safe 2023 verification. |
| create | `ingestor/tests/test_seats.py` | Unit, metadata, migration, hermetic 2023 vector, synthetic threshold/tie, registry extensibility, throwaway-schema refresh/idempotency, live 2023 DB check, and doc tests (written by `test-generator`). |
| modify | `ingestor/tests/test_gold.py` | Update `test_refresh_gold_concurrently_emits_concurrently`, `test_drawio_gold_page`, and doc assertions for `election_seat` (written by `test-generator`). |
| modify | `ingestor/tests/test_web_role.py` | Extend `gold` SELECT and no-write checks from `relkind IN ('v', 'm')` to `relkind IN ('r', 'v', 'm')` to cover `gold.election_seat` (written by `test-generator`). |

**Unchanged:** `web/`, `ingestor/pyproject.toml` (no new dependencies — stdlib
`tomllib` and `fractions` suffice), `ingestor/src/ingestor/polls/`,
`ingestor/src/ingestor/elections/loaders/silver.py`,
`ingestor/src/ingestor/elections/parsers/`, `ingestor/alembic/env.py`.

## New signatures

### `ingestor/src/ingestor/models.py`

```python
class ElectionSeat(Base):
    """Seats allocated to one party in one province for an election and method."""

    __tablename__ = "election_seat"
    __table_args__: ClassVar[TableArgs] = (
        UniqueConstraint(
            "election_id",
            "method",
            "province_ine_code",
            "party_id",
            name="uq_gold_election_seat_grain",
        ),
        Index(
            "ix_gold_election_seat_election_method_party",
            "election_id",
            "method",
            "party_id",
        ),
        CheckConstraint("seats > 0", name="election_seat_seats_positive"),
        {"schema": "gold"},
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    election_id: Mapped[int] = mapped_column(ForeignKey("silver.election.id"))
    party_id: Mapped[int] = mapped_column(ForeignKey("silver.party.id"))
    province_ine_code: Mapped[str] = mapped_column(
        String(2), ForeignKey("silver.province.ine_code")
    )
    method: Mapped[str] = mapped_column(String(30))
    seats: Mapped[int]
```

### `ingestor/src/ingestor/elections/seats.py`

```python
CONGRESS_SEATS_PATH: Path = Path(__file__).parents[1] / "data" / "congress_seats.toml"
CONGRESS_TOTAL_SEATS = 350
CONGRESS_THRESHOLD_NUM = 3
CONGRESS_THRESHOLD_DEN = 100
DEFAULT_METHOD = "dhondt"
SINGLE_SEAT_PROVINCES: frozenset[str] = frozenset({"51", "52"})
ALL_PROVINCE_CODES: frozenset[str] = frozenset(f"{code:02d}" for code in range(1, 53))

class SeatAllocator(Protocol):
    def __call__(
        self,
        votes_by_party: Mapping[K, int],
        valid_votes: int,
        total_seats: int,
    ) -> dict[K, int]: ...

def load_congress_seats(
    path: Path = CONGRESS_SEATS_PATH,
) -> dict[date, dict[str, int]]: ...

def allocate_dhondt(
    votes_by_party: Mapping[K, int],
    valid_votes: int,
    total_seats: int,
) -> dict[K, int]: ...

def register_method(name: str, allocator: SeatAllocator) -> None: ...

def get_method(name: str) -> SeatAllocator: ...

def registered_methods() -> tuple[str, ...]: ...

def refresh_election_seats(
    session_factory: sessionmaker,
    *,
    methods: Sequence[str] = (DEFAULT_METHOD,),
    seats_by_election: Mapping[date, Mapping[str, int]] | None = None,
    gold_schema: str = "gold",
) -> int: ...
```

### `ingestor/src/ingestor/gold.py`

- `refresh_gold(session_factory: sessionmaker, concurrently: bool = False, gold_schema: str = "gold") -> None`
  keeps its existing public signature and now calls
  `refresh_election_seats(session_factory, gold_schema=gold_schema)` after
  refreshing the four materialized views.

### Exceptions

- No new exception classes: reuse `ingestor.errors.IngestError` for invalid or
  unreadable `congress_seats.toml`, invalid reference invariants, unknown seat
  allocation methods in `get_method()`, and invalid/duplicate method names in
  `register_method()`.

## Data model

All three sources of truth stay synchronized (verified by `uv run alembic check`):

1. **Models (`ingestor/src/ingestor/models.py`):** `ElectionSeat(Base)` in
   `schema="gold"` with `id` PK, FKs to `silver.election.id`, `silver.party.id`,
   `silver.province.ine_code`, `method VARCHAR(30) NOT NULL`,
   `seats INTEGER NOT NULL`, `uq_gold_election_seat_grain` on
   `(election_id, method, province_ine_code, party_id)`,
   `ix_gold_election_seat_election_method_party` on
   `(election_id, method, party_id)`, and `CHECK (seats > 0)`. Because it has
   no `info["view"]` or `info["matview"]` flag, Alembic tracks it directly.
2. **Migration (`ingestor/alembic/versions/<rev>_gold_election_seat.py`):**
   generated via `uv run alembic revision --autogenerate -m "gold election seat"`
   revising `9620ac451df5`. Creates `gold.election_seat` with all constraints
   and indexes, plus explicit `op.execute("GRANT SELECT ON gold.election_seat TO votoscope_web")`
   in `upgrade()`. `downgrade()` drops the index and table `gold.election_seat`.
   No `CREATE SCHEMA IF NOT EXISTS gold` needed (created in `bcd8a7409aec`).
3. **ERD (`docs/db/schema.drawio`, page `Gold`):** adds table container
   `g_election_seat` (`election_seat`) in native `database-erd-drawio` style
   (dedicated PK/FK/UK constraint column, separator below `id`, all six
   columns). Updates `g_title` and `g_matviews_note` to describe the four
   materialized views, one computed table (`election_seat`, with its unique
   constraint and index), and two views.

## Decisions

### 1. Official provincial seat reference data: source, rationale, and format

- **Why not derived from `silver.turnout.census`:** Under **LOREG Art. 162**
  (*Ley Orgánica 5/1985 del Régimen Electoral General*), Congress has 350
  deputies: 1 each for Ceuta (`51`) and Melilla (`52`), a minimum of 2 for each
  of the 50 provinces (100 seats), and the remaining 248 apportioned
  proportionally to each province's **población de derecho** (municipal Padrón
  registered population at the call date) via largest remainder — **not** the
  electoral census (`censo electoral`), which excludes minors and non-voting
  foreign residents. Computing from `silver.turnout.census` shifts seats (for
  2023-07-23 it produces Barcelona `30` instead of the official `32`).
- **Authoritative source chosen:** Each election's **Real Decreto de
  convocatoria** published in the BOE (e.g. Real Decreto 400/2023, de 29 de
  mayo, BOE-A-2023-12663 for 2023-07-23), as reproduced verbatim in Ministerio
  del Interior's official **infoelectoral** `0702aamm.DAT` files (positions
  150–155, *Número de «Escaños» a distribuir*), already the project's primary
  electoral data source (`.agents/data-sources.md`). Cross-checked against
  official `0802aamm.DAT` outcomes across all 13 elections (`1986`–`2023`) with
  0 discrepancies.
- **Versioned format:** `ingestor/src/ingestor/data/congress_seats.toml`,
  mirroring `party_catalog.toml` (read via stdlib `tomllib`, packaged inside
  the `ingestor` wheel by `uv_build`, zero runtime dependency on `refs/`).
  Keyed by ISO election date under `[elections."YYYY-MM-DD"]` with string INE
  province keys `"01"`..`"52"` and integer seat counts.
- **Validation on load (`load_congress_seats`):**
  - File must parse as valid TOML with an `[elections]` mapping.
  - Every election key must parse as `datetime.date.fromisoformat`.
  - Every election must declare the exact 52-key set `{"01", ..., "52"}` (no
    missing or unknown codes).
  - Values must be strict integers (rejecting booleans): `"51" == 1`,
    `"52" == 1`, all other provinces `>= 2`, and `sum == 350`.
  - Any violation raises `IngestError` naming the file and election date.

### 2. D'Hondt algorithm and exact arithmetic (LOREG Art. 163)

- **Denominator for 3% threshold:** `valid_votes = sum(votes_by_party.values()) + blank_votes`
  (LOREG Art. 96.5 and Art. 163.1.a: blank votes are valid votes; null votes
  are excluded; CERA votes live under each province's `<province>999`
  pseudo-municipality and are naturally included in the provincial sum).
- **Exact threshold check:** A party is eligible iff `votes > 0` and
  `votes * 100 >= valid_votes * 3`. Zero floating-point error at the exact
  3.00% boundary.
- **Exact quotient comparison:** Each round picks the eligible party maximizing
  `(Fraction(votes, seats[p] + 1), votes)` (using stdlib `fractions.Fraction`).
  - **Primary tie-breaker (LOREG Art. 163.1.d):** On equal quotient, the party
    with more total constituency votes wins.
  - **Secondary tie-breaker (exact equal-votes tie):** In law resolved by lot
    (*sorteo*); in this deterministic pipeline broken by lowest party key
    (`min` key, e.g. lowest `party_id`), guaranteeing reproducible runs across
    re-computations.
  - **Empty/all-excluded constituency:** If `total_seats <= 0` or no eligible
    party exists, returns `{}` cleanly.
  - **Output:** Returns `{party_key: seats}` containing only parties with
    `seats > 0`.

### 3. Extensible method registry

- `_METHODS: dict[str, SeatAllocator]` initialized with `{"dhondt": allocate_dhondt}`.
- `register_method(name, allocator)` validates that `name` is a non-empty
  stripped string (`<= 30` chars, matching `String(30)`) and not already
  registered (raising `IngestError` otherwise) and stores `allocator`.
- `get_method(name)` returns the callable or raises `IngestError` for unknown
  names.
- `registered_methods()` returns `tuple(_METHODS)` in registration order.
- Future methods (e.g. `"sainte_lague"`, `"hare"`, `"national_dhondt"`) plug in
  via `register_method()` and coexist in `gold.election_seat` under their own
  `method` value because `method` is part of `uq_gold_election_seat_grain`.

### 4. Schema design of `gold.election_seat`

- Grain: `(election_id, method, province_ine_code, party_id)` with `seats > 0`
  and surrogate PK `id` (following `.agents/conventions.md` for fact/aggregate
  tables).
- Only rows with `seats > 0` are stored (~180 rows per election instead of
  ~4,000 zero rows), matching `silver.vote` (which omits 0-vote rows).
- **Web consumption without touching `silver`:** `votoscope_web` reads only
  `gold.*`. Every `(election_id, province_ine_code, party_id)` row in
  `gold.election_seat` corresponds 1-to-1 to a row in
  `gold.result_by_area (level = 'province')` (which carries `community_ine_code`,
  `province_name`, `party_slug`, `party_name`, `party_color`, `votes`, `pct`),
  and national seat totals (`SUM(seats) GROUP BY party_id WHERE election_id = $1
  AND method = 'dhondt'`) join directly to
  `gold.result_by_area (level = 'national')` inside `gold`.
- Foreign keys to `silver.election.id`, `silver.party.id`, and
  `silver.province.ine_code` enforce referential integrity on writes by the
  ingestor while never obstructing `SELECT` by `votoscope_web` or `--force`
  re-ingest (since `_delete_election_facts` deletes only `vote`, `turnout`, and
  `party_election`).

### 5. Refresh, atomicity, concurrency, and missing-date resilience

- `refresh_gold(session_factory, concurrently=False, gold_schema="gold")` runs:
  1. Refresh + `ANALYZE` of the four materialized views (`MATVIEWS`), using
     `AUTOCOMMIT` when `concurrently=True` and one transaction when
     `concurrently=False` (unchanged behavior).
  2. `refresh_election_seats(session_factory, gold_schema=gold_schema)` in a
     single transactional session:
     - validates `methods` via `get_method()`,
     - loads `congress_seats.toml` (unless `seats_by_election` is passed),
     - queries `silver.election` (`type == 'congress'`), provincial vote sums
       from `silver.vote` + `silver.party_election` + `silver.polling_station`
       + `silver.municipality`, and provincial blank votes from `silver.turnout`
       + `silver.polling_station` + `silver.municipality` using SQLAlchemy
       models (so `schema_translate_map` works automatically in test schemas),
     - computes all rows in memory,
     - executes `DELETE FROM gold.election_seat WHERE method IN (:methods)` and
       bulk `INSERT` of computed rows,
     - executes `ANALYZE {gold_schema}.election_seat`,
     - commits once.
- **Reader visibility during `--concurrently`:** Because PostgreSQL MVCC makes
  `DELETE` + `INSERT` inside one transaction atomic, concurrent `votoscope_web`
  readers never observe an empty or partially populated `gold.election_seat`
  even during `refresh-gold --concurrently`.
- **Missing election dates:** If a Congress election in `silver.election` has a
  date absent from `congress_seats.toml` (e.g. a future 2027 election ingested
  before its Real Decreto table is added, or synthetic dates in existing
  `fixtures/party_reload/`), `refresh_election_seats()` logs a `WARNING` and
  skips that election instead of aborting `refresh-gold`.
- **Partial-province fixtures:** Provinces present in `congress_seats.toml`
  that have no votes in `silver.vote` for an election (such as single-province
  seeded unit fixtures like `_seed()` in `test_gold.py`) produce zero rows
  without error.
- **`ingest` and `ingest-polls`:** `commands/elections.py` already calls
  `refresh_gold(session_factory)` once after processing ≥1 elections (and skips
  it if all elections were skipped); `ingest-polls` never calls `refresh_gold`.
  No CLI control-flow change is needed beyond `refresh_gold` invoking
  `refresh_election_seats`.

## Discarded alternatives

1. **Deriving provincial seats from `silver.turnout.census`:** Rejected because
   LOREG Art. 162 apportions the 248 proportional seats by *población de
   derecho* (Padrón), not electoral census. Tested empirically on 2023-07-23:
   census yields Barcelona `30` instead of the official `32`.
2. **Computing D'Hondt inside a PostgreSQL materialized view (pure SQL):**
   Rejected because recursive/windowed SQL D'Hondt is brittle to extend with
   alternative allocation methods (`method` registry), harder to unit-test for
   exact tie/threshold rules, and cannot read versioned TOML reference data
   without adding a separate DB table.
3. **Storing official provincial seat counts in a `silver` or `gold` DB table:**
   Rejected in favor of a versioned TOML file (`data/congress_seats.toml`),
   matching `data/party_catalog.toml`: diffs are human-reviewable in Git,
   validated hermetically in unit tests without a DB, and require no extra
   loader command.
4. **Denormalizing `party_slug`/`party_name`/`party_color`/`community_ine_code`
   into `gold.election_seat`:** Rejected to keep `gold.election_seat` minimal
   and aligned with the acceptance grain `(election, party, province, seats,
   method)`. Party colors/names and CCAA codes already live in
   `gold.result_by_area` (same `gold` schema, indexed, <1 ms), so `votoscope_web`
   joins within `gold` without touching `silver` and without duplicating mutable
   party metadata.
5. **Storing zero-seat rows (`seats >= 0`):** Rejected because storing ~4,000
   zero rows per election adds noise, wastes storage, and departs from
   `silver.vote` (which omits 0-vote rows). `CHECK (seats > 0)` enforces sparse
   storage; web queries use `COALESCE(seats, 0)` on `LEFT JOIN`.
6. **Using floating-point division for D'Hondt quotients and 3% threshold:**
   Rejected because IEEE-754 rounding can misclassify exact 3.00% boundaries or
   exact quotient ties (`v1 / d1 == v2 / d2`). Stdlib `fractions.Fraction` and
   integer cross-multiplication (`votes * 100 >= valid_votes * 3`) are exact
   with zero new dependencies.
7. **Failing `refresh-gold` when a Congress election date is missing from
   `congress_seats.toml`:** Rejected because ingesting a future election before
   its Real Decreto is added (or running synthetic-date fixtures) should not
   block refreshing `silver` and the four materialized views. A warning makes
   the omission visible while keeping the pipeline resilient.

## Tests (for `test-generator`)

- **New fixture `ingestor/tests/fixtures/seats/2023_province_votes.json`:**
  compact JSON mapping each of the 52 INE province codes (`"01"`–`"52"`) to
  `{"blank_votes": int, "votes": {party_slug: int}}` extracted from the 2023
  official data, enabling CI to run the full 2023 national & provincial vector
  hermetically without `refs/` or `data/raw/`.
- **New module `ingestor/tests/test_seats.py`:**
  - Model metadata (`ElectionSeat` columns, types, PK, FKs, unique constraint,
    index, check constraint, not marked `view`/`matview`).
  - Migration source check (`<rev>_gold_election_seat.py`, `down_revision`,
    table creation, `votoscope_web` grant).
  - `congress_seats.toml` validation: all 13 elections present, 52 provinces
    each, Ceuta=1, Melilla=1, others ≥ 2, sum=350, 2023 key provinces
    (Madrid 37, Barcelona 32, Soria 2, Ceuta 1, Melilla 1), and negative tests
    raising `IngestError` (bad TOML, bad date, missing/extra province, Ceuta≠1,
    province < 2, sum ≠ 350).
  - Pure D'Hondt unit tests: 3% exclusion (2.99% excluded, 3.00% included,
    blank votes raising denominator past 3%), exact quotient allocation, LOREG
    Art. 163.1.d tie-break by higher total votes, exact equal-votes tie-break
    determinism, zero/empty constituency handling.
  - Registry unit tests: default `"dhondt"`, unknown method raises
    `IngestError`, `register_method()` adds a custom method (isolated/restored
    in test) and rejects duplicates/invalid names.
  - Hermetic 2023 vector test (using `2023_province_votes.json` +
    `load_congress_seats()` + `allocate_dhondt()`): national totals (`pp 137`,
    `psoe 121`, `vox 33`, `sumar 31`, `erc 7`, `jxcat-junts 7`, `eh-bildu 6`,
    rest 8 = 350) and provincial totals (Madrid 37, Barcelona 32, Soria 2,
    Ceuta 1, Melilla 1).
  - Throwaway-schema DB tests (fixture `db`): `refresh_gold` populates
    `gold.election_seat` (plain and `--concurrently`), double-run idempotency,
    multi-method persistence without collision/deletion of other methods,
    unknown election date logs warning and skips without aborting, `ingest`
    end-to-end populates `gold.election_seat`, and `ingest-polls` does not
    touch `gold.election_seat`.
  - Live DB test (skipped when local Postgres or 2023 election is absent):
    verifies `gold.election_seat` for `2023-07-23` reproduces the exact 2023
    national and provincial vectors and that every loaded Congress election
    sums to `350`.
  - Documentation assertions covering `election_seat`, `congress_seats.toml`,
    `dhondt`, LOREG / census non-derivability in `.agents/architecture.md`,
    `.agents/data-model.md`, `.agents/data-sources.md`, `.agents/status.md`,
    `docs/db/gold.md`, `docs/ingestor/ingesta.md`, and `ingestor/AGENTS.md`.
- **Updates to existing tests (owned by `test-generator`):**
  - `ingestor/tests/test_gold.py`:
    - `test_refresh_gold_concurrently_emits_concurrently`: `_RecordingSession`
      does not execute ORM queries; monkeypatch `gold.refresh_election_seats`
      (and verify it is invoked once with `gold_schema="gold"`).
    - `test_drawio_gold_page`: assert `election_seat` container, its 6 columns,
      and PK/FK/UK markers on `election_seat`, while keeping the no-PK/FK check
      scoped to the 6 view/matview containers (not the whole page); verify
      `g_matviews_note` mentions `election_seat`.
    - `test_docs_gold_contract`, `test_docs_data_model_gold`,
      `test_docs_ingesta_and_agents_gold`: update any wording assertion if
      `architecture.md` diagram text evolves (e.g. `gold (tablas, matviews y
      vistas)` vs `gold (matviews y vistas)`).
  - `ingestor/tests/test_web_role.py`:
    - Extend `test_role_has_usage_and_select_on_every_gold_view` and
      `test_role_cannot_write_or_create_in_gold` to check
      `c.relkind IN ('r', 'v', 'm')` and explicitly assert `election_seat` is
      present as `relkind = 'r'` with `SELECT` and without write privileges.

## Open questions for the human gate

None blocking — the authoritative provincial seat source is fixed and verified
with 0 discrepancies across all 13 elections (1986–2023) against Ministerio del
Interior `0702aamm.DAT` / `0802aamm.DAT` (matching each election's BOE Real
Decreto de convocatoria). Two confirmable design choices to review at the human
gate:

1. **Minimal columns in `gold.election_seat`:** Keep only
   `(id, election_id, party_id, province_ine_code, method, seats)` and have
   `web/` join `gold.election_seat` with `gold.result_by_area` inside `gold`
   for `party_slug`/`party_name`/`party_color`/`community_ine_code`, rather than
   denormalizing display columns into `gold.election_seat`.
2. **Missing election date behavior:** Log a `WARNING` and skip a Congress
   election whose date is absent from `congress_seats.toml` (instead of failing
   `refresh-gold`), so future elections ingested before their Real Decreto is
   added do not block `silver` / matview refreshes.
