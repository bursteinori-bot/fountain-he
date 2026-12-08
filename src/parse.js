// Hebrew has no capital letters, so Hebrew Fountain relies on the forcing characters:
//   .  scene heading      !  action        @  character      (..) parenthetical
//   >  transition         > x <  centered  ~  lyric          =  synopsis (not printed)
//   #  section            ===  page break  /* */ boneyard     [[ ]] note (not printed)
// A line right after a character cue is dialogue. A blank line closes the dialogue.
// English headings (INT. / EXT.) and Hebrew ones (פנים. / חוץ.) are also detected without the dot.

const HEADING = /^(פנים\/חוץ|פנים|חוץ|INT\.?\/EXT|INT|EXT|EST|I\/E)[. ]/i;

/** Parse Fountain text into tokens: { type, text, line }. Line numbers are 1-based. */
export function parse(source) {
  const text = source.replace(/\r\n?/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1)) // boneyard, keep line numbers
    .replace(/\[\[[\s\S]*?\]\]/g, '');
  const lines = text.split('\n');
  const tokens = [];
  let inDialogue = false;

  lines.forEach((raw, i) => {
    const line = raw.trim();
    const n = i + 1;
    if (!line) { inDialogue = false; return; }

    if (inDialogue) {
      const type = /^\(.*\)$/.test(line) ? 'parenthetical' : 'dialogue';
      tokens.push({ type, text: line, line: n, inDialogue: true });
      return;
    }

    if (/^={3,}$/.test(line)) return tokens.push({ type: 'pageBreak', text: '', line: n });
    if (line.startsWith('#')) return tokens.push({ type: 'section', text: line.replace(/^#+\s*/, ''), line: n, depth: line.match(/^#+/)[0].length });
    if (line.startsWith('=')) return tokens.push({ type: 'synopsis', text: line.slice(1).trim(), line: n });
    if (line.startsWith('~')) return tokens.push({ type: 'lyric', text: line.slice(1).trim(), line: n });
    if (line.startsWith('>') && line.endsWith('<')) return tokens.push({ type: 'centered', text: line.slice(1, -1).trim(), line: n });
    if (line.startsWith('>')) return tokens.push({ type: 'transition', text: line.slice(1).trim(), line: n });
    if (line.startsWith('!')) return tokens.push({ type: 'action', text: line.slice(1).trim(), line: n });
    if (line.startsWith('@')) {
      inDialogue = true;
      return tokens.push({ type: 'character', text: line.slice(1).trim(), line: n });
    }
    if ((line.startsWith('.') && !line.startsWith('..')) || HEADING.test(line)) {
      return tokens.push({ type: 'scene', text: line.replace(/^\./, '').trim(), line: n });
    }
    if (/^\(.*\)$/.test(line)) return tokens.push({ type: 'parenthetical', text: line, line: n });
    tokens.push({ type: 'action', text: line, line: n });
  });

  return tokens;
}
