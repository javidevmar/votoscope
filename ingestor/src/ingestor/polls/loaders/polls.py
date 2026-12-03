"""Bronze loader for the Wikipedia polls snapshots: ``bronze.poll_snapshot``.

Contract (see docs/ingestor/ingesta.md, «Comportamiento de ingest-polls»):

- Bronze: the snapshot lives in ``bronze.poll_snapshot`` (one row per revision,
  immutable content; only ``status`` changes: ``registered`` → ``processed`` |
  ``failed``). A local ``.wikitext`` file only feeds the table on first sight.
- Load: ``--from-bronze`` reads pending snapshots in ascending revision order;
  the local path reads a file and reuses its bronze row (or the row with the
  same sha256) without ever overwriting it.
- Revision guard: a snapshot older than ``max(poll.revision_id)`` is ignored
  with a warning unless ``force``.
- Silver: ``ingestor.polls.loaders.silver`` replaces ``poll``/``poll_result``
  and links polls to elections in the same run.
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from ingestor.errors import IngestError
from ingestor.models import Poll, PollSnapshot
from ingestor.polls.adapters.wikipedia_polls import parse_polls
from ingestor.polls.loaders.silver import load_polls, resolve_poll_elections

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class PollsOutcome:
    """Result of one snapshot: its file (None from bronze), status and revision."""

    file: Path | None
    status: str
    revision_id: int


def ingest_polls_bronze(
    session_factory: sessionmaker, force: bool = False
) -> list[PollsOutcome]:
    """Load the snapshots of ``bronze.poll_snapshot``, oldest revision first.

    The election resolution runs first, also without pending snapshots; a
    snapshot error does not abort the remaining ones.
    """
    resolve_poll_elections(session_factory)
    with session_factory() as session:
        revision_ids = list(
            session.scalars(
                select(PollSnapshot.revision_id).order_by(PollSnapshot.revision_id)
            )
        )
    outcomes: list[PollsOutcome] = []
    for revision_id in revision_ids:
        try:
            outcomes.append(_load_snapshot(session_factory, revision_id, force, None))
        except IngestError as error:
            logger.error("revision %s: %s", revision_id, error)
            outcomes.append(PollsOutcome(None, "failed", revision_id))
    return outcomes


def ingest_polls_path(
    session_factory: sessionmaker,
    path: Path,
    raw_dir: Path,
    force: bool = False,
) -> list[PollsOutcome]:
    """Ingest one snapshot file, or every ``.wikitext`` under a directory.

    The election resolution runs first, before deciding what is pending; a
    snapshot error does not abort the remaining files (same as elections).
    """
    if not path.exists():
        raise IngestError(f"path does not exist: {path}")
    resolve_poll_elections(session_factory)
    outcomes: list[PollsOutcome] = []
    for file in _snapshot_files(path, raw_dir):
        try:
            outcomes.append(ingest_snapshot(session_factory, file, raw_dir, force))
        except IngestError as error:
            logger.error("%s: %s", file, error)
            outcomes.append(PollsOutcome(file, "failed", _revision_id(file)))
    return outcomes


def ingest_snapshot(
    session_factory: sessionmaker,
    path: Path,
    raw_dir: Path,
    force: bool = False,
) -> PollsOutcome:
    """Store the file in bronze (first sight) and load its snapshot into silver.

    The revision guard runs before any bronze insert: an older local file
    without ``--force`` is ignored without leaving a row. The revision never
    overwrites an existing bronze row; a file whose content is already stored
    under another revision reuses that row with a warning.
    """
    revision_id = _revision_id(path)
    if _is_older(session_factory, revision_id, force):
        return PollsOutcome(path, "skipped", revision_id)
    data = path.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    wikitext = data.decode("utf-8")
    effective_id = _ensure_snapshot(session_factory, revision_id, wikitext, digest)
    return _load_snapshot(session_factory, effective_id, force, path)


def _ensure_snapshot(
    session_factory: sessionmaker,
    revision_id: int,
    wikitext: str,
    digest: str,
) -> int:
    """Insert the bronze row of a local file (``page=None``); never update one.

    If the sha256 is already stored under another revision, that row is reused
    (the unique constraint forbids a second one) and its id is returned.
    """
    with session_factory() as session:
        if session.get(PollSnapshot, revision_id) is not None:
            return revision_id
        existing = session.scalar(
            select(PollSnapshot).where(PollSnapshot.sha256 == digest)
        )
        if existing is not None:
            logger.warning(
                "content of revision %s is already stored as revision %s; reusing it",
                revision_id,
                existing.revision_id,
            )
            return existing.revision_id
        session.add(
            PollSnapshot(
                revision_id=revision_id,
                page=None,
                wikitext=wikitext,
                sha256=digest,
                status="registered",
            )
        )
        session.commit()
        return revision_id


def _load_snapshot(
    session_factory: sessionmaker,
    revision_id: int,
    force: bool,
    file: Path | None,
) -> PollsOutcome:
    """Guard and load one bronze snapshot into silver; mark its state."""
    with session_factory() as session:
        snapshot = session.get(PollSnapshot, revision_id)
        if snapshot is None:
            raise IngestError(f"revision {revision_id} is not in bronze.poll_snapshot")
        status = snapshot.status
        wikitext = snapshot.wikitext
    label = str(file) if file is not None else f"revision {revision_id}"
    if status == "processed" and not force:
        logger.info("%s: skipped (already processed)", label)
        return PollsOutcome(file, "skipped", revision_id)
    if _is_older(session_factory, revision_id, force):
        return PollsOutcome(file, "skipped", revision_id)

    try:
        rows = parse_polls(wikitext)
        with session_factory() as session:
            load_polls(session, rows, revision_id)
            session.commit()
    except Exception:
        _set_snapshot_status(session_factory, revision_id, "failed")
        raise

    _set_snapshot_status(session_factory, revision_id, "processed")
    logger.info("%s: processed revision %s (%d polls)", label, revision_id, len(rows))
    return PollsOutcome(file, "processed", revision_id)


def _is_older(session_factory: sessionmaker, revision_id: int, force: bool) -> bool:
    """True when ``revision_id`` is older than silver and must be ignored."""
    if force:
        return False
    with session_factory() as session:
        max_revision = session.scalar(select(func.max(Poll.revision_id)))
    if max_revision is None or revision_id >= max_revision:
        return False
    logger.warning(
        "snapshot revision %s is older than the loaded revision %s; "
        "ignored (use --force)",
        revision_id,
        max_revision,
    )
    return True


def _set_snapshot_status(
    session_factory: sessionmaker, revision_id: int, status: str
) -> None:
    """Set the state of one bronze snapshot (separate short transaction)."""
    with session_factory() as session:
        snapshot = session.get(PollSnapshot, revision_id)
        if snapshot is not None:
            snapshot.status = status
            session.commit()


def _snapshot_files(path: Path, raw_dir: Path) -> list[Path]:
    """Snapshot files of ``path`` (a file or a directory), oldest revision first.

    Processing 100 before 101 avoids the guard marking 100 as "older" once 101
    has been loaded.
    """
    files = [path] if path.is_file() else sorted(path.rglob("*.wikitext"))
    raw_root = raw_dir.resolve()
    for file in files:
        if not file.resolve().is_relative_to(raw_root):
            raise IngestError(f"{file} is outside the bronze directory {raw_dir}")
    return sorted(files, key=_revision_id)


def _revision_id(path: Path) -> int:
    """Revision id of a snapshot name (``{revid}.wikitext``), else an error."""
    if path.suffix != ".wikitext" or not path.stem.isdigit():
        raise IngestError(f"snapshot name must be <revision id>.wikitext: {path}")
    return int(path.stem)
