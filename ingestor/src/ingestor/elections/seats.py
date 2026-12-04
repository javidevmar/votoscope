"""Congress seat allocation: reference data, D'Hondt and ``gold.election_seat``.

Official provincial seat counts live in ``data/congress_seats.toml`` (one
entry per Congress election) because LOREG Art. 162 apportions them by
*población de derecho*, not by the electoral census. The allocator is exposed
through a small method registry so future formulas can coexist in the
``method`` column of ``gold.election_seat``.
"""

from __future__ import annotations

import logging
import tomllib
from collections import defaultdict
from collections.abc import Hashable, Mapping, Sequence
from datetime import date
from fractions import Fraction
from pathlib import Path
from typing import Any, Protocol

from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import sessionmaker

from ingestor.errors import IngestError
from ingestor.models import (
    Base,
    Election,
    Municipality,
    PartyElection,
    PollingStation,
    Turnout,
    Vote,
)

logger = logging.getLogger(__name__)

CONGRESS_SEATS_PATH: Path = Path(__file__).parents[1] / "data" / "congress_seats.toml"
CONGRESS_TOTAL_SEATS = 350
CONGRESS_THRESHOLD_NUM = 3
CONGRESS_THRESHOLD_DEN = 100
DEFAULT_METHOD = "dhondt"
SINGLE_SEAT_PROVINCES: frozenset[str] = frozenset({"51", "52"})
ALL_PROVINCE_CODES: frozenset[str] = frozenset(f"{code:02d}" for code in range(1, 53))


class SeatAllocator[K: Hashable](Protocol):
    """A method: party votes and valid votes -> seats per party."""

    def __call__(
        self,
        votes_by_party: Mapping[K, int],
        valid_votes: int,
        total_seats: int,
    ) -> dict[K, int]: ...


def load_congress_seats(
    path: Path = CONGRESS_SEATS_PATH,
) -> dict[date, dict[str, int]]:
    """Load and validate the versioned provincial seat reference data."""
    path = Path(path)
    try:
        payload = tomllib.loads(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, tomllib.TOMLDecodeError) as error:
        raise IngestError(
            f"Cannot read provincial seat reference {path}: {error}"
        ) from error

    elections = payload.get("elections")
    if not isinstance(elections, dict):
        raise IngestError(f"Provincial seat reference {path} has no [elections] table")

    allocation: dict[date, dict[str, int]] = {}
    for key, provinces in elections.items():
        try:
            election_date = date.fromisoformat(key)
        except (TypeError, ValueError) as error:
            raise IngestError(f"Invalid election date {key!r} in {path}") from error
        if not isinstance(provinces, dict):
            raise IngestError(f"Election {key} in {path} is not a province mapping")
        if set(provinces) != ALL_PROVINCE_CODES:
            raise IngestError(
                f"Election {key} in {path} must declare the 52 INE provinces"
            )

        seats: dict[str, int] = {}
        for code, value in provinces.items():
            if isinstance(value, bool) or not isinstance(value, int):
                raise IngestError(
                    f"Election {key} in {path} has a non-integer seat "
                    f"count for province {code}"
                )
            if code in SINGLE_SEAT_PROVINCES and value != 1:
                raise IngestError(
                    f"Election {key} in {path} must give province {code} exactly 1 seat"
                )
            if code not in SINGLE_SEAT_PROVINCES and value < 2:
                raise IngestError(
                    f"Election {key} in {path} must give province {code} "
                    "at least 2 seats"
                )
            seats[code] = value

        total = sum(seats.values())
        if total != CONGRESS_TOTAL_SEATS:
            raise IngestError(
                f"Election {key} in {path} sums {total} seats, not "
                f"{CONGRESS_TOTAL_SEATS}"
            )
        allocation[election_date] = seats

    return allocation


def allocate_dhondt[K: Hashable](
    votes_by_party: Mapping[K, int],
    valid_votes: int,
    total_seats: int,
) -> dict[K, int]:
    """Allocate seats with exact D'Hondt (LOREG Art. 163)."""
    if total_seats <= 0:
        return {}

    eligible = {
        party: votes
        for party, votes in votes_by_party.items()
        if votes > 0
        and votes * CONGRESS_THRESHOLD_DEN >= valid_votes * CONGRESS_THRESHOLD_NUM
    }
    if not eligible:
        return {}

    seats: dict[K, int] = {party: 0 for party in eligible}
    for _ in range(total_seats):
        winner: K | None = None
        winner_score: tuple[Fraction, int] | None = None
        for party, votes in eligible.items():
            score = (Fraction(votes, seats[party] + 1), votes)
            if (
                winner is None
                or winner_score is None
                or score > winner_score
                or (score == winner_score and party < winner)
            ):
                winner = party
                winner_score = score
        assert winner is not None
        seats[winner] += 1

    return {party: count for party, count in seats.items() if count > 0}


_METHODS: dict[str, SeatAllocator] = {"dhondt": allocate_dhondt}


def register_method(name: str, allocator: SeatAllocator) -> None:
    """Register a new allocation method under a stable ``method`` name."""
    key = name.strip() if isinstance(name, str) else ""
    if not key:
        raise IngestError("Seat allocation method name cannot be empty")
    if len(key) > 30:
        raise IngestError("Seat allocation method name cannot exceed 30 characters")
    if key in _METHODS:
        raise IngestError(f"Seat allocation method {key!r} is already registered")
    _METHODS[key] = allocator


def get_method(name: str) -> SeatAllocator:
    """Return the registered allocator, or raise ``IngestError``."""
    try:
        return _METHODS[name]
    except KeyError:
        raise IngestError(f"Unknown seat allocation method {name!r}") from None


def registered_methods() -> tuple[str, ...]:
    """Return the registered method names in registration order."""
    return tuple(_METHODS)


def _provincial_votes(session) -> dict[int, dict[str, dict[int, int]]]:
    rows = session.execute(
        select(
            PartyElection.election_id,
            Municipality.province_ine_code,
            PartyElection.party_id,
            func.sum(Vote.votes),
        )
        .join(Vote, Vote.party_election_id == PartyElection.id)
        .join(PollingStation, PollingStation.id == Vote.polling_station_id)
        .join(Municipality, Municipality.id == PollingStation.municipality_id)
        .join(Election, Election.id == PartyElection.election_id)
        .where(Election.type == "congress")
        .group_by(
            PartyElection.election_id,
            Municipality.province_ine_code,
            PartyElection.party_id,
        )
    ).all()

    votes: dict[int, dict[str, dict[int, int]]] = defaultdict(lambda: defaultdict(dict))
    for election_id, province, party_id, total in rows:
        votes[election_id][province][party_id] = int(total)
    return votes


def _provincial_blank_votes(session) -> dict[int, dict[str, int]]:
    rows = session.execute(
        select(
            Turnout.election_id,
            Municipality.province_ine_code,
            func.sum(Turnout.blank_votes),
        )
        .join(PollingStation, PollingStation.id == Turnout.polling_station_id)
        .join(Municipality, Municipality.id == PollingStation.municipality_id)
        .join(Election, Election.id == Turnout.election_id)
        .where(Election.type == "congress")
        .group_by(Turnout.election_id, Municipality.province_ine_code)
    ).all()

    blanks: dict[int, dict[str, int]] = defaultdict(dict)
    for election_id, province, total in rows:
        blanks[election_id][province] = int(total)
    return blanks


def refresh_election_seats(
    session_factory: sessionmaker,
    *,
    methods: Sequence[str] = (DEFAULT_METHOD,),
    seats_by_election: Mapping[date, Mapping[str, int]] | None = None,
    gold_schema: str = "gold",
) -> int:
    """Recompute ``gold.election_seat`` for the requested methods.

    Only rows whose ``method`` is requested are deleted and rewritten, in one
    transaction, so other registered methods survive untouched.
    """
    allocators = {name: get_method(name) for name in methods}
    reference = (
        load_congress_seats() if seats_by_election is None else seats_by_election
    )

    table = Base.metadata.tables["gold.election_seat"]
    rows: list[dict[str, Any]] = []

    with session_factory() as session:
        elections = session.execute(
            select(Election.id, Election.date).where(Election.type == "congress")
        ).all()
        votes = _provincial_votes(session)
        blanks = _provincial_blank_votes(session)

        for election_id, election_date in elections:
            allocation = reference.get(election_date)
            if allocation is None:
                logger.warning(
                    "No provincial seat reference for Congress election %s; "
                    "skipping gold.election_seat",
                    election_date.isoformat(),
                )
                continue
            for province, party_votes in votes.get(election_id, {}).items():
                total_seats = allocation.get(province)
                if total_seats is None:
                    continue
                valid_votes = sum(party_votes.values()) + blanks.get(
                    election_id, {}
                ).get(province, 0)
                for method, allocator in allocators.items():
                    for party_id, seats in allocator(
                        party_votes, valid_votes, total_seats
                    ).items():
                        if seats <= 0:
                            continue
                        rows.append(
                            {
                                "election_id": election_id,
                                "party_id": party_id,
                                "province_ine_code": province,
                                "method": method,
                                "seats": seats,
                            }
                        )

        rows.sort(
            key=lambda row: (
                row["election_id"],
                row["method"],
                row["province_ine_code"],
                row["party_id"],
            )
        )

        # Preserve surrogate ids on re-runs: upsert unchanged grains in place
        # and delete only the rows of the requested methods that disappeared.
        grains = {
            (
                row["election_id"],
                row["method"],
                row["province_ine_code"],
                row["party_id"],
            )
            for row in rows
        }
        existing = session.execute(
            select(
                table.c.id,
                table.c.election_id,
                table.c.method,
                table.c.province_ine_code,
                table.c.party_id,
            ).where(table.c.method.in_(methods))
        ).all()
        stale_ids = [
            row.id
            for row in existing
            if (
                row.election_id,
                row.method,
                row.province_ine_code,
                row.party_id,
            )
            not in grains
        ]
        if stale_ids:
            session.execute(table.delete().where(table.c.id.in_(stale_ids)))

        if rows:
            statement = pg_insert(table).values(rows)
            session.execute(
                statement.on_conflict_do_update(
                    index_elements=[
                        table.c.election_id,
                        table.c.method,
                        table.c.province_ine_code,
                        table.c.party_id,
                    ],
                    set_={"seats": statement.excluded.seats},
                    where=table.c.seats != statement.excluded.seats,
                )
            )

        session.execute(text(f"ANALYZE {gold_schema}.election_seat"))
        session.commit()

    return len(rows)
