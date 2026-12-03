"""gold election seat

Revision ID: b676942fe5f3
Revises: 9620ac451df5
Create Date: 2026-12-03 23:28:24.854803

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b676942fe5f3"
down_revision: str | Sequence[str] | None = "9620ac451df5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Create the computed gold.election_seat table and grant read access."""
    op.create_table(
        "election_seat",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("election_id", sa.Integer(), nullable=False),
        sa.Column("party_id", sa.Integer(), nullable=False),
        sa.Column("province_ine_code", sa.String(length=2), nullable=False),
        sa.Column("method", sa.String(length=30), nullable=False),
        sa.Column("seats", sa.Integer(), nullable=False),
        sa.CheckConstraint("seats > 0", name="election_seat_seats_positive"),
        sa.ForeignKeyConstraint(["election_id"], ["silver.election.id"]),
        sa.ForeignKeyConstraint(["party_id"], ["silver.party.id"]),
        sa.ForeignKeyConstraint(
            ["province_ine_code"], ["silver.province.ine_code"]
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "election_id",
            "method",
            "province_ine_code",
            "party_id",
            name="uq_gold_election_seat_grain",
        ),
        schema="gold",
    )
    op.create_index(
        "ix_gold_election_seat_election_method_party",
        "election_seat",
        ["election_id", "method", "party_id"],
        unique=False,
        schema="gold",
    )
    op.execute("GRANT SELECT ON gold.election_seat TO votoscope_web")


def downgrade() -> None:
    """Drop the computed gold.election_seat table."""
    op.drop_index(
        "ix_gold_election_seat_election_method_party",
        table_name="election_seat",
        schema="gold",
    )
    op.drop_table("election_seat", schema="gold")
