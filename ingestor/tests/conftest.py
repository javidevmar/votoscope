"""Shared test fixtures: a session-scoped throwaway PostgreSQL database.

The polls loader needs a real database (transactions, CHECK constraints,
foreign keys, NUMERIC), so tests run against a temporary database
(``votoscope_test_<pid>``) created from ``settings.database_url`` with the real
``bronze``/``silver``/``gold`` schemas inside it. Only the maintenance database
(``postgres``) and the temporary one are used: the application database and its
schemas are never touched. Without a reachable Postgres the database tests skip
(CI provides the service).
"""

from __future__ import annotations

import os

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from ingestor.gold import index_ddl, matview_ddl, view_ddl
from ingestor.models import Base
from ingestor.settings import settings

# The temporary database has real schemas, so the mapping is the identity;
# test_gold.py imports it to address ``gold`` in its assertions.
TEST_SCHEMAS = {
    "bronze": "bronze",
    "silver": "silver",
    "gold": "gold",
}

# The gold relations are read-only: they are created from gold.matview_ddl(),
# gold.index_ddl() and gold.view_ddl(), never by create_all. The matviews are
# snapshots: tests refresh them before reading (see ``_rows`` in test_gold.py).
BASE_TABLES = [
    table
    for table in Base.metadata.sorted_tables
    if not (table.info.get("view") or table.info.get("matview"))
]


def _temp_database_url() -> URL:
    """URL of this session's throwaway database, next to the configured one."""
    url = make_url(settings.database_url)
    return url.set(database=f"votoscope_test_{os.getpid()}")


def _drop_database(engine, database: str) -> None:
    with engine.connect() as connection:
        connection.execute(text(f'DROP DATABASE IF EXISTS "{database}" WITH (FORCE)'))


@pytest.fixture(scope="session")
def polls_engine():
    """Engine on a throwaway database with the real ``bronze``/``silver``/``gold``."""
    url = _temp_database_url()
    database = url.database
    maintenance = create_engine(
        url.set(database="postgres"), isolation_level="AUTOCOMMIT"
    )
    try:
        with maintenance.connect() as connection:
            connection.execute(text("SELECT 1"))
    except OperationalError:
        maintenance.dispose()
        pytest.skip("Postgres is not reachable (docker compose up -d --wait)")

    try:
        _drop_database(maintenance, database)
        with maintenance.connect() as connection:
            connection.execute(text(f'CREATE DATABASE "{database}"'))
    finally:
        maintenance.dispose()

    engine = create_engine(url)
    try:
        with engine.begin() as connection:
            for schema in TEST_SCHEMAS.values():
                connection.execute(text(f"CREATE SCHEMA {schema}"))
        Base.metadata.create_all(engine, tables=BASE_TABLES)
        with engine.begin() as connection:
            for statement in matview_ddl(
                gold_schema=TEST_SCHEMAS["gold"], silver_schema=TEST_SCHEMAS["silver"]
            ).values():
                connection.exec_driver_sql(statement)
            for statement in index_ddl(gold_schema=TEST_SCHEMAS["gold"]).values():
                connection.exec_driver_sql(statement)
            for statement in view_ddl(
                gold_schema=TEST_SCHEMAS["gold"], silver_schema=TEST_SCHEMAS["silver"]
            ).values():
                connection.exec_driver_sql(statement)
        yield engine
    finally:
        engine.dispose()
        cleanup = create_engine(
            url.set(database="postgres"), isolation_level="AUTOCOMMIT"
        )
        try:
            _drop_database(cleanup, database)
        finally:
            cleanup.dispose()


@pytest.fixture()
def db(polls_engine):
    """Session factory against the temporary database, emptied before each test."""
    factory = sessionmaker(bind=polls_engine, expire_on_commit=False)
    with factory() as session:
        for table in reversed(BASE_TABLES):
            session.execute(table.delete())
        session.commit()
    return factory
