# Tests — `election_seats`

Traceability for feature `id 22`. Test owner: `test-generator`; production
owner: `implementer`. Every row names the test(s) that prove the requirement;
the persistent RED/ownership contract is
[`progress/tests_election_seats.md`](../../progress/tests_election_seats.md).

| Requirement | Task | Test(s) |
| --- | --- | --- |
| R1 | T1 | `test_election_seat_metadata_columns`, `test_election_seat_metadata_constraints`, `test_refresh_gold_populates_election_seat` (`ingestor/tests/test_seats.py`) |
| R2 | T7 | `test_migration_creates_gold_election_seat` (`ingestor/tests/test_seats.py`) |
| R3 | T7 | `test_alembic_check_has_no_drift` (`ingestor/tests/test_gold.py`) |
| R4 | T9 | `test_drawio_gold_election_seat_page` (`ingestor/tests/test_seats.py`), `test_drawio_gold_page` (`ingestor/tests/test_gold.py`) |
| R5 | T7 | `test_role_has_usage_and_select_on_every_gold_view` (`ingestor/tests/test_web_role.py`) |
| R6 | T7 | `test_role_cannot_write_or_create_in_gold` (`ingestor/tests/test_web_role.py`) |
| R7 | T1, T3 | `test_reference_file_is_packaged`, `test_reference_file_covers_every_congress_election` (`ingestor/tests/test_seats.py`) |
| R8 | T3 | `test_reference_file_covers_every_congress_election`, `test_reference_file_accepts_valid_election` (`ingestor/tests/test_seats.py`) |
| R9 | T3 | `test_reference_file_rejects_invalid_election[*]`, `test_reference_file_rejects_bad_date`, `test_reference_file_rejects_invalid_toml`, `test_reference_file_rejects_missing_file` (`ingestor/tests/test_seats.py`) |
| R10 | T3 | `test_reference_file_2023_allocation` (`ingestor/tests/test_seats.py`) |
| R11 | T1, T3 | `test_default_method_is_dhondt`, `test_register_method_adds_custom_method`, `test_register_method_rejects_invalid_names[*]`, `test_register_method_rejects_duplicates` (`ingestor/tests/test_seats.py`) |
| R12 | T3 | `test_get_method_rejects_unknown_name` (`ingestor/tests/test_seats.py`) |
| R13 | T3 | `test_dhondt_three_percent_boundary`, `test_dhondt_blank_votes_raise_the_threshold` (`ingestor/tests/test_seats.py`) |
| R14 | T1, T3 | `test_dhondt_allocates_by_exact_quotient`, `test_dhondt_returns_only_parties_with_seats`, `test_dhondt_handles_empty_constituencies` (`ingestor/tests/test_seats.py`) |
| R15 | T3 | `test_dhondt_quotient_tie_goes_to_more_total_votes` (`ingestor/tests/test_seats.py`) |
| R16 | T3 | `test_dhondt_equal_votes_tie_is_deterministic`, `test_refresh_gold_populates_election_seat` (19/18 exact tie, `ingestor/tests/test_seats.py`) |
| R17 | T5 | `test_custom_method_persists_alongside_dhondt` (`ingestor/tests/test_seats.py`) |
| R18 | T5 | `test_2023_national_seat_totals`, `test_live_2023_seat_vector` (`ingestor/tests/test_seats.py`) |
| R19 | T5 | `test_2023_provincial_allocations`, `test_live_2023_seat_vector` (`ingestor/tests/test_seats.py`) |
| R20 | T1, T5 | `test_refresh_gold_populates_election_seat`, `test_refresh_gold_concurrently_populates_election_seat`, `test_ingest_populates_election_seat` (`ingestor/tests/test_seats.py`), `test_refresh_gold_concurrently_emits_concurrently` (`ingestor/tests/test_gold.py`) |
| R21 | T5 | `test_refresh_gold_is_idempotent_for_seats`, `test_refresh_gold_concurrently_is_idempotent_for_seats` (`ingestor/tests/test_seats.py`) |
| R22 | T5 | `test_missing_election_date_warns_and_skips` (`ingestor/tests/test_seats.py`) |
| R23 | T5 | `test_ingest_polls_does_not_touch_election_seat` (`ingestor/tests/test_seats.py`) |
| R24 | T5 | `test_2023_fixture_has_every_province`, `test_2023_national_seat_totals`, `test_2023_provincial_allocations`, `test_live_2023_seat_vector` (`ingestor/tests/test_seats.py`) |
| R25 | T9 | `test_docs_election_seat_gold_layer` (`ingestor/tests/test_seats.py`), `test_docs_gold_contract`, `test_docs_data_model_gold` (`ingestor/tests/test_gold.py`) |
| R26 | T9 | `test_docs_election_seat_sources_and_status` (`ingestor/tests/test_seats.py`), `test_docs_ingesta_and_agents_gold` (`ingestor/tests/test_gold.py`) |
| T1 | T1 | `test_election_seat_metadata_columns`, `test_election_seat_metadata_constraints`, `test_default_method_is_dhondt`, `test_reference_file_is_packaged`, `test_refresh_gold_populates_election_seat`, `test_refresh_gold_concurrently_emits_concurrently` |
| T1 | T2 | Same tests as T1 (GREEN of the walking skeleton; gate evidence in T11) |
| T3 | T3 | `test_reference_file_covers_every_congress_election`, `test_reference_file_2023_allocation`, `test_reference_file_rejects_invalid_election[*]`, `test_reference_file_rejects_bad_date`, `test_reference_file_rejects_invalid_toml`, `test_reference_file_rejects_missing_file`, `test_get_method_rejects_unknown_name`, `test_dhondt_three_percent_boundary`, `test_dhondt_blank_votes_raise_the_threshold`, `test_dhondt_quotient_tie_goes_to_more_total_votes`, `test_dhondt_equal_votes_tie_is_deterministic` |
| T3 | T4 | Same tests as T3 (GREEN of reference validation & D'Hondt edge cases; gate evidence in T11) |
| T5 | T5 | `test_2023_fixture_has_every_province`, `test_2023_national_seat_totals`, `test_2023_provincial_allocations`, `test_live_2023_seat_vector`, `test_custom_method_persists_alongside_dhondt`, `test_refresh_gold_is_idempotent_for_seats`, `test_refresh_gold_concurrently_is_idempotent_for_seats`, `test_missing_election_date_warns_and_skips`, `test_ingest_populates_election_seat`, `test_ingest_polls_does_not_touch_election_seat` |
| T5 | T6 | Same tests as T5 (GREEN of 2023 vector, multi-method & idempotency; gate evidence in T11) |
| T7 | T7 | `test_migration_creates_gold_election_seat`, `test_role_has_usage_and_select_on_every_gold_view`, `test_role_cannot_write_or_create_in_gold`, `test_alembic_check_has_no_drift` |
| T7 | T8 | Same tests as T7 (GREEN of migration, grants & `alembic check`; gate evidence in T11) |
| T9 | T9 | `test_drawio_gold_election_seat_page`, `test_drawio_gold_page`, `test_docs_election_seat_gold_layer`, `test_docs_election_seat_sources_and_status`, `test_docs_gold_contract`, `test_docs_data_model_gold`, `test_docs_ingesta_and_agents_gold` |
| T9 | T10 | Same tests as T9 (GREEN of ERD & documentation; gate evidence in T11) |
| T11 | T11 | Full gate: `uv run pytest`, `uv run alembic check`, `uv run ruff check .`, `./init.sh` (implementation evidence in `progress/impl_election_seats.md`) |
