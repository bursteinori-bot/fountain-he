import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stats } from '../src/stats.js';

test('counts distinct scenes for a character who speaks twice in one scene', () => {
  const result = stats('.פנים. מטבח - לילה\n\n@נועה\nהיי\n\n@נועה\nמה נשמע?');

  assert.deepEqual(result.characters, [
    { name: 'נועה', dialogueBlocks: 2, scenes: 1 },
  ]);
});

test('counts distinct scenes for a character who speaks in two scenes', () => {
  const result = stats('.פנים. מטבח - לילה\n\n@נועה\nהיי\n\n.חוץ. רחוב - יום\n\n@נועה\nשלום');

  assert.deepEqual(result.characters, [
    { name: 'נועה', dialogueBlocks: 2, scenes: 2 },
  ]);
});

test('does not count dialogue before the first scene as a scene appearance', () => {
  const result = stats('@נועה\nהיי\n\n.פנים. מטבח - לילה\n\n@נועה\nשלום');

  assert.deepEqual(result.characters, [
    { name: 'נועה', dialogueBlocks: 2, scenes: 1 },
  ]);
});

test('counts a dual-dialogue character in the scene', () => {
  const result = stats('.פנים. מטבח - לילה\n\n@נועה\nהיי\n\n@דני ^\nשלום');

  assert.deepEqual(result.characters, [
    { name: 'נועה', dialogueBlocks: 1, scenes: 1 },
    { name: 'דני', dialogueBlocks: 1, scenes: 1 },
  ]);
});

test('estimates zero pages and minutes for an empty script', () => {
  assert.deepEqual(stats(''), {
    sceneCount: 0,
    characters: [],
    pages: 0,
    minutes: 0,
  });
});

test('estimates a 55-line action block as one page', () => {
  const source = Array.from({ length: 55 }, () => '!פעולה').join('\n');

  assert.equal(stats(source).pages, 1);
});

test('wraps dialogue at a narrower width than action', () => {
  const text = 'א'.repeat(600);
  const action = stats(`!${text}`).pages;
  const dialogue = stats(`@נועה\n${text}`).pages;

  assert.ok(dialogue > action);
});

test('does not count the title page, boneyards, or notes', () => {
  const source = Array.from({ length: 50 }, () => '!פעולה').join('\n');
  const withNonPrintingContent = [
    'Title: A Script',
    'Author: Noa',
    '',
    ...Array.from({ length: 50 }, (_, index) => [
      '!פעולה',
      ...((index + 1) % 10 === 0 && index < 40 ? ['/* hidden', '', '*/', '[[note', '', ']]'] : []),
    ]).flat(),
  ].join('\n');

  assert.equal(stats(withNonPrintingContent).pages, stats(source).pages);
});
