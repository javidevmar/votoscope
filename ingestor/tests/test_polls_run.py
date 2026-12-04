"""Bronze lineage and run documents for the polls real load.

``test_snapshot_present_and_registered_processed`` is read-only (SELECT): it
checks the local bronze snapshot and its ``silver.poll`` lineage, and skips
without a snapshot in ``data/raw/`` or a reachable Postgres (CI has neither);
the real load is the implementer's CLI run, documented in
``docs/ingestor/polls-run.md``. The document tests pin the versioned run report
and source section, so they always run.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from sqlalchemy import create_engine, func, select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from ingestor.models import Poll, PollSnapshot
from ingestor.settings import settings

REPO_ROOT = Path(__file__).resolve().parents[2]
RAW_SUBDIR = Path("polls") / "wikipedia-en" / "2026-general"


def _newest_snapshot() -> tuple[int, Path]:
    """Newest ``{revid}.wikitext`` under ``RAW_DIR/polls/...``; skip if none."""
    directory = settings.raw_dir / RAW_SUBDIR
    snapshots = sorted(directory.glob("*.wikitext"), key=lambda path: int(path.stem))
    if not snapshots:
        pytest.skip("no polls snapshot in data/raw/ (local run only)")
    path = snapshots[-1]
    return int(path.stem), path


def _real_session() -> Session:
    """Session over ``settings.database_url``; skip when Postgres is down."""
    engine = create_engine(settings.database_url)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except OperationalError:
        engine.dispose()
        pytest.skip("Postgres is not reachable (docker compose up -d --wait)")
    return Session(engine)


# --- Snapshot and bronze (T1: R1, R2) ---------------------------------------


def test_snapshot_present_and_registered_processed():  # R1, R2, R13, R19
    revision_id, path = _newest_snapshot()
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    wikitext = path.read_text(encoding="utf-8")

    with _real_session() as session:
        snapshot = session.get(PollSnapshot, revision_id)
        assert snapshot is not None
        assert snapshot.sha256 == digest
        assert snapshot.wikitext == wikitext

        loaded = session.scalar(
            select(func.count())
            .select_from(Poll)
            .where(Poll.revision_id == revision_id)
        )
        linked = session.scalar(
            select(func.count())
            .select_from(Poll)
            .join(PollSnapshot, PollSnapshot.revision_id == Poll.revision_id)
            .where(Poll.revision_id == revision_id)
        )

    assert revision_id > 0
    assert snapshot.status == "processed"
    assert loaded > 0
    assert linked == loaded


# --- Run report (T3: R7-R11) -----------------------------------------------


def _report() -> str:
    return (REPO_ROOT / "docs" / "ingestor" / "polls-run.md").read_text(
        encoding="utf-8"
    )


def test_docs_polls_run_completeness():  # R7, R8, R9, R10 (020)
    text = _report()
    for needle in (
        "fetch-polls",
        "ingest-polls",
        "Completitud",
        "1383194971",
        "588",
        "603",
        "colspan",
        "cabecera",
        "separadora",
        "resultado",
        "Lead",
        "Fuera de alcance",
        "FA",
        "FV",
        "66–67",  # U+2013: the adapter warning literal
        "select count(*)",
        "silver.poll",
        "silver.poll_result",
        "bronze.ingestion",
        "revision_id",
        "oldid=",
    ):
        assert needle in text


def test_docs_polls_run_cotejo():  # R11
    section = _report().split("## Cotejo", 1)[1].split("\n## ", 1)[0]
    rows = [
        line
        for line in section.splitlines()
        if line.startswith("|") and "%" in line and "escañ" in line
    ]
    assert len(rows) >= 5


# --- Source section (T5: R12-R15) ------------------------------------------


def _data_sources() -> str:
    return (REPO_ROOT / ".agents" / "data-sources.md").read_text(encoding="utf-8")


def test_docs_data_sources():  # R12, R15
    text = _data_sources()
    for needle in (
        "Sondeos (Wikipedia)",
        "Opinion polling for the 2026 Spanish general election",
        "wikitext",
        "{revid}.wikitext",
        "data/raw/polls/wikipedia-en/2026-general/",
        "bronze.poll_snapshot",
        "fetch-polls",
        "ingest-polls",
        "polls-run.md",
        "../docs/ingestor/polls-run.md",
        "CC BY-SA",
        "oldid=",
    ):
        assert needle in text
    # the relative link from .agents/ must not climb out of the repo
    assert "../../docs/ingestor/polls-run.md" not in text


def test_docs_data_sources_quirks():  # R13, R14 (018), R11 (020)
    text = _data_sources()
    for needle in (
        "rowspan",
        "colspan",
        "fila vacía",
        "CIS",
        "cabecera",
        "2026 (with Broad Front)",
        "2026 (before Broad Front)",
        "separador",
        "resultado",
        "Lead",
        "FA",
        "FV",
        "cruce de año",
        "<2.0",
        "fecha de publicación",
        "participación",
        "reestimador",
        "Encuestadora/Medio",
        "paréntesis",
    ):
        assert needle in text
