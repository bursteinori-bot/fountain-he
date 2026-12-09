import { parse } from './parse.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Fountain emphasis: ***bold italic***, **bold**, *italic*, _underline_
const inline = (s) => esc(s)
  .replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/_(.+?)_/g, '<u>$1</u>');

const CSS = `
  @page {
    size: A4;
    margin: 2.5cm 2.5cm 2.5cm 3.8cm;
    @top-left { content: counter(page) "."; }
  }
  body { direction: rtl; font: 12pt/1.15 "Courier New", "Arial Hebrew", "David", monospace; max-width: 16cm; margin: 2rem auto; color: #111; }
  p { margin: 0 0 1em; white-space: pre-wrap; }
  .scene { font-weight: bold; margin-top: 2em; position: relative; }
  .scene-number { position: absolute; font-weight: bold; }
  .scene-number.start { inset-inline-start: -1.6cm; }
  .scene-number.end { inset-inline-end: -1.6cm; }
  .dual { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6cm; margin: 1em 0; }
  .dual .character { margin-top: 0; padding-inline-start: 2.2cm; }
  .dual .parenthetical { padding-inline-start: 1.4cm; padding-inline-end: 0.8cm; }
  .dual .dialogue { padding-inline-start: 0.4cm; padding-inline-end: 0.4cm; }
  .character { margin: 1em 0 0; padding-inline-start: 6cm; }
  .parenthetical { margin: 0; padding-inline-start: 4.5cm; padding-inline-end: 5cm; }
  .dialogue { margin: 0 0 1em; padding-inline-start: 2.5cm; padding-inline-end: 3.5cm; }
  .dialogue + .parenthetical, .dialogue:has(+ .dialogue), .dialogue:has(+ .parenthetical) { margin-bottom: 0; }
  .transition { text-align: left; }
  .centered { text-align: center; }
  .lyric { font-style: italic; padding-inline-start: 2.5cm; }
  .section, .synopsis { display: none; }
  .page-break { break-after: page; }
  .title-page { height: 24.7cm; box-sizing: border-box; position: relative; text-align: center; break-after: page; page-break-after: always; }
  .title-page-content { position: absolute; inset-inline: 0; top: 40%; transform: translateY(-50%); white-space: pre-line; }
  .title-page-title { font-size: 1.5em; font-weight: bold; margin: 0 0 1em; }
  .title-page-credit, .title-page-author { margin: 0 0 .5em; }
  .title-page-footer { position: absolute; inset-inline: 0; bottom: 0; display: flex; justify-content: space-between; text-align: start; white-space: pre-line; }
  @media print { body { max-width: none; margin: 0; } }
`;

const TITLE_PAGE_CSS = `
  @page:first { @top-left { content: none; } }
`;

const DRAFT_CSS = `
  @page { margin-top: 3.5cm; }
  @media print {
    .draft-header { display: block; position: fixed; top: -2.5cm; inset-inline: 0; text-align: right; font-size: 9pt; }
  }
`;

/** Render the metadata token as a separate screenplay title page. */
function renderTitlePage(fields) {
  const title = fields.title ? `<p class="title-page-title">${inline(fields.title)}</p>` : '';
  const credit = fields.credit ? `<p class="title-page-credit">${inline(fields.credit)}</p>` : '';
  const author = fields.author ? `<p class="title-page-author">${inline(fields.author)}</p>` : '';
  const extra = (fields.extra ?? []).map(({ key, value }) =>
    `<p class="title-page-extra"><span>${inline(key)}:</span> ${inline(value)}</p>`).join('');
  const contact = fields.contact ? `<div>${inline(fields.contact)}</div>` : '';
  const draftDate = fields.draftDate ? `<div>${inline(fields.draftDate)}</div>` : '';
  const footer = contact || draftDate
    ? `<div class="title-page-footer">${contact}${draftDate}</div>`
    : '';
  return `<section class="title-page"><div class="title-page-content">${title}${credit}${author}${extra}</div>${footer}</section>`;
}

/** Render one token as HTML. `sceneLabel` is the number to print beside a scene heading, if any. */
function renderToken(t, sceneLabel) {
  switch (t.type) {
    case 'titlePage': return renderTitlePage(t.fields);
    case 'pageBreak': return '<div class="page-break"></div>';
    case 'section': return `<p class="section">${esc(t.text)}</p>`;
    case 'synopsis': return `<p class="synopsis">${esc(t.text)}</p>`;
    case 'scene': {
      if (!sceneLabel) return `<p class="scene">${inline(t.text)}</p>`;
      const num = esc(String(sceneLabel));
      return `<p class="scene"><span class="scene-number start">${num}</span>${inline(t.text)}<span class="scene-number end">${num}</span></p>`;
    }
    default: return `<p class="${t.type}">${inline(t.text)}</p>`;
  }
}

/** Group tokens so that a character, its dialogue and parentheticals form one block. */
function dialogueBlockEnd(tokens, start) {
  let end = start + 1;
  while (end < tokens.length && tokens[end].inDialogue) end++;
  return end;
}

/**
 * Render Fountain source as a standalone right-to-left HTML page. Print it to get a PDF.
 * Options: `title` to override the page title, `fallbackTitle` if no title-page title exists,
 * `sceneNumbers: true` to number scene headings on both sides, `draft: true` for a repeating draft header,
 * and `contd: true` to mark a repeated speaker after intervening action.
 * A forced number like `#12A#` always wins.
 */
export function toHtml(source, { title, fallbackTitle, sceneNumbers = false, draft = false, contd = false } = {}) {
  const tokens = parse(source);
  const titlePage = tokens.find((token) => token.type === 'titlePage');
  const titlePageTitle = titlePage?.fields.title;
  const draftDate = titlePage?.fields.draftDate;
  const documentTitle = title === undefined
    ? titlePageTitle?.replace(/\s+/g, ' ').trim() || fallbackTitle || 'תסריט'
    : title;
  const out = [];
  let count = 0;
  let previousSpeaker = null;
  let onlyActionsSinceDialogue = false;

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];

    if (t.type === 'scene') {
      count++;
      previousSpeaker = null;
      onlyActionsSinceDialogue = false;
      out.push(renderToken(t, t.number ?? (sceneNumbers ? count : null)));
      continue;
    }

    if (t.type === 'character') {
      const end = dialogueBlockEnd(tokens, i);
      const next = tokens[end];
      if (next?.type === 'character' && next.dual) {
        const block = tokens.slice(i, end).map((x) => renderToken(x)).join('\n');
        const end2 = dialogueBlockEnd(tokens, end);
        const second = tokens.slice(end, end2).map((x) => renderToken(x)).join('\n');
        out.push(`<div class="dual"><div>${block}</div><div>${second}</div></div>`);
        i = end2 - 1;
        previousSpeaker = null;
        onlyActionsSinceDialogue = false;
      } else {
        const continued = contd
          && previousSpeaker === t.text
          && onlyActionsSinceDialogue
          && !t.text.includes('(המשך)');
        const block = tokens.slice(i, end).map((x, index) => renderToken(
          continued && index === 0 ? { ...x, text: `${x.text} (המשך)` } : x,
        )).join('\n');
        out.push(block);
        i = end - 1;
        previousSpeaker = t.text;
        onlyActionsSinceDialogue = false;
      }
      continue;
    }

    if (previousSpeaker !== null) {
      if (t.type === 'action') {
        onlyActionsSinceDialogue = true;
      } else {
        previousSpeaker = null;
        onlyActionsSinceDialogue = false;
      }
    }
    out.push(renderToken(t));
  }

  const body = out.join('\n');
  const draftHeader = draft
    ? `<div class="draft-header">טיוטה${draftDate ? ` - ${inline(draftDate)}` : ''}</div>\n`
    : '';
  const styles = `${CSS}${titlePage ? TITLE_PAGE_CSS : ''}${draft ? DRAFT_CSS : ''}`;
  return `<!doctype html>\n<html lang="he" dir="rtl">\n<head>\n<meta charset="utf-8">\n<title>${esc(documentTitle)}</title>\n<style>${styles}</style>\n</head>\n<body>\n${draftHeader}${body}\n</body>\n</html>\n`;
}
