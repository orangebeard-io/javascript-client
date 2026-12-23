import { UUID } from 'crypto';
import nock from 'nock';

import OrangebeardClient from '../src/client/OrangebeardClient';
import { StartTestRun } from '../src/client/models/StartTestRun';

const baseURL = 'https://fake-orangebeard.test/acme';
const api = '/listener/v3/my%20project';
const RUN = '11111111-1111-1111-1111-111111111111' as UUID;
const NEW_RUN = '22222222-2222-2222-2222-222222222222' as UUID;
const start = { testSetName: 'set', startTime: new Date().toISOString() } as StartTestRun;

const newClient = () =>
  new OrangebeardClient(baseURL, 'token', 'my project', undefined, { retryBaseDelayMs: 1 });

describe('getTestRunState', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    nock.cleanAll();
    jest.restoreAllMocks();
  });

  it.each(['RUNNING', 'FINISHED', 'PROCESSED', 'UNKNOWN'])('returns %s', async (state) => {
    nock(baseURL, { reqheaders: { authorization: 'Bearer token' } })
      .get(`${api}/test-run/state/${RUN}`)
      .reply(200, { state });

    expect(await newClient().getTestRunState(RUN)).toBe(state);
  });

  it.each([
    ['an unknown state', { state: 'SOMETHING_NEW' }],
    ['an empty body', undefined],
    ['a page of a gateway', '<html>gateway</html>'],
  ])('returns null for %s', async (_name, body) => {
    nock(baseURL)
      .get(`${api}/test-run/state/${RUN}`)
      .reply(200, body as nock.Body);

    expect(await newClient().getTestRunState(RUN)).toBeNull();
  });

  it.each([401, 403, 404, 500])('returns null for HTTP %d and keeps reporting', async (status) => {
    nock(baseURL).get(`${api}/test-run/state/${RUN}`).times(10).reply(status);
    nock(baseURL).post(`${api}/test-run/start`).reply(201, JSON.stringify(NEW_RUN));
    const client = newClient();

    expect(await client.getTestRunState(RUN)).toBeNull();
    expect(await client.startTestRun(start)).toBe(NEW_RUN);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('returns null when Orangebeard cannot be reached', async () => {
    nock(baseURL)
      .get(`${api}/test-run/state/${RUN}`)
      .times(10)
      .replyWithError(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }));

    expect(await newClient().getTestRunState(RUN)).toBeNull();
  });

  describe('deadline', () => {
    /** Makes the 10 second deadline pass after 50 ms; other timers are left alone. */
    const shortenDeadline = () => {
      const original = global.setTimeout;
      jest
        .spyOn(global, 'setTimeout')
        .mockImplementation(((callback: () => void, ms?: number) =>
          original(callback, ms === 10_000 ? 50 : ms)) as typeof setTimeout);
    };

    const elapsed = async (lookup: Promise<unknown>) => {
      const startedAt = Date.now();
      expect(await lookup).toBeNull();
      return Date.now() - startedAt;
    };

    it('gives up when the answer takes too long', async () => {
      shortenDeadline();
      nock(baseURL)
        .get(`${api}/test-run/state/${RUN}`)
        .delay(3000)
        .reply(200, { state: 'RUNNING' });

      expect(await elapsed(newClient().getTestRunState(RUN))).toBeLessThan(1000);
    });

    it('gives up while backing off before a retry', async () => {
      shortenDeadline();
      nock(baseURL).get(`${api}/test-run/state/${RUN}`).times(10).reply(500);
      const client = new OrangebeardClient(baseURL, 'token', 'my project', undefined, {
        retryBaseDelayMs: 1500,
      });

      expect(await elapsed(client.getTestRunState(RUN))).toBeLessThan(1000);
    });

    it('gives up while waiting for a free request slot, without sending the request later', async () => {
      shortenDeadline();
      nock(baseURL).post(`${api}/test-run/start`).delay(1500).reply(201, JSON.stringify(NEW_RUN));
      const state = nock(baseURL)
        .get(`${api}/test-run/state/${RUN}`)
        .reply(200, { state: 'RUNNING' });
      const client = new OrangebeardClient(baseURL, 'token', 'my project', undefined, {
        maxConcurrentRequests: 1,
        requestTimeoutMs: 9_000, // the default equals the shortened deadline
      });
      const started = client.startTestRun(start);

      expect(await elapsed(client.getTestRunState(RUN))).toBeLessThan(1000);
      expect(await started).toBe(NEW_RUN);

      // the abandoned lookup must have given its slot back
      nock(baseURL).post(`${api}/test-run/start`).reply(201, JSON.stringify(NEW_RUN));
      expect(await client.startTestRun(start)).toBe(NEW_RUN);
      expect(state.isDone()).toBe(false);
    });
  });

  it('stops when pending requests are abandoned, and frees its request slot', async () => {
    nock(baseURL).get(`${api}/test-run/state/${RUN}`).delay(3000).reply(200, { state: 'RUNNING' });
    nock(baseURL)
      .put(`${api}/test-run/finish/${RUN}`)
      .reply(200, { testRunUUID: RUN, testRunId: 1, status: 'ACCEPTED' });
    const client = new OrangebeardClient(baseURL, 'token', 'my project', undefined, {
      maxConcurrentRequests: 1,
    });

    const startedAt = Date.now();
    const lookup = client.getTestRunState(RUN);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    client.abandonPendingRequests();

    expect(await lookup).toBeNull();
    await client.finishTestRun(RUN, { endTime: new Date().toISOString() });
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });
});
