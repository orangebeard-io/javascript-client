import { UUID } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import nock from 'nock';

import OrangebeardClient from '../src/client/OrangebeardClient';
import OrangebeardAsyncV3Client from '../src/client/OrangebeardAsyncV3Client';
import { StartTestRun } from '../src/client/models/StartTestRun';
import { OrangebeardParameters } from '../src/client/models/OrangebeardParameters';

const baseURL = 'https://fake-orangebeard.test/acme';
const project = 'my project';
const api = '/listener/v3/my%20project';
const token = 'super-secret-token-should-never-be-written';
const RUN = '11111111-1111-1111-1111-111111111111' as UUID;
const finish = { endTime: new Date().toISOString() };
const start = { testSetName: 'set', startTime: new Date().toISOString() } as StartTestRun;

describe('finish result and run info file', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ob-run-info-'));
    file = path.join(dir, 'run-info.jsonl');
    process.env.ORANGEBEARD_RUN_INFO_FILE = file;
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    delete process.env.ORANGEBEARD_RUN_INFO_FILE;
    fs.rmSync(dir, { recursive: true, force: true });
    nock.cleanAll();
    jest.restoreAllMocks();
  });

  const finishWith = async (status: number, body?: unknown) => {
    nock(baseURL).put(`${api}/test-run/finish/${RUN}`).reply(status, body as nock.Body);
    return new OrangebeardClient(baseURL, token, project).finishTestRun(RUN, finish);
  };

  const lines = () =>
    fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l));

  it('gives the id and a link for an accepted finish and logs it', async () => {
    const result = await finishWith(200, { testRunUUID: RUN, testRunId: 1234, status: 'ACCEPTED' });

    expect(result).toEqual({
      testRunUUID: RUN,
      testRunId: 1234,
      status: 'ACCEPTED',
      url: 'https://fake-orangebeard.test/acme/p/my%20project/test-results/1234',
    });
    expect(console.log).toHaveBeenCalledWith(
      'Orangebeard: test run 1234 recorded: https://fake-orangebeard.test/acme/p/my%20project/test-results/1234',
    );
  });

  it.each(['QUEUED', 'ALREADY_FINISHED', 'NOT_FOUND'])('understands %s', async (status) => {
    expect((await finishWith(200, { testRunId: null, status })).status).toBe(status);
  });

  it('warns for NOT_FOUND', async () => {
    await finishWith(200, { status: 'NOT_FOUND' });

    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('not known by Orangebeard'));
  });

  it('maps an empty body (older server) to UNKNOWN', async () => {
    expect((await finishWith(200)).status).toBe('UNKNOWN');
  });

  it('maps an unknown status to UNKNOWN and ignores unknown fields', async () => {
    const result = await finishWith(200, { status: 'SOMETHING_NEW', testRunId: 9, extra: { a: 1 } });

    expect(result.status).toBe('UNKNOWN');
  });

  it('maps an unreadable body to UNKNOWN without throwing', async () => {
    expect((await finishWith(200, '<html>gateway</html>')).status).toBe('UNKNOWN');
    expect((await finishWith(200, [1, 2])).status).toBe('UNKNOWN');
  });

  it('does not let a server claim the client side status', async () => {
    expect((await finishWith(200, { status: 'NOT_STARTED' })).status).toBe('UNKNOWN');
  });

  it('writes nothing when the variable is not set', async () => {
    delete process.env.ORANGEBEARD_RUN_INFO_FILE;

    await finishWith(200, { testRunId: 1, status: 'ACCEPTED' });

    expect(fs.existsSync(file)).toBe(false);
  });

  it('appends one line per run with exactly the documented keys', async () => {
    await finishWith(200, { testRunId: 1, status: 'ACCEPTED' });
    await finishWith(200, { status: 'NOT_FOUND' });

    const written = lines();
    expect(written).toHaveLength(2);
    expect(Object.keys(written[0])).toEqual([
      'testRunUUID',
      'testRunId',
      'status',
      'url',
      'project',
      'endpoint',
    ]);
    expect(written[0]).toMatchObject({
      testRunUUID: RUN,
      testRunId: 1,
      status: 'ACCEPTED',
      project: 'my project',
      endpoint: baseURL,
    });
    expect(written[1].status).toBe('NOT_FOUND');
  });

  it('does not break the finish when the file cannot be written', async () => {
    process.env.ORANGEBEARD_RUN_INFO_FILE = path.join(dir, 'missing-dir', 'run-info.jsonl');

    const result = await finishWith(200, { testRunId: 1, status: 'ACCEPTED' });

    expect(result.status).toBe('ACCEPTED');
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('could not write the run info'));
  });

  it('writes no line when the finish fails', async () => {
    const result = await finishWith(500);

    expect(result.status).toBe('UNKNOWN');
    expect(fs.existsSync(file)).toBe(false);
  });

  it('writes a NOT_STARTED line with the reason, never the token, when the start failed', async () => {
    const config: OrangebeardParameters = {
      endpoint: baseURL,
      token,
      project,
      testset: 'set',
    };
    nock(baseURL).post(`${api}/test-run/start`).reply(401, { message: 'Unauthorized' });
    const client = new OrangebeardAsyncV3Client(config);
    const run = client.startTestRun(start);

    const result = await client.finishTestRun(run, finish);

    expect(result.status).toBe('NOT_STARTED');
    const [line] = lines();
    expect(line).toMatchObject({
      testRunUUID: null,
      testRunId: null,
      status: 'NOT_STARTED',
      reason: 'HTTP 401',
      project: 'my project',
      endpoint: baseURL,
    });
    expect(fs.readFileSync(file, 'utf8')).not.toContain(token);
  });
});
