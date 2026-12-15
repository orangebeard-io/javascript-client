import { appendFileSync } from 'fs';

import { FinishTestRunResult } from '../models/FinishTestRunResult';

export const RUN_INFO_FILE_VARIABLE = 'ORANGEBEARD_RUN_INFO_FILE';

/**
 * Appends one JSON line per run to the file named by ORANGEBEARD_RUN_INFO_FILE, so a later pipeline step can
 * find the run(s) of this job. Nothing is written when the variable is not set. Failures are logged, never thrown.
 *
 * The keys are kept identical across the Orangebeard clients by hand. Add a schema version when anything starts parsing the line.
 *
 * @param reason only for NOT_STARTED: the HTTP status or error class. Never the token.
 */
export function appendRunInfo(
  result: FinishTestRunResult,
  project: string,
  endpoint: string,
  reason?: string,
): void {
  const file = process.env[RUN_INFO_FILE_VARIABLE];
  if (!file) {
    return;
  }
  try {
    const line: Record<string, unknown> = {
      testRunUUID: result.testRunUUID,
      testRunId: result.testRunId,
      status: result.status,
      url: result.url,
      project,
      endpoint,
    };
    if (reason !== undefined) {
      line.reason = reason;
    }
    // one newline-terminated write in append mode: lines of parallel processes do not interleave
    appendFileSync(file, `${JSON.stringify(line)}\n`, { encoding: 'utf8' });
  } catch (error) {
    console.warn(
      `Orangebeard: could not write the run info to ${file}: ${(error as Error).message}`,
    );
  }
}
