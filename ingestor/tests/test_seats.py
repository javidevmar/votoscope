"""Congress seats: reference data, D'Hondt, registry, gold persistence, docs.

Metadata, reference-data, allocator and document checks are hermetic: they need
no database, network, ``refs/`` or ``data/raw/``. The persistence checks use the
throwaway schemas from ``conftest`` the same way ``test_gold.py`` does, so the
schema-translated core of ``refresh_election_seats`` is exercised in CI too.
The live check reproduces the official 2023 vector against the local database
and skips when it is absent or not migrated.
"""

from __future__ import annotations

import json
import logging
import re
import shutil
import xml.etree.ElementTree as ET
from collections import defaultdict
from datetime import date
from pathlib import Path

import pytest
from conftest import TEST_SCHEMAS
from sqlalchemy import (
    CheckConstraint,
    Index,
    Integer,
    String,
    UniqueConstraint,
    create_engine,
    inspect,
    select,
    text,
)
from sqlalchemy.exc import OperationalError

from ingestor import cli
from ingestor.errors import IngestError
from ingestor.gold import refresh_gold
from ingestor.models import (
    AutonomousCommunity,
    Base,
    Election,
    Municipality,
    Party,
    PartyElection,
    PollingStation,
    Province,
    Turnout,
    Vote,
)
from ingestor.settings import settings

REPO_ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).resolve().parent / "fixtures"
VOTES_2023 = FIXTURES / "seats" / "2023_province_votes.json"
VERSIONS_DIR = REPO_ROOT / "ingestor" / "alembic" / "versions"
DRAWIO = REPO_ROOT / "docs" / "db" / "schema.drawio"
RELOAD_FIXTURES = FIXTURES / "party_reload"
POLL_FIXTURES = FIXTURES / "wikipedia_polls"

E2023 = date(2023, 7, 23)
CONGRESS_DATES = {
    date(1986, 6, 22),
    date(1989, 10, 29),
    date(1993, 6, 6),
    date(1996, 3, 3),
    date(2000, 3, 12),
    date(2004, 3, 14),
    date(2008, 3, 9),
    date(2011, 11, 20),
    date(2015, 12, 20),
    date(2016, 6, 26),
    date(2019, 4, 28),
    date(2019, 11, 10),
    date(2023, 7, 23),
}
ALL_PROVINCES = {f"{code:02d}" for code in range(1, 53)}
NATIONAL_2023 = {
    "pp": 137,
    "psoe": 121,
    "vox": 33,
    "sumar": 31,
    "erc": 7,
    "jxcat-junts": 7,
    "eh-bildu": 6,
    "eaj-pnv": 5,
    "cca": 1,
    "bng": 1,
    "u-p-n": 1,
}
PROVINCE_2023 = {
    "28": {"pp": 16, "psoe": 10, "sumar": 6, "vox": 5},
    "08": {"psoe": 13, "sumar": 5, "pp": 5, "erc": 4, "jxcat-junts": 3, "vox": 2},
    "42": {"pp": 1, "psoe": 1},
    "51": {"pp": 1},
    "52": {"pp": 1},
}


def _seats():
    """Import the module inside the test so an absent module is a test RED."""
    from ingestor.elections import seats

    return seats


def _seat_table():
    return Base.metadata.tables["gold.election_seat"]


def _doc(*parts: str) -> str:
    return REPO_ROOT.joinpath(*parts).read_text(encoding="utf-8")


def _real_engine():
    engine = create_engine(settings.database_url)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except OperationalError:
        engine.dispose()
        pytest.skip("Postgres is not reachable (docker compose up -d --wait)")
    return engine


# --- R1: the ORM model of gold.election_seat --------------------------------


def test_election_seat_metadata_columns():  # R1
    table = _seat_table()
    assert table.schema == "gold"
    assert [column.name for column in table.columns] == [
        "id",
        "election_id",
        "party_id",
        "province_ine_code",
        "method",
        "seats",
    ]
    assert [column.name for column in table.primary_key.columns] == ["id"]
    assert isinstance(table.c.id.type, Integer)
    assert isinstance(table.c.election_id.type, Integer)
    assert isinstance(table.c.party_id.type, Integer)
    assert isinstance(table.c.province_ine_code.type, String)
    assert table.c.province_ine_code.type.length == 2
    assert isinstance(table.c.method.type, String)
    assert table.c.method.type.length == 30
    assert isinstance(table.c.seats.type, Integer)
    for name in ("election_id", "party_id", "province_ine_code", "method", "seats"):
        assert not table.c[name].nullable, name
    # Ordinary table, not a gold view or materialized view.
    assert not table.info.get("view")
    assert not table.info.get("matview")


def test_election_seat_metadata_constraints():  # R1
    table = _seat_table()

    unique = next(
        constraint
        for constraint in table.constraints
        if isinstance(constraint, UniqueConstraint)
        and constraint.name == "uq_gold_election_seat_grain"
    )
    assert [column.name for column in unique.columns] == [
        "election_id",
        "method",
        "province_ine_code",
        "party_id",
    ]

    index = next(
        index
        for index in table.indexes
        if index.name == "ix_gold_election_seat_election_method_party"
    )
    assert isinstance(index, Index)
    assert [column.name for column in index.columns] == [
        "election_id",
        "method",
        "party_id",
    ]

    check = next(
        constraint
        for constraint in table.constraints
        if isinstance(constraint, CheckConstraint)
        and constraint.name == "election_seat_seats_positive"
    )
    assert "seats > 0" in str(check.sqltext)

    foreign_keys = {
        column.name: {fk.target_fullname for fk in column.foreign_keys}
        for column in (table.c.election_id, table.c.party_id, table.c.province_ine_code)
    }
    assert foreign_keys == {
        "election_id": {"silver.election.id"},
        "party_id": {"silver.party.id"},
        "province_ine_code": {"silver.province.ine_code"},
    }


# --- R2: the reviewed Alembic migration -------------------------------------


def _seat_migration() -> Path:
    migrations = sorted(VERSIONS_DIR.glob("*_gold_election_seat.py"))
    assert len(migrations) == 1, "expected one *_gold_election_seat.py migration"
    return migrations[0]


def test_migration_creates_gold_election_seat():  # R2
    source = _seat_migration().read_text(encoding="utf-8")

    assert re.search(
        r"down_revision(?::\s*[^=]+)?\s*=\s*[\"']9620ac451df5[\"']", source
    ), "the migration must revise 9620ac451df5"
    assert re.search(r"create_table\(\s*[\"']election_seat[\"']", source)
    assert re.search(r"schema\s*=\s*[\"']gold[\"']", source)
    assert re.search(
        r"grant\s+select\s+on\s+gold\.election_seat\s+to\s+votoscope_web",
        source,
        re.IGNORECASE,
    )
    assert "uq_gold_election_seat_grain" in source
    assert "ix_gold_election_seat_election_method_party" in source
    assert "election_seat_seats_positive" in source
    assert re.search(r"drop_table\(\s*[\"']election_seat[\"']", source)


# --- R7, R8, R9, R10: versioned provincial seat reference data --------------


def test_reference_file_is_packaged():  # R7
    seats = _seats()
    assert seats.CONGRESS_SEATS_PATH.name == "congress_seats.toml"
    assert seats.CONGRESS_SEATS_PATH.is_file()


def test_reference_file_covers_every_congress_election():  # R7, R8
    allocation = _seats().load_congress_seats()
    assert set(allocation) == CONGRESS_DATES
    for election_date, provinces in allocation.items():
        assert set(provinces) == ALL_PROVINCES, election_date
        assert provinces["51"] == 1, election_date
        assert provinces["52"] == 1, election_date
        for code in ALL_PROVINCES - {"51", "52"}:
            assert provinces[code] >= 2, (election_date, code)
        assert sum(provinces.values()) == 350, election_date


def test_reference_file_2023_allocation():  # R10
    allocation = _seats().load_congress_seats()
    provinces = allocation[E2023]
    assert provinces["28"] == 37
    assert provinces["08"] == 32
    assert provinces["42"] == 2
    assert provinces["51"] == 1
    assert provinces["52"] == 1


def _valid_election() -> dict[str, int]:
    """A minimal valid 52-province allocation summing exactly 350."""
    provinces = {code: 2 for code in ALL_PROVINCES - {"51", "52"}}
    provinces["01"] = 250  # 248 proportional seats + the 2-seat minimum
    provinces["51"] = 1
    provinces["52"] = 1
    assert sum(provinces.values()) == 350
    return provinces


def _write_toml(tmp_path: Path, elections: dict[str, dict[str, object]]) -> Path:
    lines: list[str] = []
    for election_key, provinces in elections.items():
        lines.append(f'[elections."{election_key}"]')
        for code, value in provinces.items():
            if isinstance(value, bool):
                rendered = "true" if value else "false"
            elif isinstance(value, str):
                rendered = f'"{value}"'
            else:
                rendered = str(value)
            lines.append(f'"{code}" = {rendered}')
        lines.append("")
    path = tmp_path / "congress_seats.toml"
    path.write_text("\n".join(lines), encoding="utf-8")
    return path


def _load(tmp_path: Path, elections: dict[str, dict[str, object]]):
    return _seats().load_congress_seats(_write_toml(tmp_path, elections))


@pytest.mark.parametrize(
    "mutate",
    [
        pytest.param(lambda seats: seats.pop("01"), id="missing-province"),
        pytest.param(lambda seats: seats.update({"53": 2}), id="unknown-province"),
        pytest.param(lambda seats: seats.update({"51": 2}), id="ceuta-not-one"),
        pytest.param(lambda seats: seats.update({"52": 0}), id="melilla-zero"),
        pytest.param(lambda seats: seats.update({"01": 1}), id="province-below-two"),
        pytest.param(lambda seats: seats.update({"28": 38}), id="total-not-350"),
        pytest.param(lambda seats: seats.update({"51": True}), id="boolean-seat"),
        pytest.param(lambda seats: seats.update({"01": "250"}), id="string-seat"),
    ],
)
def test_reference_file_rejects_invalid_election(tmp_path: Path, mutate):  # R9
    provinces = _valid_election()
    mutate(provinces)
    with pytest.raises(IngestError):
        _load(tmp_path, {"2023-07-23": provinces})


def test_reference_file_accepts_valid_election(tmp_path: Path):  # R8
    allocation = _load(tmp_path, {"2023-07-23": _valid_election()})
    assert allocation == {E2023: _valid_election()}


def test_reference_file_rejects_bad_date(tmp_path: Path):  # R9
    with pytest.raises(IngestError):
        _load(tmp_path, {"2023-13-01": _valid_election()})


def test_reference_file_rejects_invalid_toml(tmp_path: Path):  # R9
    path = tmp_path / "congress_seats.toml"
    path.write_text('[elections."2023-07-23"\n"01" = 2\n', encoding="utf-8")
    with pytest.raises(IngestError):
        _seats().load_congress_seats(path)


def test_reference_file_rejects_missing_file(tmp_path: Path):  # R9
    with pytest.raises(IngestError):
        _seats().load_congress_seats(tmp_path / "absent.toml")


# --- R11, R12: extensible method registry -----------------------------------


def test_default_method_is_dhondt():  # R11
    seats = _seats()
    assert seats.DEFAULT_METHOD == "dhondt"
    assert "dhondt" in seats.registered_methods()
    assert seats.registered_methods()[0] == "dhondt"
    assert callable(seats.get_method("dhondt"))


def test_get_method_rejects_unknown_name():  # R12
    with pytest.raises(IngestError) as error:
        _seats().get_method("sainte-lague")
    assert "sainte-lague" in str(error.value)


def test_register_method_adds_custom_method(monkeypatch):  # R11
    seats = _seats()
    # Isolate the process-wide registry: the custom method never leaks.
    monkeypatch.setattr(seats, "_METHODS", dict(seats._METHODS))

    def custom(votes_by_party, valid_votes, total_seats):
        return {max(votes_by_party, key=votes_by_party.get): total_seats}

    seats.register_method("custom-test", custom)
    assert seats.get_method("custom-test") is custom
    assert "custom-test" in seats.registered_methods()


@pytest.mark.parametrize("name", ["", "   ", "x" * 31])
def test_register_method_rejects_invalid_names(monkeypatch, name):  # R11
    seats = _seats()
    monkeypatch.setattr(seats, "_METHODS", dict(seats._METHODS))
    with pytest.raises(IngestError):
        seats.register_method(name, lambda votes, valid, seats_count: {})


def test_register_method_rejects_duplicates(monkeypatch):  # R11
    seats = _seats()
    monkeypatch.setattr(seats, "_METHODS", dict(seats._METHODS))
    with pytest.raises(IngestError):
        seats.register_method("dhondt", lambda votes, valid, seats_count: {})


# --- R13, R14, R15, R16: exact D'Hondt arithmetic ---------------------------


def test_dhondt_three_percent_boundary():  # R13
    dhondt = _seats().allocate_dhondt
    # 2.99% of 10,000 votes is 299: excluded; 3.00% (300) is eligible.
    assert dhondt({"a": 299}, 10000, 1) == {}
    assert dhondt({"a": 300}, 10000, 1) == {"a": 1}


def test_dhondt_blank_votes_raise_the_threshold():  # R13
    dhondt = _seats().allocate_dhondt
    # valid_votes already includes blank votes: 300 / 10,000 is exactly 3.00%
    # but 300 / 10,001 (one more blank) is below it.
    assert dhondt({"a": 300}, 10000, 1) == {"a": 1}
    assert dhondt({"a": 300}, 10001, 1) == {}


def test_dhondt_allocates_by_exact_quotient():  # R14
    # Quotients: a 120, b 60, a/2 60, a/3 40, b/2 30. The 60 tie is won by a
    # (more constituency votes, R15), so a gets three seats and b one.
    result = _seats().allocate_dhondt({"a": 120, "b": 60}, 180, 4)
    assert result == {"a": 3, "b": 1}


def test_dhondt_returns_only_parties_with_seats():  # R14
    result = _seats().allocate_dhondt({"a": 100, "b": 100, "c": 10}, 210, 2)
    assert result == {"a": 1, "b": 1}
    assert "c" not in result


def test_dhondt_quotient_tie_goes_to_more_total_votes():  # R15
    # 100/2 == 50/1; LOREG Art. 163.1.d awards the tie to b (100 votes).
    assert _seats().allocate_dhondt({"a": 50, "b": 100}, 150, 2) == {"b": 2}


def test_dhondt_equal_votes_tie_is_deterministic():  # R16
    dhondt = _seats().allocate_dhondt
    assert dhondt({"b": 100, "a": 100}, 200, 1) == {"a": 1}
    assert dhondt({"z": 100, "y": 100}, 200, 1) == {"y": 1}


def test_dhondt_handles_empty_constituencies():  # R14
    dhondt = _seats().allocate_dhondt
    assert dhondt({}, 0, 10) == {}
    assert dhondt({"a": 100}, 200, 0) == {}
    assert dhondt({"a": 10, "b": 10}, 1000, 5) == {}


# --- R18, R19, R24: hermetic 2023 election vector ---------------------------


def _votes_2023() -> dict[str, dict[str, object]]:
    return json.loads(VOTES_2023.read_text(encoding="utf-8"))


def test_2023_fixture_has_every_province():  # R24
    payload = _votes_2023()
    assert set(payload) == ALL_PROVINCES
    for code, province in payload.items():
        assert isinstance(province["blank_votes"], int), code
        assert province["votes"], code
        assert all(
            isinstance(votes, int) and votes > 0 for votes in province["votes"].values()
        ), code


def _allocate_2023() -> tuple[dict[str, int], dict[str, dict[str, int]]]:
    seats = _seats()
    payload = _votes_2023()
    allocation = seats.load_congress_seats()[E2023]
    national: dict[str, int] = defaultdict(int)
    provincial: dict[str, dict[str, int]] = {}
    for code in sorted(payload):
        province = payload[code]
        valid_votes = sum(province["votes"].values()) + province["blank_votes"]
        result = seats.allocate_dhondt(province["votes"], valid_votes, allocation[code])
        provincial[code] = result
        for party, awarded in result.items():
            national[party] += awarded
    return dict(national), provincial


def test_2023_national_seat_totals():  # R18, R24
    national, provincial = _allocate_2023()
    assert national == NATIONAL_2023
    assert sum(national.values()) == 350
    assert sum(sum(result.values()) for result in provincial.values()) == 350


def test_2023_provincial_allocations():  # R19
    _, provincial = _allocate_2023()
    for code, expected in PROVINCE_2023.items():
        assert provincial[code] == expected, code


# --- R17, R20, R21, R22, R23: gold persistence and refresh ------------------


def _seat_rows(db, election_id: int | None = None) -> list[dict]:
    table = _seat_table()
    statement = select(table)
    if election_id is not None:
        statement = statement.where(table.c.election_id == election_id)
    with db() as session:
        return [dict(row) for row in session.execute(statement).mappings()]


def _ensure_geography(
    session, province: str = "28"
) -> tuple[Municipality, PollingStation]:
    communities = {"28": ("13", "Comunidad de Madrid"), "08": ("09", "Cataluña")}
    community_code, community_name = communities[province]
    if session.get(AutonomousCommunity, community_code) is None:
        session.add(AutonomousCommunity(ine_code=community_code, name=community_name))
    if session.get(Province, province) is None:
        session.add(
            Province(
                ine_code=province,
                autonomous_community_ine_code=community_code,
                name="Madrid" if province == "28" else "Barcelona",
            )
        )
    session.flush()
    municipality = session.scalar(
        select(Municipality).where(Municipality.ine_code == f"{province}001")
    )
    if municipality is None:
        municipality = Municipality(
            ine_code=f"{province}001", province_ine_code=province, name="Capital"
        )
        session.add(municipality)
        session.flush()
    station = session.scalar(
        select(PollingStation).where(
            PollingStation.municipality_id == municipality.id,
            PollingStation.district == "01",
            PollingStation.section == "0001",
            PollingStation.code == "A",
        )
    )
    if station is None:
        station = PollingStation(
            municipality_id=municipality.id, district="01", section="0001", code="A"
        )
        session.add(station)
        session.flush()
    return municipality, station


def _seed_election(
    db,
    election_date: date,
    votes: dict[str, int],
    *,
    province: str = "28",
    blank_votes: int = 0,
) -> dict[str, object]:
    ids: dict[str, object] = {}
    with db() as session:
        _, station = _ensure_geography(session, province)
        election = Election(type="congress", date=election_date)
        session.add(election)
        session.flush()
        party_ids: dict[str, int] = {}
        for index, (slug, count) in enumerate(votes.items(), start=1):
            party = session.scalar(select(Party).where(Party.slug == slug))
            if party is None:
                party = Party(name=slug.upper(), slug=slug)
                session.add(party)
                session.flush()
            party_ids[slug] = party.id
            candidacy = PartyElection(
                election_id=election.id,
                party_id=party.id,
                code=f"{index:02d}",
                short_name=slug.upper(),
                name=slug.upper(),
            )
            session.add(candidacy)
            session.flush()
            session.add(
                Vote(
                    polling_station_id=station.id,
                    party_election_id=candidacy.id,
                    votes=count,
                )
            )
        if votes:
            session.add(
                Turnout(
                    polling_station_id=station.id,
                    election_id=election.id,
                    census=sum(votes.values()) + blank_votes,
                    blank_votes=blank_votes,
                    null_votes=0,
                )
            )
        session.commit()
        ids["election"] = election.id
        ids["parties"] = party_ids
    return ids


def test_refresh_gold_populates_election_seat(db):  # R20, R1, R14
    ids = _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"])

    rows = _seat_rows(db, ids["election"])
    assert rows
    assert {row["method"] for row in rows} == {"dhondt"}
    assert {row["province_ine_code"] for row in rows} == {"28"}
    assert all(row["seats"] > 0 for row in rows)
    # 37 Madrid seats split 19/18 between two exactly tied parties (R16).
    assert {(row["party_id"], row["seats"]) for row in rows} == {
        (ids["parties"]["pp"], 19),
        (ids["parties"]["psoe"], 18),
    }
    assert sum(row["seats"] for row in rows) == 37


def test_refresh_gold_concurrently_populates_election_seat(db):  # R20
    ids = _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"], concurrently=True)
    rows = _seat_rows(db, ids["election"])
    assert sum(row["seats"] for row in rows) == 37
    assert {row["method"] for row in rows} == {"dhondt"}


def test_refresh_gold_is_idempotent_for_seats(db):  # R21
    ids = _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"])
    first = _seat_rows(db)
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"])
    assert _seat_rows(db) == first
    assert len(first) == 2
    assert all(row["election_id"] == ids["election"] for row in first)


def test_refresh_gold_concurrently_is_idempotent_for_seats(db):  # R21
    _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"], concurrently=True)
    first = _seat_rows(db)
    refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"], concurrently=True)
    assert _seat_rows(db) == first


def test_custom_method_persists_alongside_dhondt(db, monkeypatch):  # R17
    seats = _seats()
    monkeypatch.setattr(seats, "_METHODS", dict(seats._METHODS))

    def custom(votes_by_party, valid_votes, total_seats):
        return {max(votes_by_party, key=votes_by_party.get): total_seats}

    seats.register_method("custom-test", custom)
    ids = _seed_election(db, E2023, {"pp": 1000, "psoe": 500})
    seats_by_election = {E2023: {"28": 37}}

    seats.refresh_election_seats(
        db,
        methods=("dhondt", "custom-test"),
        seats_by_election=seats_by_election,
        gold_schema=TEST_SCHEMAS["gold"],
    )
    first = _seat_rows(db, ids["election"])
    assert {row["method"] for row in first} == {"dhondt", "custom-test"}
    custom_rows = [row for row in first if row["method"] == "custom-test"]
    assert [(row["party_id"], row["seats"]) for row in custom_rows] == [
        (ids["parties"]["pp"], 37)
    ]

    # Refreshing only dhondt must neither delete nor duplicate custom-test.
    seats.refresh_election_seats(
        db,
        methods=("dhondt",),
        seats_by_election=seats_by_election,
        gold_schema=TEST_SCHEMAS["gold"],
    )
    second = _seat_rows(db, ids["election"])
    assert [row for row in second if row["method"] == "custom-test"] == custom_rows
    assert [row for row in second if row["method"] == "dhondt"] == [
        row for row in first if row["method"] == "dhondt"
    ]


def test_missing_election_date_warns_and_skips(db, caplog):  # R22
    known = _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    unknown = _seed_election(db, date(2027, 1, 1), {"pp": 1000, "psoe": 1000})

    with caplog.at_level(logging.WARNING):
        refresh_gold(db, gold_schema=TEST_SCHEMAS["gold"])

    assert _seat_rows(db, known["election"])
    assert _seat_rows(db, unknown["election"]) == []
    assert any(
        record.levelno == logging.WARNING and "2027-01-01" in record.getMessage()
        for record in caplog.records
    )
    # The other elections and the materialized views still refresh.
    summary = Base.metadata.tables["gold.election_summary"]
    with db() as session:
        dates = set(
            session.execute(
                select(summary.c.election_date).where(
                    summary.c.election_id.in_([known["election"], unknown["election"]])
                )
            ).scalars()
        )
    assert dates == {E2023, date(2027, 1, 1)}


def test_ingest_populates_election_seat(db, tmp_path, monkeypatch):  # R20
    _seed_geography(db)
    _use_cli(db, tmp_path, monkeypatch)
    seats = _seats()
    # The party_reload fixture carries a synthetic 2008-06-15 date that is not
    # a real Congress election (and therefore absent from congress_seats.toml).
    # Stub only the reference lookup so the real ingest -> refresh_gold ->
    # gold.election_seat chain runs against the fixture's province 04.
    fixture_date = date(2008, 6, 15)
    monkeypatch.setattr(
        seats,
        "load_congress_seats",
        lambda path=None: {fixture_date: {"04": 6}},
    )

    def refresh(factory):
        refresh_gold(factory, gold_schema=TEST_SCHEMAS["gold"])

    monkeypatch.setattr(cli, "refresh_gold", refresh)
    root = _copy_elections(tmp_path, "02200806")

    assert cli.main(["ingest", str(root)]) == 0
    with db() as session:
        election_id = session.scalar(
            select(Election.id).where(Election.date == fixture_date)
        )
    rows = _seat_rows(db, election_id)
    assert rows
    assert {row["method"] for row in rows} == {"dhondt"}
    assert {row["province_ine_code"] for row in rows} == {"04"}
    assert sum(row["seats"] for row in rows) == 6


def test_ingest_polls_does_not_touch_election_seat(db, tmp_path, monkeypatch):  # R23
    ids = _seed_election(db, E2023, {"pp": 1000, "psoe": 1000})
    with db() as session:
        session.execute(
            _seat_table()
            .insert()
            .values(
                election_id=ids["election"],
                party_id=ids["parties"]["pp"],
                province_ine_code="28",
                method="sentinel",
                seats=7,
            )
        )
        session.commit()

    _use_cli(db, tmp_path, monkeypatch)
    calls: list[object] = []
    monkeypatch.setattr(cli, "refresh_gold", lambda *args, **kwargs: calls.append(args))
    snapshot = tmp_path / "polls" / "wikipedia-en" / "2026-general" / "200.wikitext"
    snapshot.parent.mkdir(parents=True)
    snapshot.write_text(
        (POLL_FIXTURES / "load_small.wikitext").read_text(encoding="utf-8"),
        encoding="utf-8",
    )

    assert cli.main(["ingest-polls", str(snapshot)]) == 0
    assert calls == []
    rows = _seat_rows(db, ids["election"])
    assert [(row["method"], row["seats"]) for row in rows] == [("sentinel", 7)]


def _seed_geography(db) -> None:
    """CCAA 01 + province 04, the geography the election fixtures use."""
    with db() as session:
        session.add(AutonomousCommunity(ine_code="01", name="Andalucía"))
        session.flush()
        session.add(
            Province(ine_code="04", autonomous_community_ine_code="01", name="Almería")
        )
        session.commit()


def _use_cli(db, tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(cli, "SessionLocal", db)
    monkeypatch.setattr(cli, "configure_logging", lambda: None)
    monkeypatch.setattr(cli.settings, "raw_dir", tmp_path)


def _copy_elections(tmp_path: Path, *codes: str) -> Path:
    root = tmp_path / "congreso"
    for code in codes:
        shutil.copytree(RELOAD_FIXTURES / code, root / code)
    return root


# --- R18, R19: live 2023 vector against the local database ------------------


def test_live_2023_seat_vector():  # R18, R19
    engine = _real_engine()
    try:
        inspector = inspect(engine)
        if not inspector.has_table("election_seat", schema="gold"):
            pytest.skip("gold.election_seat missing (uv run alembic upgrade head)")
        if not inspector.has_table("election", schema="silver"):
            pytest.skip("silver.election missing (uv run alembic upgrade head)")
        with engine.connect() as connection:
            election_id = connection.execute(
                text(
                    "SELECT id FROM silver.election "
                    "WHERE type = 'congress' AND date = :date"
                ),
                {"date": E2023},
            ).scalar()
            if election_id is None:
                pytest.skip("2023 election not loaded (uv run ingestor ingest ...)")
            rows = connection.execute(
                text(
                    "SELECT p.slug, sum(s.seats) AS seats "
                    "FROM gold.election_seat s "
                    "JOIN silver.election e ON e.id = s.election_id "
                    "JOIN silver.party p ON p.id = s.party_id "
                    "WHERE e.id = :election AND s.method = 'dhondt' "
                    "GROUP BY p.slug"
                ),
                {"election": election_id},
            ).all()
            national = {slug: seats for slug, seats in rows}
            assert national == NATIONAL_2023
            assert sum(national.values()) == 350

            provincial_rows = connection.execute(
                text(
                    "SELECT s.province_ine_code, p.slug, s.seats "
                    "FROM gold.election_seat s "
                    "JOIN silver.party p ON p.id = s.party_id "
                    "WHERE s.election_id = :election AND s.method = 'dhondt' "
                    "AND s.province_ine_code IN ('28', '08', '42', '51', '52')"
                ),
                {"election": election_id},
            ).all()
        provincial: dict[str, dict[str, int]] = defaultdict(dict)
        for code, slug, seats in provincial_rows:
            provincial[code][slug] = seats
        for code, expected in PROVINCE_2023.items():
            assert provincial[code] == expected, code

        # Every loaded Congress election with reference data adds up to 350.
        dates = set(_seats().load_congress_seats())
        with engine.connect() as connection:
            loaded = connection.execute(
                text(
                    "SELECT e.id, e.date, coalesce(sum(s.seats), 0) "
                    "FROM silver.election e "
                    "LEFT JOIN gold.election_seat s "
                    "  ON s.election_id = e.id AND s.method = 'dhondt' "
                    "WHERE e.type = 'congress' "
                    "GROUP BY e.id, e.date"
                )
            ).all()
        checked = 0
        for _, election_date, total in loaded:
            if election_date in dates:
                assert total == 350, election_date
                checked += 1
        assert checked
    finally:
        engine.dispose()


# --- R4, R25, R26: ERD and documentation -----------------------------------


def _drawio_page(name: str) -> list[ET.Element]:
    root = ET.parse(DRAWIO).getroot()
    diagram = next(
        diagram for diagram in root.findall("diagram") if diagram.get("name") == name
    )
    return diagram.findall(".//mxCell")


def _descendants(cells: list[ET.Element], cell_id: str) -> list[ET.Element]:
    by_parent: dict[str, list[ET.Element]] = {}
    for cell in cells:
        by_parent.setdefault(cell.get("parent"), []).append(cell)
    out: list[ET.Element] = []
    stack = list(by_parent.get(cell_id, []))
    while stack:
        cell = stack.pop()
        out.append(cell)
        stack.extend(by_parent.get(cell.get("id"), []))
    return out


def test_drawio_gold_election_seat_page():  # R4
    cells = _drawio_page("Gold")
    containers = [
        cell
        for cell in cells
        if "shape=table;" in (cell.get("style") or "")
        and cell.get("value") == "election_seat"
    ]
    assert len(containers) == 1
    descendants = _descendants(cells, containers[0].get("id"))
    properties = {
        (cell.get("value") or "").split()[0]
        for cell in descendants
        if cell.get("value")
    }
    assert {
        "id",
        "election_id",
        "party_id",
        "province_ine_code",
        "method",
        "seats",
    } <= properties

    markers = [
        cell.get("value") or ""
        for cell in descendants
        if "partialRectangle" in (cell.get("style") or "")
    ]
    assert any(value.startswith("PK") for value in markers), markers
    assert any(value.startswith("FK") for value in markers), markers
    assert any(value.startswith("UK") for value in markers), markers

    note = next(cell for cell in cells if cell.get("id") == "g_matviews_note")
    note_value = note.get("value") or ""
    assert "election_seat" in note_value
    assert "uq_gold_election_seat_grain" in note_value


def test_docs_election_seat_gold_layer():  # R25
    for parts in (
        ("docs", "db", "gold.md"),
        (".agents", "architecture.md"),
        (".agents", "data-model.md"),
    ):
        document = _doc(*parts)
        for token in (
            "gold.election_seat",
            "congress_seats.toml",
            "refresh-gold",
            "method",
        ):
            assert token in document, (parts, token)
        assert "dhondt" in document.lower(), (parts, "dhondt")

    gold = _doc("docs", "db", "gold.md")
    for token in ("350", "censo", "LOREG", "escaños", "provincia"):
        assert token in gold, token


def test_docs_election_seat_sources_and_status():  # R26
    sources = _doc(".agents", "data-sources.md")
    for token in ("0702aamm.DAT", "LOREG", "congress_seats.toml", "censo"):
        assert token in sources, token

    ingesta = _doc("docs", "ingestor", "ingesta.md")
    for token in (
        "gold.election_seat",
        "congress_seats.toml",
        "seats.py",
        "refresh-gold",
    ):
        assert token in ingesta, token

    agents = _doc("ingestor", "AGENTS.md")
    for token in (
        "elections/seats.py",
        "congress_seats.toml",
        "gold.election_seat",
        "refresh-gold",
    ):
        assert token in agents, token

    status = _doc(".agents", "status.md")
    for token in ("election_seat", "refresh-gold"):
        assert token in status, token
