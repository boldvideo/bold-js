import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Install the same tarball that consumers get, outside the pnpm workspace.
const dir = mkdtempSync(join(tmpdir(), 'bold-consumer-'));
try {
  const name = execFileSync('npm', ['pack', '--silent', '--ignore-scripts', '--pack-destination', dir],
    { encoding: 'utf8' }).trim();
  writeFileSync(join(dir, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', join(dir, name)],
    { cwd: dir, stdio: 'inherit' });
  execFileSync(process.execPath, ['--test', 'test/quiet-requests.test.mjs', 'test/viewer-playback.test.mjs'], {
    stdio: 'inherit',
    env: { ...process.env, SDK_TEST_DIST: join(dir, 'node_modules/@boldvideo/bold-js/dist') },
  });
} finally {
  rmSync(dir, { recursive: true, force: true });
}
