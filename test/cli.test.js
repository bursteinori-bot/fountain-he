import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

test('lint reads stdin when the file argument is -', () => {
  const result = spawnSync(process.execPath, [cli, 'lint', '--json', '-'], {
    encoding: 'utf8',
    input: '!פעולה — עכשיו',
  });

  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.deepEqual(JSON.parse(result.stdout), [
    { line: 1, rule: 'long-dash', message: 'יש מקף ארוך. עדיף מקף רגיל "-".' },
  ]);
});

test('stats prints a Hebrew summary and --json prints the stats object', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, '.פנים. מטבח - לילה\n\n@נועה\nהיי\n\n.חוץ. רחוב - יום\n\n@דני ^\nשלום\n\n@נועה\nמה נשמע?');

  try {
    const plain = spawnSync(process.execPath, [cli, 'stats', file], { encoding: 'utf8' });
    const json = spawnSync(process.execPath, [cli, 'stats', '--json', file], { encoding: 'utf8' });

    assert.equal(plain.status, 0);
    assert.match(plain.stdout, /מספר סצנות: 2/);
    assert.match(plain.stdout, /נועה: 2 בלוקי דיאלוג, 2 סצנות/);
    assert.match(plain.stdout, /דני: 1 בלוק דיאלוג, 1 סצנה/);
    assert.match(plain.stdout, /עמודים \(הערכה\): \d+\.\d/);
    assert.match(plain.stdout, /זמן מסך משוער: 1 דקה/);
    const summary = JSON.parse(json.stdout);
    assert.equal(summary.sceneCount, 2);
    assert.deepEqual(summary.characters, [
      { name: 'נועה', dialogueBlocks: 2, scenes: 2 },
      { name: 'דני', dialogueBlocks: 1, scenes: 1 },
    ]);
    assert.equal(typeof summary.pages, 'number');
    assert.equal(typeof summary.minutes, 'number');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('stats uses the plural minute label above one minute', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, Array.from({ length: 110 }, () => '!פעולה').join('\n'));

  try {
    const result = spawnSync(process.execPath, [cli, 'stats', file], { encoding: 'utf8' });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /זמן מסך משוער: 2 דקות/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('stats --json reads stdin when no file is provided', () => {
  const result = spawnSync(process.execPath, [cli, 'stats', '--json'], {
    encoding: 'utf8',
    input: '.פנים. מטבח - לילה\n\n@נועה\nהיי',
  });

  assert.equal(result.status, 0);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.sceneCount, 1);
  assert.deepEqual(summary.characters, [{ name: 'נועה', dialogueBlocks: 1, scenes: 1 }]);
  assert.equal(typeof summary.pages, 'number');
  assert.equal(typeof summary.minutes, 'number');
});

test('lint --disable skips the named rules', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, '!פעולה — עכשיו');

  try {
    const result = spawnSync(process.execPath, [cli, 'lint', '--disable', 'long-dash,scene-time', file], { encoding: 'utf8' });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /No problems\./);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('lint --disable rejects unknown rule names with the available rules', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, '!פעולה');

  try {
    const result = spawnSync(process.execPath, [cli, 'lint', '--disable', 'unknown-rule', file], { encoding: 'utf8' });

    assert.equal(result.status, 2);
    assert.match(result.stderr, /unknown-rule/);
    assert.match(result.stderr, /scene-time/);
    assert.match(result.stderr, /long-dash/);
    assert.match(result.stderr, /[א-ת]/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('lint --fix rewrites a file and reports remaining lint problems', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  const source = '!פעולה — עכשיו\n/* — */\n[[ – ]]\n\n@נועה:\nשלום';
  writeFileSync(file, source);

  try {
    const result = spawnSync(process.execPath, [cli, 'lint', '--fix', file], { encoding: 'utf8' });

    assert.equal(readFileSync(file, 'utf8'), '!פעולה - עכשיו\n/* — */\n[[ – ]]\n\n@נועה:\nשלום');
    assert.equal(result.status, 1);
    assert.match(result.stdout, /character-colon/);
    assert.doesNotMatch(result.stdout, /long-dash/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('lint --fix from stdin prints only the fixed script', () => {
  const source = '!פעולה — עכשיו\n/* — */\n[[ – ]]';
  const result = spawnSync(process.execPath, [cli, 'lint', '--fix'], {
    encoding: 'utf8',
    input: source,
  });

  assert.equal(result.status, 0);
  assert.equal(result.stdout, '!פעולה - עכשיו\n/* — */\n[[ – ]]');
  assert.equal(result.stderr, '');
});

test('usage lists the lint output and disable options', () => {
  const result = spawnSync(process.execPath, [cli], { encoding: 'utf8' });

  assert.match(result.stdout, /--json/);
  assert.match(result.stdout, /--disable/);
  assert.match(result.stdout, /--fix/);
  assert.match(result.stdout, /--draft/);
  assert.match(result.stdout, /--contd/);
  assert.match(result.stdout, /stats/);
  assert.match(result.stdout, /stdin is piped/);
});

test('html --contd marks a repeated character after intervening action', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, '.פנים. מטבח - לילה\n\n@נועה\nשלום\n\n!היא נכנסת.\n\n@נועה\nמה נשמע?');

  try {
    const result = spawnSync(process.execPath, [cli, 'html', '--contd', file], { encoding: 'utf8' });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /<p class="character">נועה \(המשך\)<\/p>/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('html --draft includes the draft header and title-page date', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 'scene.fountain');
  writeFileSync(file, 'Title: A Script\nDraft date: 2026-12-08\n\n!Action');

  try {
    const result = spawnSync(process.execPath, [cli, 'html', '--draft', file], { encoding: 'utf8' });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /<div class="draft-header">טיוטה - 2026-12-08<\/div>/);
    assert.match(result.stdout, /\.draft-header \{ display: block; position: fixed;/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('html reads stdin when no file is provided', () => {
  const result = spawnSync(process.execPath, [cli, 'html'], {
    encoding: 'utf8',
    input: '!Action',
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /<title>תסריט<\/title>/);
  assert.match(result.stdout, /Action/);
});

test('html uses the title-page title instead of the file name', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 't.fountain');
  writeFileSync(file, 'Title: הסרט\n\n!Action');

  try {
    const result = spawnSync(process.execPath, [cli, 'html', file], { encoding: 'utf8' });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /<title>הסרט<\/title>/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('html uses the file name when there is no title-page title', () => {
  const directory = mkdtempSync(join(tmpdir(), 'fountain-he-'));
  const file = join(directory, 't.fountain');
  writeFileSync(file, '!Action');

  try {
    const result = spawnSync(process.execPath, [cli, 'html', file], { encoding: 'utf8' });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /<title>t<\/title>/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('html from stdin uses the title-page title', () => {
  const result = spawnSync(process.execPath, [cli, 'html'], {
    encoding: 'utf8',
    input: 'Title: הסרט\n\n!Action',
  });

  assert.equal(result.status, 0);
  assert.match(result.stdout, /<title>הסרט<\/title>/);
});
