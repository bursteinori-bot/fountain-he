import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, lint, toHtml } from '../src/index.js';

const example = readFileSync(new URL('../examples/scene.fountain', import.meta.url), 'utf8');

test('parses forced Hebrew elements', () => {
  const types = parse(example).map((t) => t.type);
  assert.deepEqual(types, [
    'scene', 'action', 'character', 'parenthetical', 'dialogue', 'character', 'dialogue',
    'transition', 'scene', 'action', 'centered',
  ]);
});

test('detects Hebrew scene headings without the dot', () => {
  assert.equal(parse('פנים. סלון - יום')[0].type, 'scene');
  assert.equal(parse('INT. KITCHEN - NIGHT')[0].type, 'scene');
});

test('boneyard and notes are not printed, line numbers stay right', () => {
  const tokens = parse('/* old\nline */\n!פעולה [[הערה]]');
  assert.equal(tokens.length, 1);
  assert.equal(tokens[0].line, 3);
  assert.equal(tokens[0].text, 'פעולה');
});

test('the example has no lint problems', () => {
  assert.deepEqual(lint(example), []);
});

test('lint finds the common mistakes', () => {
  const rules = lint('.פנים. מטבח\n\n@נועה\n\n(לוחשת)\n\n/* טיוטה').map((p) => p.rule);
  assert.ok(rules.includes('scene-time'));
  assert.ok(rules.includes('empty-dialogue'));
  assert.ok(rules.includes('parenthetical-alone'));
  assert.ok(rules.includes('unclosed-boneyard'));
});

test('html export is right-to-left and escapes text', () => {
  const html = toHtml('!<script>');
  assert.match(html, /dir="rtl"/);
  assert.ok(!html.includes('<script>'));
});
