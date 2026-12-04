import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PARTY_FALLBACK_COLOR,
  formatDate,
  formatElectionType,
  formatInteger,
  formatPercent,
  toIsoDateString,
} from "../lib/format.ts";

// R7, R10, R24: stable fallback colour for parties without a curated one.
test("PARTY_FALLBACK_COLOR is the Stitch muted slate", () => {
  assert.equal(PARTY_FALLBACK_COLOR, "#94a3b8");
});

// R7, R10, R24: integers use the es-ES grouping separator.
test("formatInteger formats numbers in es-ES", () => {
  assert.equal(formatInteger(24743612), "24.743.612");
  assert.equal(formatInteger(350), "350");
  assert.equal(formatInteger(0), "0");
});

// R7, R10, R24: two decimals, an "es-ES" comma and "—" for null.
test("formatPercent uses es-ES decimals and the em-dash fallback", () => {
  assert.equal(formatPercent(70.4), "70,40 %");
  assert.equal(formatPercent(66.04), "66,04 %");
  assert.equal(formatPercent(0), "0,00 %");
  assert.equal(formatPercent(100), "100,00 %");
  assert.equal(formatPercent(null), "—");
});

// R7, R19, R24: calendar dates never drift by a day (local Date from pg).
test("toIsoDateString extracts the local calendar day as YYYY-MM-DD", () => {
  assert.equal(toIsoDateString(new Date(2023, 6, 23)), "2023-07-23");
  assert.equal(toIsoDateString(new Date(2019, 10, 10)), "2019-11-10");
  assert.equal(toIsoDateString(new Date(2023, 0, 5)), "2023-01-05");
  assert.equal(toIsoDateString(new Date(2023, 11, 31, 23, 59, 59)), "2023-12-31");
  assert.equal(toIsoDateString("2023-07-23T00:00:00"), "2023-07-23");
});

// R7, R24: long Spanish date without timezone drift at day boundaries.
test("formatDate renders the long es-ES date without timezone drift", () => {
  assert.equal(formatDate(new Date(2023, 6, 23)), "23 de julio de 2023");
  assert.equal(formatDate(new Date(2019, 10, 10)), "10 de noviembre de 2019");
  assert.equal(formatDate(new Date(2023, 11, 31, 23, 59, 59)), "31 de diciembre de 2023");
  assert.equal(formatDate("2023-07-23T00:00:00"), "23 de julio de 2023");
});

// R7, R24: known election types are translated; unknown ones stay raw.
test("formatElectionType maps congress and keeps unknown types verbatim", () => {
  assert.equal(formatElectionType("congress"), "Congreso");
  assert.equal(formatElectionType("european"), "european");
  assert.equal(formatElectionType(""), "");
});
