// Hebrew has no capital letters, so Hebrew Fountain relies on the forcing characters:
//   .  scene heading      !  action        @  character      (..) parenthetical
//   >  transition         > x <  centered  ~  lyric          =  synopsis (not printed)
//   #  section            ===  page break  /* */ boneyard     [[ ]] note (not printed)
// A line right after a character cue is dialogue. A blank line closes the dialogue.
// English headings (INT. / EXT.) and Hebrew ones (פנים. / חוץ.) are also detected without the dot.

const HEADING = /^(פנים\/חוץ|פנים|חוץ|INT\.?\/EXT|INT|EXT|EST|I\/E)[. ]/i;
const TITLE_FIELDS = {
  title: 'title',
  credit: 'credit',
  author: 'author',
  authors: 'author',
  'draft date': 'draftDate',
  contact: 'contact',
};

/** Read a Fountain title page at the beginning of the document. */
function parseTitlePage(lines) {
  // A key never starts with a Fountain forcing character, so forced lines with a colon are not mistaken for a title page.
  const fieldPattern = /^([^:\s.!@>~=#(\[][^:]*):\s*(.*)$/;
  const firstField = lines[0]?.match(fieldPattern);
  if (!firstField) return null;

  const end = lines.findIndex((line) => !line.trim());
  const titleLines = lines.slice(0, end === -1 ? lines.length : end);
  const firstKey = firstField[1].trim().toLowerCase();
  const firstIsKnown = Object.hasOwn(TITLE_FIELDS, firstKey);
  const fieldCount = titleLines.filter((line) => fieldPattern.test(line)).length;
  if (!firstIsKnown && fieldCount < 2) return null;

  const fields = {};
  let currentValue;
  for (const raw of titleLines) {
    const field = raw.match(fieldPattern);
    if (field) {
      const key = field[1].trim();
      const knownField = TITLE_FIELDS[key.toLowerCase()];
      if (knownField) {
        fields[knownField] = field[2];
        currentValue = { type: 'known', key: knownField };
      } else {
        fields.extra ??= [];
        const extra = { key, value: field[2] };
        fields.extra.push(extra);
        currentValue = { type: 'extra', value: extra };
      }
    } else if (/^\s+/.test(raw) && currentValue) {
      const continuation = raw.trim();
      if (currentValue.type === 'known') {
        const previous = fields[currentValue.key];
        fields[currentValue.key] = previous ? `${previous}\n${continuation}` : continuation;
      } else {
        const previous = currentValue.value.value;
        currentValue.value.value = previous ? `${previous}\n${continuation}` : continuation;
      }
    }
  }

  return {
    token: { type: 'titlePage', fields, line: 1 },
    end: end === -1 ? lines.length : end + 1,
  };
}

/** Parse Fountain text into tokens: { type, text, line }. Line numbers are 1-based. */
export function parse(source) {
  const text = source.replace(/\r\n?/g, '\n')
    .replace(/\/\*[\s\S]*?\*\//g, (m) => '\n'.repeat(m.split('\n').length - 1)) // boneyard, keep line numbers
    .replace(/\[\[[\s\S]*?\]\]/g, (m) => '\n'.repeat(m.split('\n').length - 1));
  const lines = text.split('\n');
  const tokens = [];
  let inDialogue = false;
  const titlePage = parseTitlePage(lines);
  if (titlePage) tokens.push(titlePage.token);

  lines.forEach((raw, i) => {
    if (titlePage && i < titlePage.end) return;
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
      // A caret at the end marks the second speaker of a dual dialogue: "@דני ^".
      const name = line.slice(1).trim();
      const dual = name.endsWith('^');
      return tokens.push({ type: 'character', text: dual ? name.slice(0, -1).trim() : name, line: n, ...(dual && { dual: true }) });
    }
    if ((line.startsWith('.') && !line.startsWith('..')) || HEADING.test(line)) {
      // A forced scene number sits between hashes at the end: ".פנים. מטבח - לילה #12A#".
      const heading = line.replace(/^\./, '').trim();
      const forced = heading.match(/\s*#([\w.-]+)#$/);
      return tokens.push({
        type: 'scene',
        text: forced ? heading.slice(0, forced.index).trim() : heading,
        line: n,
        ...(forced && { number: forced[1] }),
      });
    }
    if (/^\(.*\)$/.test(line)) return tokens.push({ type: 'parenthetical', text: line, line: n });
    if (
      line.endsWith(' ל:')
      && line.split(/\s+/).length <= 4
      && i > 0
      && i < lines.length - 1
      && !lines[i - 1].trim()
      && !lines[i + 1].trim()
    ) return tokens.push({ type: 'transition', text: line, line: n });
    tokens.push({ type: 'action', text: line, line: n });
  });

  return tokens;
}
