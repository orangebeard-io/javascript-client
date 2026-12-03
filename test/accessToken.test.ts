import nock from 'nock';

import OrangebeardClient from '../src/client/OrangebeardClient';
import { Attachment } from '../src/client/models/Attachment';
import { StartTestRun } from '../src/client/models/StartTestRun';

const baseURL = 'https://fake-orangebeard.test';
const project = 'my-project';
const personalToken = 'obp_Abc123-def_456';

const testRun = { testSetName: 'Some test set', startTime: new Date().toISOString() } as StartTestRun;

const attachment = {
  file: { name: 'a.txt', content: Buffer.from('data'), contentType: 'text/plain' },
  metaData: {},
} as unknown as Attachment;

describe('OrangebeardClient access token', () => {
  afterEach(() => {
    delete process.env.ORANGEBEARD_TOKEN;
    nock.cleanAll();
  });

  it.each([
    ['a personal access token', personalToken],
    ['a listener token', '11111111-1111-1111-1111-111111111111'],
  ])('sends %s as bearer token', async (_description, token) => {
    const listener = nock(baseURL, { reqheaders: { authorization: `Bearer ${token}` } })
      .post(`/listener/v3/${project}/test-run/start`)
      .reply(201, '"22222222-2222-2222-2222-222222222222"')
      .post(`/listener/v3/${project}/attachment`)
      .reply(200, '"33333333-3333-3333-3333-333333333333"');

    const client = new OrangebeardClient(baseURL, token, project);
    await client.startTestRun(testRun);
    await client.sendAttachment(attachment);

    expect(listener.isDone()).toBe(true);
  });

  it('takes a personal access token from the environment', () => {
    process.env.ORANGEBEARD_TOKEN = personalToken;

    jest.isolateModules(() => {
      // the configuration is read when the module is loaded
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const config = require('../src/client/util/autoConfig').default;
      expect(config.token).toBe(personalToken);
    });
  });
});
