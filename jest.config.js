const { ORANGEBEARD_TOKEN, ORANGEBEARD_ENDPOINT } = process.env;

module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }],
  },
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  setupFiles: ['<rootDir>/test/support/hideOrangebeardVariables.js'],
  // Reports with the published client, in the pipelines only: locally and for forks there is no token.
  reporters:
    ORANGEBEARD_TOKEN && ORANGEBEARD_ENDPOINT
      ? ['default', '@orangebeard-io/jest-listener']
      : ['default'],
};
