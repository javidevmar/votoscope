"""Fetch the fixed-revision wikitext snapshot of the polls page.

The current revision is resolved through the MediaWiki API, the wikitext is
downloaded from ``index.php?oldid=…&action=raw`` and stored in
``bronze.poll_snapshot``, so the snapshot is pinned to a revision. The HTTP
transport is ``urllib`` and injectable; the database comes from the CLI session
factory.
"""

from __future__ import annotations

import hashlib
import json
import logging
from collections.abc import Callable
from http.client import IncompleteRead
from typing import IO, NamedTuple
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from ingestor.errors import IngestError
from ingestor.models import PollSnapshot

logger = logging.getLogger(__name__)

Opener = Callable[..., IO[bytes]]  # compatible with urllib.request.urlopen

DEFAULT_PAGE = "Opinion polling for the 2026 Spanish general election"
API_URL = "https://en.wikipedia.org/w/api.php"
RAW_URL = "https://en.wikipedia.org/w/index.php"
USER_AGENT = "votoscope-ingestor/0.1 (https://github.com/javidevmar/votoscope)"
TIMEOUT_SECONDS = 30
ATTEMPTS = 2  # the initial attempt plus one retry


class FetchOutcome(NamedTuple):
    """Result of a fetch: resolved revision and whether it was downloaded."""

    revid: int
    timestamp: str
    downloaded: bool


def parse_revision_response(payload: bytes) -> tuple[int, str]:
    """Return ``(revid, timestamp)`` of the first page's current revision."""
    data = json.loads(payload)
    pages = data.get("query", {}).get("pages") or []
    page = pages[0] if pages else {}
    revisions = page.get("revisions") or []
    if page.get("missing") or not revisions:
        raise IngestError("API response without a revision (missing page?)")
    revision = revisions[0]
    return revision["revid"], revision["timestamp"]


def _api_url(page: str) -> str:
    """Resolution URL: current revision id and timestamp for ``page``."""
    params = {
        "action": "query",
        "prop": "revisions",
        "rvprop": "ids|timestamp",
        "redirects": "1",
        "format": "json",
        "formatversion": "2",
        "titles": page,
    }
    return f"{API_URL}?{urlencode(params)}"


def _raw_url(revid: int) -> str:
    """Download URL of a fixed revision: canonical wikitext, not HTML."""
    return f"{RAW_URL}?{urlencode({'oldid': revid, 'action': 'raw'})}"


def _request(url: str, opener: Opener | None) -> bytes:
    """GET ``url`` with the project User-Agent, a timeout and one retry."""
    opener = opener or urlopen
    request = Request(url, headers={"User-Agent": USER_AGENT})
    last_error: OSError | IncompleteRead | None = None
    for attempt in range(ATTEMPTS):
        try:
            with opener(request, timeout=TIMEOUT_SECONDS) as response:
                return response.read()
        except (OSError, IncompleteRead) as error:
            last_error = error
            if attempt + 1 < ATTEMPTS:
                logger.warning("request failed (%s); retrying once", url)
    raise IngestError(
        f"request failed after {ATTEMPTS} attempts: {url}"
    ) from last_error


def resolve_revision(page: str, opener: Opener | None = None) -> tuple[int, str]:
    """Resolve the current revision of ``page`` as ``(revid, timestamp)``."""
    revid, timestamp = parse_revision_response(_request(_api_url(page), opener))
    logger.info("resolved page=%s revid=%s timestamp=%s", page, revid, timestamp)
    return revid, timestamp


def download_wikitext(revid: int, opener: Opener | None = None) -> bytes:
    """Download the wikitext of a fixed revision."""
    return _request(_raw_url(revid), opener)


def fetch_snapshot(
    page: str = DEFAULT_PAGE,
    *,
    session_factory: sessionmaker,
    opener: Opener | None = None,
) -> FetchOutcome:
    """Resolve, download and store the snapshot of ``page``'s current revision.

    A revision already in bronze is up to date (one API call, no download). A
    new revision whose content is already stored under another revision is not
    duplicated (``sha256`` is unique). A failed download leaves no row.
    """
    revid, timestamp = resolve_revision(page, opener)
    with session_factory() as session:
        if session.get(PollSnapshot, revid) is not None:
            logger.info("snapshot up to date: revision %s", revid)
            return FetchOutcome(revid, timestamp, downloaded=False)

    data = download_wikitext(revid, opener)
    digest = hashlib.sha256(data).hexdigest()
    wikitext = data.decode("utf-8")
    with session_factory() as session:
        existing = session.scalar(
            select(PollSnapshot).where(PollSnapshot.sha256 == digest)
        )
        if existing is not None:
            logger.info("content already stored as revision %s", existing.revision_id)
            return FetchOutcome(revid, timestamp, downloaded=False)
        session.add(
            PollSnapshot(
                revision_id=revid,
                page=page,
                wikitext=wikitext,
                sha256=digest,
                status="registered",
            )
        )
        session.commit()
    logger.info("downloaded snapshot revision %s", revid)
    return FetchOutcome(revid, timestamp, downloaded=True)
