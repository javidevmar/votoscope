"""``polls/loaders/polls.py`` and the ``ingest-polls`` command.

Real database in isolated test schemas (``conftest.py``); snapshots are copies
of the fixtures in ``fixtures/wikipedia_polls/`` or inline synthetic strings,
never network or ``refs/``.
"""

from __future__ import annotations

import hashlib
import logging
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from ingestor import cli
from ingestor.errors import IngestError
from ingestor.models import (
    AutonomousCommunity,
    Election,
    Ingestion,
    Municipality,
    Party,
    Poll,
    PollResult,
    Pollster,
    Province,
)
from ingestor.parties import load_catalog
from ingestor.polls.adapters.wikipedia_polls import parse_polls
from ingestor.polls.loaders.polls import ingest_polls_path, resolve_poll_elections

FIXTURES = Path(__file__).resolve().parent / "fixtures" / "wikipedia_polls"
REPO_ROOT = Path(__file__).resolve().parents[2]
RAW_SUBDIR = Path("polls") / "wikipedia-en" / "2026-general"


def _write_snapshot(tmp_path: Path, revid: int, wikitext: str) -> Path:
    """A ``{revid}.wikitext`` snapshot under ``tmp_path``'s bronze layout."""
    path = tmp_path / RAW_SUBDIR / f"{revid}.wikitext"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(wikitext, encoding="utf-8")
    return path


def _snapshot(tmp_path: Path, revid: int, fixture: str = "load_small.wikitext") -> Path:
    """Copy a fixture into ``tmp_path`` as ``{revid}.wikitext``."""
    return _write_snapshot(
        tmp_path, revid, (FIXTURES / fixture).read_text(encoding="utf-8")
    )


# --- Test database (T1) -----------------------------------------------------


def test_database_fixture(db):  # test infra
    with db() as session:
        assert session.scalar(select(1)) == 1
        schemas = set(
            session.scalars(text("SELECT schema_name FROM information_schema.schemata"))
        )
    assert {"polls_test_bronze", "polls_test_silver"} <= schemas


# --- Fixtures and helper (T2) -----------------------------------------------


def test_load_fixtures_parse(tmp_path):  # test infra
    path = _snapshot(tmp_path, 200)
    assert path == tmp_path / RAW_SUBDIR / "200.wikitext"
    small = parse_polls(path.read_text(encoding="utf-8"))
    assert [row.pollster_name for row in small] == ["Alpha", "CIS"]
    assert (small[0].fieldwork_start, small[0].fieldwork_end) == (
        date(2026, 10, 1),
        date(2026, 10, 2),
    )
    assert (small[1].fieldwork_start, small[1].fieldwork_end) == (None, None)
    assert small[0].results["pp"].seats_min == 141
    assert small[1].results["pp"].seats_max == 137
    assert small[1].results["salf"].seats_min is None
    other = parse_polls(_snapshot(tmp_path, 100, "load_other.wikitext").read_text())
    assert [row.pollster_name for row in other] == ["Beta"]
    assert other[0].results["psoe"].pct == Decimal("28.4")


def _results(session: Session, poll_id: int) -> dict[str, PollResult]:
    """Results of one poll, keyed by party slug."""
    return {
        party.slug: result
        for result, party in session.execute(
            select(PollResult, Party)
            .join(Party, PollResult.party_id == Party.id)
            .where(PollResult.poll_id == poll_id)
        )
    }


def _use_cli(db, tmp_path, monkeypatch) -> None:
    """Point the CLI at the test factory and a temporary bronze root."""
    monkeypatch.setattr(cli, "SessionLocal", db)
    monkeypatch.setattr(cli, "configure_logging", lambda: None)
    monkeypatch.setattr(cli.settings, "raw_dir", tmp_path)


def _ingest(
    db,
    tmp_path: Path,
    revid: int,
    fixture: str = "load_small.wikitext",
    force: bool = False,
):
    """Load a fixture snapshot into silver through the loader."""
    return ingest_polls_path(
        db, _snapshot(tmp_path, revid, fixture), tmp_path, force=force
    )


def _add_snapshot(
    session: Session,
    revision_id: int,
    wikitext: str,
    page: str | None = None,
    status: str = "registered",
):
    """Add one bronze snapshot row on an open session (imported here for RED)."""
    from ingestor.models import PollSnapshot

    snapshot = session.get(PollSnapshot, revision_id)
    if snapshot is None:
        snapshot = PollSnapshot(
            revision_id=revision_id,
            page=page,
            wikitext=wikitext,
            sha256=hashlib.sha256(wikitext.encode("utf-8")).hexdigest(),
            status=status,
        )
        session.add(snapshot)
        session.flush()
    return snapshot


def _seed_bronze(
    db,
    revision_id: int,
    fixture: str = "load_small.wikitext",
    page: str | None = None,
    status: str = "registered",
) -> str:
    """Seed a bronze snapshot from a fixture (silver tests: no local file)."""
    wikitext = (FIXTURES / fixture).read_text(encoding="utf-8")
    with db() as session:
        _add_snapshot(session, revision_id, wikitext, page=page, status=status)
        session.commit()
    return wikitext


def _ingest_bronze(db, force: bool = False):
    """``ingest_polls_bronze`` (imported inside the test helper, not at import)."""
    from ingestor.polls.loaders.polls import ingest_polls_bronze

    return ingest_polls_bronze(db, force=force)


# --- Happy path: CLI registers and loads (T3: R1, R3-R8, R23, R25) ----------


def test_cli_registers_and_loads(db, tmp_path, monkeypatch):  # R1, R3-R8, R23, R25
    snapshot = _snapshot(tmp_path, 200)
    _use_cli(db, tmp_path, monkeypatch)

    assert cli.main(["ingest-polls", str(snapshot)]) == 0

    with db() as session:
        from ingestor.models import PollSnapshot

        (bronze,) = session.scalars(select(PollSnapshot))
        assert bronze.revision_id == 200
        assert bronze.page is None  # the local path does not invent the title
        assert bronze.wikitext == snapshot.read_text(encoding="utf-8")
        assert bronze.sha256 == hashlib.sha256(snapshot.read_bytes()).hexdigest()
        assert bronze.status == "processed"
        assert list(session.scalars(select(Ingestion))) == []

        pollsters = {row.slug: row for row in session.scalars(select(Pollster))}
        assert set(pollsters) == {"alpha", "cis"}
        assert pollsters["alpha"].name == "Alpha"
        assert pollsters["cis"].name == "CIS"

        parties = {row.slug: row for row in session.scalars(select(Party))}
        assert set(parties) == {"pp", "psoe", "salf"}
        catalog = load_catalog()
        assert parties["salf"].name == "Se Acabó La Fiesta"
        assert parties["pp"].name == catalog.lookup("PP").name
        assert parties["psoe"].name == catalog.lookup("PSOE").name

        polls = {row.source: row for row in session.scalars(select(Poll))}
        assert set(polls) == {"Alpha/Medio", "CIS (Target Point)"}
        alpha, cis = polls["Alpha/Medio"], polls["CIS (Target Point)"]
        assert alpha.pollster_id == pollsters["alpha"].id
        assert alpha.election_type == "congress"
        assert alpha.election_id is None
        assert alpha.revision_id == 200
        assert (alpha.media, alpha.reestimator) == ("Medio", None)
        assert (alpha.fieldwork_start, alpha.fieldwork_end) == (
            date(2026, 10, 1),
            date(2026, 10, 2),
        )
        assert alpha.sample_size == 1000
        assert alpha.turnout == Decimal("67.6")
        assert cis.pollster_id == pollsters["cis"].id
        assert cis.revision_id == 200
        assert (cis.media, cis.reestimator) == (None, "Target Point")
        assert (cis.fieldwork_start, cis.fieldwork_end) == (None, None)
        assert cis.sample_size is None
        assert cis.turnout is None

        alpha_results = _results(session, alpha.id)
        assert set(alpha_results) == {"pp", "psoe", "salf"}
        assert alpha_results["pp"].pct == Decimal("32.6")
        assert (alpha_results["pp"].seats_min, alpha_results["pp"].seats_max) == (
            141,
            141,
        )
        assert alpha_results["salf"].pct == Decimal("3.2")
        assert (alpha_results["salf"].seats_min, alpha_results["salf"].seats_max) == (
            0,
            0,
        )
        cis_results = _results(session, cis.id)
        assert (cis_results["pp"].seats_min, cis_results["pp"].seats_max) == (135, 137)
        assert cis_results["psoe"].pct == Decimal("29.5")
        assert (cis_results["salf"].seats_min, cis_results["salf"].seats_max) == (
            None,
            None,
        )


# --- Source drift: colspan rows and the FA/FV fichas (T1, T7, T9) ------------


def test_load_synthetic_colspan_snapshot(db, tmp_path, caplog):  # R1, R3, R4, R6
    with caplog.at_level(logging.WARNING):
        (outcome,) = _ingest(db, tmp_path, 200, "synthetic_colspan.wikitext")
    assert outcome.status == "processed"
    assert "column count mismatch" not in caplog.text

    with db() as session:
        polls = {poll.source: poll for poll in session.scalars(select(Poll))}
        assert set(polls) == {
            "Alpha/Medio",
            "CIS (Target Point)",
            "More in Common",
        }
        # parse_signature roles land in poll.media / poll.reestimator (R6).
        assert (
            polls["Alpha/Medio"].media,
            polls["Alpha/Medio"].reestimator,
        ) == ("Medio", None)
        assert (
            polls["CIS (Target Point)"].media,
            polls["CIS (Target Point)"].reestimator,
        ) == (None, "Target Point")
        assert (
            polls["More in Common"].media,
            polls["More in Common"].reestimator,
        ) == (None, None)

        results = _results(session, polls["Alpha/Medio"].id)
        assert results["fa"].pct == Decimal("5.0")
        assert results["fv"].pct == Decimal("5.0")
        assert (results["fa"].seats_min, results["fa"].seats_max) == (5, 5)
        assert (results["fv"].seats_min, results["fv"].seats_max) == (5, 5)


def test_load_fa_fv_columns_catalog_colors(db, tmp_path, caplog):  # R7
    with caplog.at_level(logging.WARNING):
        (outcome,) = ingest_polls_path(
            db,
            _write_snapshot(
                tmp_path,
                200,
                _table(
                    ("Alpha/Medio", "1 Oct", "1,000", "67.6", "30.0", "5.0", "3.0"),
                    parties=("PP", "FA", "FV"),
                ),
            ),
            tmp_path,
        )
    assert outcome.status == "processed"
    assert "unknown party column" not in caplog.text

    with db() as session:
        parties = {party.slug: party for party in session.scalars(select(Party))}
        assert (parties["fa"].name, parties["fa"].color) == ("FA", "#F07901")
        assert (parties["fv"].name, parties["fv"].color) == ("FV", "#E84D00")
        (poll,) = session.scalars(select(Poll))
        results = _results(session, poll.id)
        assert results["fa"].pct == Decimal("5.0")
        assert results["fv"].pct == Decimal("3.0")


# --- Reuse and replacement (T5: R3, R4, R7) ---------------------------------


def test_existing_party_and_pollster_reused(db, tmp_path):  # R3, R4
    with db() as session:
        pollster = Pollster(name="Alpha Custom", slug="alpha")
        party = Party(name="Partido Popular Custom", slug="pp")
        session.add_all([pollster, party])
        session.commit()
        pollster_id, party_id = pollster.id, party.id

    _ingest(db, tmp_path, 200)

    with db() as session:
        pollsters = {row.slug: row for row in session.scalars(select(Pollster))}
        assert set(pollsters) == {"alpha", "cis"}
        assert pollsters["alpha"].id == pollster_id
        assert pollsters["alpha"].name == "Alpha Custom"
        parties = {row.slug: row for row in session.scalars(select(Party))}
        assert set(parties) == {"pp", "psoe", "salf"}
        assert parties["pp"].id == party_id
        assert parties["pp"].name == "Partido Popular Custom"


def test_replacement_deletes_previous_polls(db, tmp_path):  # R7
    _ingest(db, tmp_path, 200)
    _ingest(db, tmp_path, 300, "load_other.wikitext")

    with db() as session:
        polls = list(session.scalars(select(Poll)))
        assert [poll.source for poll in polls] == ["Beta/Medio"]
        assert polls[0].revision_id == 300
        results = list(session.scalars(select(PollResult)))
        assert {result.pct for result in results} == {
            Decimal("28.4"),
            Decimal("33.1"),
        }
        pollsters = {row.slug for row in session.scalars(select(Pollster))}
        assert pollsters == {"alpha", "cis", "beta"}
        parties = {row.slug for row in session.scalars(select(Party))}
        assert parties == {"pp", "psoe", "salf"}


def test_reload_roles_is_idempotent(db, tmp_path):  # R14
    _ingest(db, tmp_path, 200)
    with db() as session:
        before = sorted(
            (poll.source, poll.media, poll.reestimator)
            for poll in session.scalars(select(Poll))
        )
        count = session.scalar(select(func.count()).select_from(Poll))
    assert before == [
        ("Alpha/Medio", "Medio", None),
        ("CIS (Target Point)", None, "Target Point"),
    ]

    (outcome,) = _ingest(db, tmp_path, 200, force=True)
    assert outcome.status == "processed"

    with db() as session:
        after = sorted(
            (poll.source, poll.media, poll.reestimator)
            for poll in session.scalars(select(Poll))
        )
        assert session.scalar(select(func.count()).select_from(Poll)) == count
    assert after == before


# --- Bronze reads: --from-bronze and the local path (T1, T9: R12-R19, R23) ---


def test_from_bronze_processes_pending_in_ascending_order(db):  # R12
    from ingestor.models import PollSnapshot

    # Insertion order is the reverse of the revision order: a descending run
    # would process 300 first and then skip 200 as "older than" the loaded max.
    _seed_bronze(db, 300, "load_other.wikitext")
    _seed_bronze(db, 200)

    outcomes = _ingest_bronze(db)

    assert [(outcome.revision_id, outcome.status) for outcome in outcomes] == [
        (200, "processed"),
        (300, "processed"),
    ]
    with db() as session:
        assert [
            snapshot.revision_id
            for snapshot in session.scalars(
                select(PollSnapshot).order_by(PollSnapshot.revision_id)
            )
        ] == [200, 300]
        assert {
            snapshot.status for snapshot in session.scalars(select(PollSnapshot))
        } == {"processed"}
        assert [poll.revision_id for poll in session.scalars(select(Poll))] == [300]
        assert [poll.source for poll in session.scalars(select(Poll))] == ["Beta/Medio"]


def test_ingest_from_bronze_loads_silver(db):  # R12, R18
    _seed_bronze(db, 200, page="Opinion polling")

    (outcome,) = _ingest_bronze(db)

    assert (outcome.revision_id, outcome.status, outcome.file) == (
        200,
        "processed",
        None,
    )
    with db() as session:
        polls = list(session.scalars(select(Poll).order_by(Poll.id)))
        assert [poll.revision_id for poll in polls] == [200, 200]
        assert [poll.source for poll in polls] == ["Alpha/Medio", "CIS (Target Point)"]
        assert {pollster.slug for pollster in session.scalars(select(Pollster))} == {
            "alpha",
            "cis",
        }


def test_ingest_marks_snapshot_processed(db):  # R13
    from ingestor.models import PollSnapshot

    _seed_bronze(db, 200)

    _ingest_bronze(db)

    with db() as session:
        assert session.get(PollSnapshot, 200).status == "processed"


def test_cli_from_bronze_flag(db, tmp_path, monkeypatch):  # R12, R23
    _seed_bronze(db, 200)
    _use_cli(db, tmp_path, monkeypatch)

    assert cli.main(["ingest-polls", "--from-bronze"]) == 0

    with db() as session:
        assert [poll.revision_id for poll in session.scalars(select(Poll))] == [
            200,
            200,
        ]


def test_lineage_join_returns_page_and_wikitext(db):  # R19
    wikitext = _seed_bronze(
        db, 200, page="Opinion polling for the 2026 Spanish general election"
    )
    _ingest_bronze(db)

    with db() as session:
        from ingestor.models import PollSnapshot

        rows = session.execute(
            select(
                Poll.source,
                PollSnapshot.page,
                PollSnapshot.wikitext,
                PollSnapshot.sha256,
            )
            .join(PollSnapshot, PollSnapshot.revision_id == Poll.revision_id)
            .where(Poll.revision_id == 200)
        ).all()

    assert len(rows) == 2
    assert {row.page for row in rows} == {
        "Opinion polling for the 2026 Spanish general election"
    }
    assert {row.wikitext for row in rows} == {wikitext}
    assert {row.sha256 for row in rows} == {
        hashlib.sha256(wikitext.encode("utf-8")).hexdigest()
    }


def test_ingest_file_path_still_loads(db, tmp_path):  # R15
    (outcome,) = _ingest(db, tmp_path, 200)

    assert (outcome.revision_id, outcome.status) == (200, "processed")
    with db() as session:
        assert [poll.revision_id for poll in session.scalars(select(Poll))] == [
            200,
            200,
        ]


def test_file_ingest_creates_bronze_snapshot_page_null(db, tmp_path):  # R16
    from ingestor.models import PollSnapshot

    snapshot = _snapshot(tmp_path, 200)

    _ingest(db, tmp_path, 200)

    with db() as session:
        bronze = session.get(PollSnapshot, 200)
        assert bronze.page is None
        assert bronze.wikitext == snapshot.read_text(encoding="utf-8")
        assert bronze.sha256 == hashlib.sha256(snapshot.read_bytes()).hexdigest()
        assert bronze.status == "processed"


def test_file_ingest_reuses_snapshot_by_sha(db, tmp_path, caplog):  # R16
    from ingestor.models import PollSnapshot

    _snapshot(tmp_path, 200)
    _ingest(db, tmp_path, 200)
    # A copied file under another revision id: same sha256, no second bronze row.
    _snapshot(tmp_path, 201)

    with caplog.at_level(logging.WARNING):
        (outcome,) = _ingest(db, tmp_path, 201)

    assert outcome.revision_id == 200
    assert any(record.levelno == logging.WARNING for record in caplog.records)
    with db() as session:
        assert len(list(session.scalars(select(PollSnapshot)))) == 1


def test_file_ingest_uses_bronze_content_not_file(db, tmp_path):  # R17
    from ingestor.models import PollSnapshot

    snapshot = _snapshot(tmp_path, 200)
    original = snapshot.read_text(encoding="utf-8")
    _ingest(db, tmp_path, 200)
    with db() as session:
        stored = session.get(PollSnapshot, 200)
        before = (stored.wikitext, stored.sha256, stored.page)

    # A modified file must not overwrite the snapshot: the reload parses bronze.
    snapshot.write_text(
        _table(("Beta/Other", "1 Oct", "1,000", "67.6", "30.0", "20.0")),
        encoding="utf-8",
    )
    (outcome,) = _ingest(db, tmp_path, 200, force=True)

    assert (outcome.revision_id, outcome.status) == (200, "processed")
    with db() as session:
        stored = session.get(PollSnapshot, 200)
        assert (stored.wikitext, stored.sha256, stored.page) == before
        assert stored.wikitext == original
        polls = list(session.scalars(select(Poll)))
        assert {poll.source for poll in polls} == {"Alpha/Medio", "CIS (Target Point)"}


def test_poll_ingest_does_not_touch_bronze_ingestion(db, tmp_path):  # R24
    with db() as session:
        session.add(
            Ingestion(
                file_path="congreso/x.DAT",
                sha256="0" * 64,
                size_bytes=1,
                source="congreso",
                status="processed",
            )
        )
        session.commit()
        ingestion_id = session.scalar(select(Ingestion.id))

    _ingest(db, tmp_path, 200)
    _seed_bronze(db, 300, "load_other.wikitext")
    _ingest_bronze(db)

    with db() as session:
        (ingestion,) = session.scalars(select(Ingestion))
        assert ingestion.id == ingestion_id
        assert ingestion.file_path == "congreso/x.DAT"


# --- Revision guard (T7: R9, R10, R11) --------------------------------------


def test_skip_processed(db, tmp_path, monkeypatch, caplog):  # R9, R25
    _ingest(db, tmp_path, 200)
    with db() as session:
        before = [poll.id for poll in session.scalars(select(Poll).order_by(Poll.id))]

    _use_cli(db, tmp_path, monkeypatch)
    with caplog.at_level(logging.INFO):
        assert (
            cli.main(["ingest-polls", str(tmp_path / RAW_SUBDIR / "200.wikitext")]) == 0
        )
    assert "skipped" in caplog.text

    with db() as session:
        from ingestor.models import PollSnapshot

        after = [poll.id for poll in session.scalars(select(Poll).order_by(Poll.id))]
        assert after == before
        assert len(list(session.scalars(select(PollSnapshot)))) == 1


def test_guard_ignores_older_revision(db, tmp_path, monkeypatch, caplog):  # R20, R25
    from ingestor.models import PollSnapshot

    _ingest(db, tmp_path, 200)
    old = _snapshot(tmp_path, 100, "load_other.wikitext")

    _use_cli(db, tmp_path, monkeypatch)
    with caplog.at_level(logging.WARNING):
        assert cli.main(["ingest-polls", str(old)]) == 0
    assert "older than" in caplog.text

    with db() as session:
        polls = list(session.scalars(select(Poll)))
        assert [poll.revision_id for poll in polls] == [200, 200]
        assert [poll.source for poll in polls] == ["Alpha/Medio", "CIS (Target Point)"]
        # The guard runs before bronze: an ignored local file leaves no row.
        assert [
            snapshot.revision_id for snapshot in session.scalars(select(PollSnapshot))
        ] == [200]


def test_force_reloads_processed_and_older(db, tmp_path):  # R11
    _ingest(db, tmp_path, 200)
    (outcome,) = _ingest(db, tmp_path, 200, force=True)
    assert outcome.status == "processed"
    (outcome,) = _ingest(db, tmp_path, 100, "load_other.wikitext", force=True)
    assert outcome.status == "processed"

    with db() as session:
        polls = list(session.scalars(select(Poll)))
        assert [poll.revision_id for poll in polls] == [100]
        assert [poll.source for poll in polls] == ["Beta/Medio"]


def test_guard_ignores_older_bronze_revision(db, tmp_path, monkeypatch, caplog):  # R20
    _ingest(db, tmp_path, 200)
    _seed_bronze(db, 100, "load_other.wikitext")
    _use_cli(db, tmp_path, monkeypatch)

    with caplog.at_level(logging.WARNING):
        assert cli.main(["ingest-polls", "--from-bronze"]) == 0

    assert "older than" in caplog.text
    with db() as session:
        assert [poll.revision_id for poll in session.scalars(select(Poll))] == [
            200,
            200,
        ]


def test_reprocess_same_revision_no_duplicates(db, tmp_path, monkeypatch):  # R21
    from ingestor.models import PollSnapshot

    _seed_bronze(db, 200)
    _use_cli(db, tmp_path, monkeypatch)
    assert cli.main(["ingest-polls", "--from-bronze"]) == 0
    with db() as session:
        before = (
            len(list(session.scalars(select(PollSnapshot)))),
            len(list(session.scalars(select(Poll)))),
            len(list(session.scalars(select(PollResult)))),
        )
        stored = session.get(PollSnapshot, 200)
        content = (stored.wikitext, stored.sha256)

    assert cli.main(["ingest-polls", "--from-bronze", "--force"]) == 0

    with db() as session:
        after = (
            len(list(session.scalars(select(PollSnapshot)))),
            len(list(session.scalars(select(Poll)))),
            len(list(session.scalars(select(PollResult)))),
        )
        stored = session.get(PollSnapshot, 200)
        assert (stored.wikitext, stored.sha256, stored.status) == (
            *content,
            "processed",
        )
    assert after == before


# --- Election resolution (T9: R12-R16, R24) ---------------------------------


def _seed_geography(db) -> None:
    with db() as session:
        session.add(AutonomousCommunity(ine_code="01", name="Testland"))
        session.flush()
        session.add(
            Province(
                ine_code="01",
                autonomous_community_ine_code="01",
                name="Test Province",
            )
        )
        session.flush()
        session.add(
            Municipality(ine_code="01001", province_ine_code="01", name="Testville")
        )
        session.commit()


def _add_poll(
    session: Session, fieldwork_end: date | None, election_type: str = "congress"
) -> Poll:
    # The FK requires the bronze snapshot of every directly seeded poll.
    _add_snapshot(session, 1, "manual poll snapshot", status="processed")
    pollster = session.scalar(select(Pollster).where(Pollster.slug == "manual"))
    if pollster is None:
        pollster = Pollster(name="Manual", slug="manual")
        session.add(pollster)
        session.flush()
    poll = Poll(
        pollster_id=pollster.id,
        source="Manual/Test",
        election_type=election_type,
        fieldwork_start=fieldwork_end,
        fieldwork_end=fieldwork_end,
        sample_size=1000,
        turnout=None,
        revision_id=1,
    )
    session.add(poll)
    session.flush()
    return poll


def test_resolution_links_after_fieldwork(db):  # R12
    _seed_geography(db)
    with db() as session:
        municipality_id = session.scalar(select(Municipality.id))
        session.add_all(
            [
                Election(type="congress", date=date(2026, 10, 11)),  # same day
                Election(type="congress", date=date(2026, 11, 1)),  # first after
                Election(type="congress", date=date(2027, 5, 1)),
                Election(
                    type="congress",
                    date=date(2026, 10, 15),
                    autonomous_community_ine_code="01",
                ),
                Election(
                    type="congress",
                    date=date(2026, 10, 20),
                    municipality_id=municipality_id,
                ),
                Election(type="senate", date=date(2026, 10, 12)),
            ]
        )
        poll = _add_poll(session, date(2026, 10, 11))
        session.commit()
        poll_id = poll.id

    assert resolve_poll_elections(db) == 1

    with db() as session:
        expected = session.scalar(
            select(Election.id).where(Election.date == date(2026, 11, 1))
        )
        assert session.get(Poll, poll_id).election_id == expected


def test_resolution_leaves_unmatched_and_null_fieldwork(db):  # R13, R14
    _seed_geography(db)
    with db() as session:
        session.add(Election(type="congress", date=date(2027, 5, 1)))
        past = _add_poll(session, date(2028, 1, 1))
        unknown = _add_poll(session, None)
        session.commit()
        past_id, unknown_id = past.id, unknown.id

    assert resolve_poll_elections(db) == 0

    with db() as session:
        assert session.get(Poll, past_id).election_id is None
        assert session.get(Poll, unknown_id).election_id is None


def test_resolution_runs_without_pending_snapshots(
    db, tmp_path, monkeypatch
):  # R15, R24, R25
    _seed_geography(db)
    with db() as session:
        session.add(Election(type="congress", date=date(2027, 5, 1)))
        poll = _add_poll(session, date(2026, 10, 11))
        session.commit()
        poll_id = poll.id

    (tmp_path / "polls").mkdir()
    _use_cli(db, tmp_path, monkeypatch)
    assert cli.main(["ingest-polls"]) == 0

    with db() as session:
        assert session.get(Poll, poll_id).election_id is not None


def test_from_bronze_without_pending_still_resolves_elections(
    db, tmp_path, monkeypatch
):  # R22
    _seed_geography(db)
    with db() as session:
        session.add(Election(type="congress", date=date(2027, 5, 1)))
        poll = _add_poll(session, date(2026, 10, 11))
        session.commit()
        poll_id = poll.id

    _use_cli(db, tmp_path, monkeypatch)
    assert cli.main(["ingest-polls", "--from-bronze"]) == 0

    with db() as session:
        assert session.get(Poll, poll_id).election_id is not None


def test_resolution_is_idempotent(db):  # R16
    _seed_geography(db)
    with db() as session:
        session.add(Election(type="congress", date=date(2027, 5, 1)))
        poll = _add_poll(session, date(2026, 10, 11))
        session.commit()
        poll_id = poll.id

    assert resolve_poll_elections(db) == 1
    with db() as session:
        linked = session.get(Poll, poll_id).election_id
        session.add(Election(type="congress", date=date(2026, 12, 1)))
        session.commit()

    assert resolve_poll_elections(db) == 0
    with db() as session:
        assert session.get(Poll, poll_id).election_id == linked


# --- Validations and failure (T11: R17-R22) ---------------------------------


def _table(*rows: tuple[str, ...], parties: tuple[str, ...] = ("PP", "PSOE")) -> str:
    """A minimal polls table (fixed columns + party columns) with the given rows."""
    header = (
        "====Voting intention estimates====\n"
        "=====2026=====\n"
        '{| class="wikitable"\n'
        "|-\n"
        "! Polling firm/Commissioner\n"
        "! Fieldwork date\n"
        "! Sample size\n"
        "! Turnout\n" + "".join(f"! {party}\n" for party in parties)
    )
    body = "".join("|-\n" + "".join(f"| {cell}\n" for cell in row) for row in rows)
    return header + body + "|}\n"


def _assert_failed(db, tmp_path, revid, wikitext, caplog, message) -> None:
    """Load a bad snapshot: failed outcome, message and failed bronze state."""
    from ingestor.models import PollSnapshot

    bad = _write_snapshot(tmp_path, revid, wikitext)
    with caplog.at_level(logging.ERROR):
        (outcome,) = ingest_polls_path(db, bad, tmp_path)
    assert outcome.status == "failed"
    assert message in caplog.text
    with db() as session:
        snapshot = session.get(PollSnapshot, outcome.revision_id)
        assert snapshot is not None
        assert snapshot.status == "failed"


def _assert_silver_intact(db) -> None:
    """The previous good load (revision 200) is still the only silver content."""
    with db() as session:
        polls = list(session.scalars(select(Poll)))
        assert [poll.revision_id for poll in polls] == [200, 200]
        assert [poll.source for poll in polls] == ["Alpha/Medio", "CIS (Target Point)"]


def test_missing_signature_fails(db, tmp_path, caplog):  # R17, R22
    _ingest(db, tmp_path, 200)
    _assert_failed(
        db,
        tmp_path,
        300,
        _table(("", "1 Oct", "1,000", "67.6", "30.0", "28.0")),
        caplog,
        "no signature",
    )
    _assert_failed(
        db,
        tmp_path,
        301,
        _table(("/(Medio)", "1 Oct", "1,000", "67.6", "30.0", "28.0")),
        caplog,
        "no signature",
    )
    _assert_silver_intact(db)


def test_fewer_than_two_parties_fails(db, tmp_path, caplog):  # R18, R22
    _ingest(db, tmp_path, 200)
    _assert_failed(
        db,
        tmp_path,
        300,
        _table(("Alpha/Medio", "1 Oct", "1,000", "67.6", "30.0", "?")),
        caplog,
        "fewer than two parties",
    )
    _assert_silver_intact(db)


def test_pct_turnout_and_seats_out_of_range_fail(db, tmp_path, caplog):  # R19, R22
    _ingest(db, tmp_path, 200)
    _assert_failed(
        db,
        tmp_path,
        300,
        _table(("Alpha/Medio", "1 Oct", "1,000", "67.6", "150", "28.0")),
        caplog,
        "out of range",
    )
    _assert_failed(
        db,
        tmp_path,
        301,
        _table(
            (
                "Alpha/Medio",
                "1 Oct",
                "1,000",
                "67.6",
                "30.0<br/>{{font|size=75%|font=Verdana|text=400}}",
                "28.0",
            )
        ),
        caplog,
        "out of range",
    )
    _assert_failed(
        db,
        tmp_path,
        302,
        _table(
            (
                "Alpha/Medio",
                "1 Oct",
                "1,000",
                "67.6",
                "30.0<br/>{{font|size=75%|font=Verdana|text=200/100}}",
                "28.0",
            )
        ),
        caplog,
        "out of range",
    )
    _assert_failed(
        db,
        tmp_path,
        303,
        _table(("Alpha/Medio", "1 Oct", "1,000", "101", "30.0", "28.0")),
        caplog,
        "out of range",
    )
    _assert_silver_intact(db)


def test_pct_sum_warns_and_loads(db, tmp_path, caplog):  # R20
    _ingest(db, tmp_path, 200)
    with caplog.at_level(logging.WARNING):
        (outcome,) = ingest_polls_path(
            db,
            _write_snapshot(
                tmp_path,
                300,
                _table(("Alpha/Medio", "1 Oct", "1,000", "67.6", "60.0", "45.0")),
            ),
            tmp_path,
        )
    assert outcome.status == "processed"
    assert "percentages add up to" in caplog.text
    with db() as session:
        (poll,) = session.scalars(select(Poll))
        assert poll.revision_id == 300
        assert len(_results(session, poll.id)) == 2


def test_empty_snapshot_fails_and_keeps_silver(db, tmp_path, caplog):  # R21, R22
    _ingest(db, tmp_path, 200)
    _assert_failed(db, tmp_path, 300, "== Nothing to see ==\n", caplog, "no polls")
    _assert_silver_intact(db)


def test_ingest_failure_marks_failed_and_keeps_silver(
    db, tmp_path, monkeypatch, caplog
):  # R14
    from ingestor.models import PollSnapshot

    _ingest(db, tmp_path, 200)
    with db() as session:
        _add_snapshot(
            session,
            300,
            _table(("", "1 Oct", "1,000", "67.6", "30.0", "28.0")),
        )
        session.commit()
    _use_cli(db, tmp_path, monkeypatch)

    with caplog.at_level(logging.ERROR):
        assert cli.main(["ingest-polls", "--from-bronze"]) == 1

    assert "no signature" in caplog.text
    with db() as session:
        assert session.get(PollSnapshot, 300).status == "failed"
        assert session.get(PollSnapshot, 200).status == "processed"
        polls = list(session.scalars(select(Poll)))
        assert [poll.revision_id for poll in polls] == [200, 200]
        assert [poll.source for poll in polls] == ["Alpha/Medio", "CIS (Target Point)"]


# --- Paths and exit codes (T13: R25-R28) ------------------------------------


def test_missing_path_raises(db, tmp_path):  # R26
    with pytest.raises(IngestError):
        ingest_polls_path(db, tmp_path / "nope", tmp_path)


def test_snapshot_outside_raw_dir_raises(db, tmp_path):  # R27
    snapshot = _snapshot(tmp_path, 200)
    with pytest.raises(IngestError):
        ingest_polls_path(db, snapshot, tmp_path / "raw")


def test_bad_snapshot_filename_raises(db, tmp_path):  # R28
    bad = tmp_path / RAW_SUBDIR / "notarevid.wikitext"
    bad.parent.mkdir(parents=True, exist_ok=True)
    bad.write_text("irrelevant", encoding="utf-8")
    with pytest.raises(IngestError):
        ingest_polls_path(db, bad, tmp_path)


def test_cli_exit_codes(db, tmp_path, monkeypatch):  # R25
    _use_cli(db, tmp_path, monkeypatch)
    bad = _write_snapshot(tmp_path, 300, "== Nothing to see ==\n")
    assert cli.main(["ingest-polls", str(bad)]) == 1
    bad.unlink()
    assert cli.main(["ingest-polls"]) == 0


def test_directory_processes_in_revision_order(db, tmp_path):  # R23
    _snapshot(tmp_path, 99, "load_other.wikitext")
    _snapshot(tmp_path, 200)
    outcomes = ingest_polls_path(db, tmp_path / "polls", tmp_path)
    assert [(outcome.revision_id, outcome.status) for outcome in outcomes] == [
        (99, "processed"),
        (200, "processed"),
    ]
    with db() as session:
        polls = list(session.scalars(select(Poll)))
        assert [poll.revision_id for poll in polls] == [200, 200]


def test_cli_default_path_processes_recursively(db, tmp_path, monkeypatch):  # R24
    _snapshot(tmp_path, 200)
    _use_cli(db, tmp_path, monkeypatch)
    assert cli.main(["ingest-polls"]) == 0
    with db() as session:
        assert len(list(session.scalars(select(Poll)))) == 2


# --- Unknown party labels (R31) ---------------------------------------------


def test_unknown_label_creates_party_with_warning(db, tmp_path, caplog):  # R31
    with caplog.at_level(logging.WARNING):
        (outcome,) = ingest_polls_path(
            db,
            _write_snapshot(
                tmp_path,
                200,
                _table(
                    ("Alpha/Medio", "1 Oct", "1,000", "67.6", "30.0", "5.0"),
                    parties=("PP", "ZZ"),
                ),
            ),
            tmp_path,
        )
    assert outcome.status == "processed"
    assert "unknown party label" in caplog.text
    assert "ZZ" in caplog.text
    with db() as session:
        zz = session.scalar(select(Party).where(Party.slug == "zz"))
        assert zz.name == "ZZ"
        zz_id = zz.id
        (poll,) = session.scalars(select(Poll))
        assert _results(session, poll.id)["zz"].pct == Decimal("5.0")

    (outcome,) = ingest_polls_path(
        db,
        _write_snapshot(
            tmp_path,
            201,
            _table(
                ("Alpha/Medio", "1 Oct", "1,000", "67.6", "31.0", "5.0"),
                parties=("PP", "ZZ"),
            ),
        ),
        tmp_path,
    )
    assert outcome.status == "processed"
    with db() as session:
        (reused,) = session.scalars(select(Party).where(Party.slug == "zz"))
        assert reused.id == zz_id


# --- Documentation (T15: R29, R30) ------------------------------------------


def test_docs_ingesta():  # R29
    docs = (REPO_ROOT / "docs" / "ingestor" / "ingesta.md").read_text(encoding="utf-8")
    for needle in (
        "ingest-polls",
        "wikipedia-en",
        "revision_id",
        "failed",
        "pollster",
        "poll_result",
        "media",
        "reestimator",
        "idempotente",
        "--force",
        "poll_snapshot",
        "--from-bronze",
    ):
        assert needle in docs


def test_docs_ingestor_agents():  # R30, R28
    docs = (REPO_ROOT / "ingestor" / "AGENTS.md").read_text(encoding="utf-8")
    assert "ingest-polls" in docs
    assert "polls.py" in docs
    assert "reestimador" in docs
    assert "poll_snapshot" in docs
    assert "--from-bronze" in docs
