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

/**
 * Reads a new `lib/format.ts` export only when it exists, so the RED phase
 * fails with the missing function contract instead of a link-time error.
 */
async function requiredFormatFunction<T>(name: string): Promise<T> {
  const format = (await import("../lib/format.ts")) as Record<string, unknown>;
  const value = format[name];
  assert.equal(typeof value, "function", `format.ts debe exportar ${name}`);
  return value as T;
}

// R4, R16: field-work dates render as a short es-ES range without timezone
// drift, collapsing same-day and missing bounds to a single day.
test("formatDateRange joins field-work dates in short es-ES", async () => {
  const formatDateRange = await requiredFormatFunction<
    (start: Date | string | null, end: Date | string | null) => string
  >("formatDateRange");

  assert.equal(
    formatDateRange(new Date(2026, 9, 27), new Date(2026, 9, 27)),
    "27 oct 2026",
    "mismo día",
  );
  assert.equal(
    formatDateRange(new Date(2026, 9, 28), new Date(2026, 9, 30)),
    "28–30 oct 2026",
    "mismo mes y año",
  );
  assert.equal(
    formatDateRange(new Date(2026, 9, 27), null),
    "27 oct 2026",
    "solo inicio",
  );
  assert.equal(
    formatDateRange(null, new Date(2026, 9, 27)),
    "27 oct 2026",
    "solo fin",
  );
  assert.equal(
    formatDateRange("2026-10-27", "2026-10-27"),
    "27 oct 2026",
    "acepta ISO sin deriva horaria",
  );
  assert.equal(formatDateRange(null, null), "—", "sin fechas");
});

// R4, R16: ranges across months and years keep both years and use the
// Node ≥ 24 es-ES abbreviations ("sept").
test("formatDateRange spans months and years", async () => {
  const formatDateRange = await requiredFormatFunction<
    (start: Date | string | null, end: Date | string | null) => string
  >("formatDateRange");

  assert.equal(
    formatDateRange(new Date(2026, 8, 1), new Date(2026, 9, 25)),
    "1 sept – 25 oct 2026",
    "distinto mes, mismo año",
  );
  assert.equal(
    formatDateRange(new Date(2025, 11, 29), new Date(2026, 0, 5)),
    "29 dic 2025 – 5 ene 2026",
    "cruce de año",
  );
});

// R4, R16: a seat projection collapses equal or missing bounds and keeps the
// en-dash range when the projection is a band.
test("formatSeatsRange collapses equal bounds and renders the em dash", async () => {
  const formatSeatsRange = await requiredFormatFunction<
    (seatsMin: number | null, seatsMax: number | null) => string
  >("formatSeatsRange");

  assert.equal(formatSeatsRange(null, null), "—", "sin escaños");
  assert.equal(formatSeatsRange(133, 133), "133", "proyección exacta");
  assert.equal(formatSeatsRange(133, null), "133", "solo mínimo");
  assert.equal(formatSeatsRange(null, 133), "133", "solo máximo");
  assert.equal(formatSeatsRange(114, 118), "114–118", "rango");
  assert.equal(formatSeatsRange(0, 0), "0", "cero es un valor real");
});
