/** Validate an `electionId` query parameter: a positive integer or a RangeError. */
export function parseElectionId(raw: string | null): number {
  if (raw === null || !/^\d+$/.test(raw)) {
    throw new RangeError(`invalid electionId: ${raw}`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`invalid electionId: ${raw}`);
  }
  return value;
}

const SEAT_METHOD_PATTERN = /^[a-z][a-z0-9_]{0,29}$/;

/**
 * Validate the optional seat `method` query parameter: null defaults to
 * `dhondt`, otherwise `^[a-z][a-z0-9_]{0,29}$` or a RangeError.
 */
export function parseSeatMethod(raw: string | null): string {
  if (raw === null) return "dhondt";
  if (!SEAT_METHOD_PATTERN.test(raw)) {
    throw new RangeError(`invalid method: ${raw}`);
  }
  return raw;
}

export type RouteParamsContext = { params: Promise<{ id: string }> };

/**
 * Read the dynamic `id` and the optional `method` query param from a Route
 * Handler request, so detail and series routes do not repeat the boilerplate.
 */
export function readRouteParams(
  params: { id: string },
  request: Request,
): { rawId: string; rawMethod: string | null } {
  return {
    rawId: params.id,
    rawMethod: new URL(request.url).searchParams.get("method"),
  };
}
