/**
 * What Orangebeard knows about a test run.
 *
 * - RUNNING: the run is open and can be reported to
 * - FINISHED: the run was finished; its results are still being stored
 * - PROCESSED: the run was finished in the last 24 hours and its results are stored
 * - UNKNOWN: Orangebeard does not know this run (anymore)
 */
export type TestRunState = 'RUNNING' | 'FINISHED' | 'PROCESSED' | 'UNKNOWN';
