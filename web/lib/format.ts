export const PARTY_FALLBACK_COLOR = "#94a3b8";

const integer = new Intl.NumberFormat("es-ES");
const decimal = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const longDate = new Intl.DateTimeFormat("es-ES", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function formatInteger(value: number): string {
  return integer.format(value);
}

export function formatPercent(value: number | null): string {
  return value === null ? "—" : `${decimal.format(value)} %`;
}

/**
 * pg returns DATE as a local-midnight Date. Read its local calendar components
 * so JSON never drifts a day; date-only strings are parsed as local days too.
 */
function toCalendarDate(value: Date | string): Date {
  if (value instanceof Date) return value;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(value);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function toIsoDateString(value: Date | string): string {
  const date = toCalendarDate(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatDate(value: Date | string): string {
  const date = toCalendarDate(value);
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  return longDate.format(utc);
}

export function formatElectionType(electionType: string): string {
  return electionType === "congress" ? "Congreso" : electionType;
}

const shortDay = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  timeZone: "UTC",
});
const shortMonth = new Intl.DateTimeFormat("es-ES", {
  month: "short",
  timeZone: "UTC",
});
const shortDate = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toUtcCalendarDate(value: Date | string): Date {
  const date = toCalendarDate(value);
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
}

function formatShortDate(value: Date | string): string {
  return shortDate.format(toUtcCalendarDate(value));
}

/**
 * Short es-ES field-work date range without timezone drift: same day or a
 * single bound renders one date, same month collapses to "28–30 oct 2026",
 * same year keeps the year once and different years keep both.
 */
export function formatDateRange(
  start: Date | string | null,
  end: Date | string | null,
): string {
  if (start === null && end === null) return "—";
  if (start === null) return formatShortDate(end as Date | string);
  if (end === null) return formatShortDate(start);

  const startDate = toUtcCalendarDate(start);
  const endDate = toUtcCalendarDate(end);
  if (startDate.getTime() === endDate.getTime()) {
    return formatShortDate(start);
  }

  const sameYear = startDate.getUTCFullYear() === endDate.getUTCFullYear();
  if (!sameYear) {
    return `${formatShortDate(start)} – ${formatShortDate(end)}`;
  }
  if (startDate.getUTCMonth() !== endDate.getUTCMonth()) {
    return `${shortDay.format(startDate)} ${shortMonth.format(startDate)} – ${formatShortDate(end)}`;
  }
  return `${shortDay.format(startDate)}–${formatShortDate(end)}`;
}

/** Seat projection: nulls fall back to the em dash, equal bounds collapse. */
export function formatSeatsRange(
  seatsMin: number | null,
  seatsMax: number | null,
): string {
  if (seatsMin === null && seatsMax === null) return "—";
  if (seatsMin === null) return formatInteger(seatsMax as number);
  if (seatsMax === null || seatsMin === seatsMax) {
    return formatInteger(seatsMin);
  }
  return `${formatInteger(seatsMin)}–${formatInteger(seatsMax)}`;
}
