import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const cli = fileURLToPath(new URL('../bin/cli.js', import.meta.url));

test('lint --json prints problems as JSON and preserves the exit code', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, '!פעולה — עכשיו');

  try {
    const json = spawnSync(process.execPath, [cli, 'lint', '--json', file], { encoding: 'utf8' });
    const plain = spawnSync(process.execPath, [cli, 'lint', file], { encoding: 'utf8' });

    assert.deepEqual(JSON.parse(json.stdout), [
      { line: 1, rule: 'long-dash', message: 'יש מקף ארוך. עדיף מקף רגיל "-".' },
    ]);
    assert.equal(json.status, plain.status);
    assert.equal(json.status, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
