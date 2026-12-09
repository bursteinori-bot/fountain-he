import { parse } from './parse.js';

/** Count scenes and dialogue blocks for each character in a Fountain script. */
export function stats(source) {
  const tokens = parse(source);
  const characterCounts = new Map();
  let scene = 0;
  for (const token of tokens) {
    if (token.type === 'scene') {
      scene += 1;
      continue;
    }
    if (token.type !== 'character') continue;

    const character = characterCounts.get(token.text) ?? { dialogueBlocks: 0, scenes: new Set() };
    character.dialogueBlocks += 1;
    if (scene > 0) character.scenes.add(scene);
    characterCounts.set(token.text, character);
  }

  return {
    sceneCount: scene,
    characters: Array.from(characterCounts, ([name, character]) => ({
      name,
      dialogueBlocks: character.dialogueBlocks,
      scenes: character.scenes.size,
    }))
      .sort((a, b) => b.dialogueBlocks - a.dialogueBlocks),
  };
}
