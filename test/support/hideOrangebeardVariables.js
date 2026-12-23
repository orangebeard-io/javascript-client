// The pipelines set these for the reporter. The tests must not see them: they would change the
// configuration under test, and add the runs that the tests make up to the real run info file.
Object.keys(process.env)
  .filter((name) => name.toUpperCase().startsWith('ORANGEBEARD_'))
  .forEach((name) => delete process.env[name]);
