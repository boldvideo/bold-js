import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import test from 'node:test';

const dist = process.env.SDK_TEST_DIST || fileURLToPath(new URL('../dist', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/quiet-requests.mjs', import.meta.url));
for (const entry of ['index.js', 'index.cjs']) {
  for (const mode of ['default', 'debug']) {
    test(entry + ' keeps failed requests silent in ' + mode + ' mode', () => {
      const result = spawnSync(process.execPath, [fixture, join(dist, entry), mode], {
        encoding: 'utf8', timeout: 15000,
      });
      // Never echo captured output, even on regression.
      assert.equal(result.status, 0, 'Fixture did not observe the expected failures');
      for (const output of [result.stdout, result.stderr]) {
        assert.equal(output.includes('marker-'), false, 'Sensitive request or response data was logged');
        assert.equal(output.length, 0);
      }
    });
  }
}
