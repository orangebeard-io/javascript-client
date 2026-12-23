<h1 align="center">
  <a href="https://github.com/orangebeard-io/javascript-client">
    <img src="https://raw.githubusercontent.com/orangebeard-io/javascript-client/main/.github/logo.svg" alt="Orangebeard.io JavaScript Client" height="200">
  </a>
  <br>Orangebeard.io JavaScript Client<br>
</h1>

<h4 align="center">Orangebeard client for Javascript.</h4>

<p align="center">
  <a href="https://www.npmjs.com/package/@orangebeard-io/javascript-client">
    <img src="https://img.shields.io/npm/v/@orangebeard-io/javascript-client.svg?style=flat-square"
      alt="NPM Version" />
  </a>
  <a href="https://github.com/orangebeard-io/javascript-client/actions">
    <img src="https://img.shields.io/github/actions/workflow/status/orangebeard-io/javascript-client/release.yml?branch=main&style=flat-square"
      alt="Build Status" />
  </a>
  <a href="https://github.com/orangebeard-io/javascript-client/blob/main/LICENSE">
    <img src="https://img.shields.io/github/license/orangebeard-io/javascript-client?style=flat-square"
      alt="License" />
  </a>
</p>

<div align="center">
  <h4>
    <a href="https://orangebeard.io">Orangebeard</a> |
    <a href="#installation">Installation</a> |
    <a href="#configuration">Configuration</a>
  </h4>
</div>

## Finish result and run info

`finishTestRun` resolves to what Orangebeard knows about the run: `{ testRunUUID, testRunId, status, url }`.

| status | meaning |
|---|---|
| `ACCEPTED` | the run is known and will be finished (not "finished" yet) |
| `QUEUED` | the start is still being processed; unconfirmed |
| `ALREADY_FINISHED` | the run was finished earlier (remembered for 24h) |
| `NOT_FOUND` | Orangebeard does not know this run; nothing was recorded |
| `NOT_STARTED` | client side: the run could not be started, so there was nothing to finish |
| `UNKNOWN` | no usable answer (older server, unreadable body, unknown status, finish skipped) |

The client logs `Orangebeard: test run <id> recorded: <url>`, or a warning for `NOT_FOUND`. Reporting never throws.

When the environment variable `ORANGEBEARD_RUN_INFO_FILE` is set, one JSON line per run is appended to that file, for a later pipeline step:

```json
{"testRunUUID":"…","testRunId":1234,"status":"ACCEPTED","url":"https://app.orangebeard.io/tenant/p/project/test-results/1234","project":"project","endpoint":"https://app.orangebeard.io/tenant"}
```

A run that could not be started gets `"testRunUUID":null,"status":"NOT_STARTED"` and a `reason`.

## Checking a run before reporting to it

`OrangebeardClient.getTestRunState(testRunUUID)` tells whether a run that was started elsewhere is still open: `RUNNING`, `FINISHED`, `PROCESSED` (finished in the last 24 hours and stored) or `UNKNOWN`. It resolves to `null` when there is no usable answer, for example from an older Orangebeard installation. It never throws.

## Installation

### Install the npm package

```shell
npm install --save-dev @orangebeard-io/javascript-client
```

## Build from source
```shell
npm run build
```
Make sure to have typescript installed.

## Configuration
  
Usually, the client is used from a listener that connects the client to a test tool. Listeners can provide their own OrangebeardParameters object.  
If no configuration object is provided, the client will try to auto-configure in the following ways: 

The token is a personal access token with the `Listener` scope (`obp_...`). The listener token (UUID) still works, but is deprecated and stops working on 1 April 2027.

### orangebeard.json

Look for a config file named `orangebeard.json` in the current working directory or higher in the hierarchy (it will scan all the way up to `/`). The json file is expected to contain an OrangebeardParameters object: 
 ```json
 {
	"endpoint": "https://my.orangebeard.app",
	"token": "obp_YOUR_TOKEN",
	"project": "my-project",
	"testset": "Test set name",
	"description": "Test run description",
	"attributes": [
		{
			"key": "Key 1",
			"value": "Some value"
		},
		{
			"value": "Tag value"
		}
	],
    "referenceUrl": "https://my-ref-url.tld/ref" 
}
```

### Environment variables
The auto config will scan for environment variables:

 ```shell
 ORANGEBEARD_ENDPOINT=https://company.orangebeard.app
 ORANGEBEARD_TOKEN=obp_YOUR_TOKEN
 ORANGEBEARD_PROJECT=piet_personal
 ORANGEBEARD_TESTSET=piet_TEST_EXAMPLE
 ORANGEBEARD_DESCRIPTION=My awesome testrun
 ORANGEBEARD_ATTRIBUTES=key:value; value;
 ORANGEBEARD_REFERENCE_URL=https://my-ref-url.tld/ref
 ```
 Note that if auto configuration is used and a value is present in both orangebeard.json and in the environment settings, the environment setting will take precedence.
