import { logger } from "../../../../../lib/logging.ts";
import { getPollRowsById } from "../../../_lib/gold.ts";
import { handleGetPollDetail } from "../../../_lib/polls.ts";

export const dynamic = "force-dynamic";

type PollDetailRouteContext = { params: Promise<{ id: string }> };

export async function GET(
  _request: Request,
  context: PollDetailRouteContext,
): Promise<Response> {
  const { id } = await context.params;
  return handleGetPollDetail(id, { getPollRowsById }, logger);
}
