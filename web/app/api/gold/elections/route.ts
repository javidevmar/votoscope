import { logger } from "../../../../lib/logging.ts";
import { handleListElections } from "../../_lib/elections.ts";
import { getElections } from "../../_lib/gold.ts";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return handleListElections({ getElections }, logger);
}
