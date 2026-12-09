import { parse } from './parse.js';

/** Estimate how many printed lines a text line occupies at the given width. */
function wrappedLines(text, width) {
  return Math.max(1, Math.ceil(text.length / width));
}

/** Check whether a real blank line separates two parsed tokens. */
function hasBlankLineBetween(lines, previousLine, currentLine) {
  return lines.slice(previousLine, currentLine - 1)
    .some((line) => line.trim() === '');
}

/** Replace hidden content with nonblank placeholders while preserving line positions. */
function maskHiddenLines(match) {
  return match.split('\n').map(() => 'x').join('\n');
}

/** Count scenes and dialogue blocks for each character in a Fountain script. */
export function stats(source) {
  const tokens = parse(source);
  const characterCounts = new Map();
  const visibleSource = source.replace(/\r\n?/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, maskHiddenLines)
    .replace(/\[\[[\s\S]*?\]\]/g, maskHiddenLines)
    .split('\n');
  let scene = 0;
  let printedLines = 0;
  let previousPrintedToken;
  let previousGroup;
  for (const token of tokens) {
    if (token.type === 'titlePage' || token.type === 'pageBreak') continue;
    if (token.type === 'scene') {
      scene += 1;
    }

    if (token.type === 'character') {
      const character = characterCounts.get(token.text) ?? { dialogueBlocks: 0, scenes: new Set() };
      character.dialogueBlocks += 1;
      if (scene > 0) character.scenes.add(scene);
      characterCounts.set(token.text, character);
    }

    const group = token.type === 'action'
      ? 'action'
      : token.type === 'character' || (token.inDialogue && ['dialogue', 'parenthetical'].includes(token.type))
        ? 'dialogue'
        : token.type;
    const continuesGroup = group === previousGroup
      && ['action', 'dialogue'].includes(group)
      && !hasBlankLineBetween(visibleSource, previousPrintedToken.line, token.line);
    if (!continuesGroup && printedLines > 0) printedLines += 1;

    const width = token.type === 'character' ? null : group === 'action' ? 60 : group === 'dialogue' ? 35 : null;
    printedLines += width ? wrappedLines(token.text, width) : 1;
    previousGroup = group;
    previousPrintedToken = token;
  }

  const pages = Number((printedLines / 55).toFixed(1));
  return {
    sceneCount: scene,
    characters: Array.from(characterCounts, ([name, character]) => ({
      name,
      dialogueBlocks: character.dialogueBlocks,
      scenes: character.scenes.size,
    }))
      .sort((a, b) => b.dialogueBlocks - a.dialogueBlocks),
    pages,
    minutes: printedLines === 0 ? 0 : Math.max(1, Math.round(pages)),
  };
}
