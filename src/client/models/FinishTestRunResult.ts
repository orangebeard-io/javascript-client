import { UUID } from 'crypto';

/**
 * What Orangebeard answered to a finish request.
 *
 * - ACCEPTED: the run is known and will be finished (not "finished" yet)
 * - QUEUED: the start is still being processed; unconfirmed
 * - ALREADY_FINISHED: the run was finished earlier (remembered for 24h)
 * - NOT_FOUND: Orangebeard does not know this run; nothing was recorded
 * - NOT_STARTED: client side, the run could not be started so there was nothing to finish
 * - UNKNOWN: no usable answer (older server, unreadable body, unknown status, finish skipped)
 */
export type FinishTestRunStatus =
  | 'ACCEPTED'
  | 'QUEUED'
  | 'ALREADY_FINISHED'
  | 'NOT_FOUND'
  | 'NOT_STARTED'
  | 'UNKNOWN';

export type FinishTestRunResult = {
  testRunUUID: UUID | null;
  /** null when Orangebeard does not know the id (yet) */
  testRunId: number | null;
  status: FinishTestRunStatus;
  /** link to the run in Orangebeard; null when the id is not known */
  url: string | null;
};
