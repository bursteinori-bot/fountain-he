import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const instructions = readFileSync(new URL('../.github/copilot-instructions.md', import.meta.url), 'utf8');
const lintRulePrompt = readFileSync(new URL('../.github/prompts/new-lint-rule.prompt.md', import.meta.url), 'utf8');

test('Copilot instructions preserve lessons and stay concise', () => {
  const lines = instructions.split(/\r?\n/);

  assert.ok(lines.length < 25);
  assert.doesNotMatch(instructions, /[—–]/);
  assert.match(instructions, /CLI tests.*every option/i);
  assert.match(instructions, /uppercase-based.*Hebrew equivalent/i);
  assert.match(instructions, /boneyards and notes/i);
});

test('new lint rule prompt tests boneyards and notes', () => {
  assert.match(lintRulePrompt, /test.*inside a boneyard/i);
  assert.match(lintRulePrompt, /inside a note/i);
});
