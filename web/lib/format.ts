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
