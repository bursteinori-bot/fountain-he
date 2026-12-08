import { parse } from './parse.js';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Fountain emphasis: ***bold italic***, **bold**, *italic*, _underline_
const inline = (s) => esc(s)
  .replace(/\*\*\*(.+?)\*\*\*/g, '<b><i>$1</i></b>')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\*(.+?)\*/g, '<i>$1</i>')
  .replace(/_(.+?)_/g, '<u>$1</u>');

const CSS = `
  @page { size: A4; margin: 2.5cm 2.5cm 2.5cm 3.8cm; }
  body { direction: rtl; font: 12pt/1.15 "Courier New", "Arial Hebrew", "David", monospace; max-width: 16cm; margin: 2rem auto; color: #111; }
  p { margin: 0 0 1em; white-space: pre-wrap; }
  .scene { font-weight: bold; margin-top: 2em; }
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

/** Render Fountain source as a standalone right-to-left HTML page. Print it to get a PDF. */
export function toHtml(source, { title = 'תסריט' } = {}) {
  const body = parse(source).map((t) => {
    switch (t.type) {
      case 'titlePage': return renderTitlePage(t.fields);
      case 'pageBreak': return '<div class="page-break"></div>';
      case 'section': return `<p class="section">${esc(t.text)}</p>`;
      case 'synopsis': return `<p class="synopsis">${esc(t.text)}</p>`;
      default: return `<p class="${t.type}">${inline(t.text)}</p>`;
    }
  }).join('\n');
  return `<!doctype html>\n<html lang="he" dir="rtl">\n<head>\n<meta charset="utf-8">\n<title>${esc(title)}</title>\n<style>${CSS}</style>\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
}
