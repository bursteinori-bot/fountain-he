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
