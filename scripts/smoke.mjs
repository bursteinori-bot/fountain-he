import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const tempDir = mkdtempSync(join(tmpdir(), 'fountain-he-smoke-'));

try {
  execFileSync('npm', ['pack', '--pack-destination', tempDir], {
    cwd: root,
  });
  const tarball = readdirSync(tempDir).find((file) => file.endsWith('.tgz'));
  assert.ok(tarball, 'npm pack did not create a tarball');

  execFileSync('npm', [
    'install',
    '--prefix',
    tempDir,
    join(tempDir, tarball),
    '--no-audit',
    '--no-fund',
  ]);

  const bin = join(tempDir, 'node_modules', '.bin', 'fountain-he');
  const lintOutput = execFileSync(bin, ['lint', 'examples/scene.fountain'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.match(lintOutput, /No problems\./);

  const statsOutput = execFileSync(bin, ['stats', 'examples/scene.fountain'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.match(statsOutput, /מספר סצנות: 2/);

  console.log('CLI smoke test passed.');
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
