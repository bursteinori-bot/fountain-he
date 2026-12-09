import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the top changelog version matches package.json', () => {
  const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  const changelogVersion = changelog.match(/^## (\d+\.\d+\.\d+)(?:\s|$)/m)?.[1];

  assert.equal(changelogVersion, '0.3.0');
  assert.equal(changelogVersion, packageJson.version);
});
