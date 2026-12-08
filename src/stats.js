import { parse } from './parse.js';

/** Count scenes and dialogue blocks for each character in a Fountain script. */
export function stats(source) {
  const tokens = parse(source);
  const characterCounts = new Map();
  for (const token of tokens) {
    if (token.type !== 'character') continue;
    characterCounts.set(token.text, (characterCounts.get(token.text) ?? 0) + 1);
  }

  return {
    sceneCount: tokens.filter((token) => token.type === 'scene').length,
    characters: Array.from(characterCounts, ([name, dialogueBlocks]) => ({ name, dialogueBlocks }))
      .sort((a, b) => b.dialogueBlocks - a.dialogueBlocks),
  };
}
