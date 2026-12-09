import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, lint, fixLongDashes, stats, toHtml } from '../src/index.js';

const example = readFileSync(new URL('../examples/scene.fountain', import.meta.url), 'utf8');

test('parses forced Hebrew elements', () => {
  const types = parse(example).map((t) => t.type);
  assert.deepEqual(types, [
    'scene', 'action', 'character', 'parenthetical', 'dialogue', 'character', 'dialogue',
    'transition', 'scene', 'action', 'centered',
  ]);
});

test('stats counts scenes and dialogue blocks, including dual dialogue', () => {
  const source = [
    '.פנים. מטבח - לילה',
    '',
    '@נועה',
    'אתה ער?',
    '',
    '@דני ^',
    'עכשיו כן.',
    '',
    '.חוץ. רחוב - יום',
    '',
    '@נועה',
    'בוא נלך.',
    '',
    '@דני',
    'רגע.',
  ].join('\n');

  assert.deepEqual(stats(source), {
    sceneCount: 2,
    characters: [
      { name: 'נועה', dialogueBlocks: 2, scenes: 2 },
      { name: 'דני', dialogueBlocks: 2, scenes: 2 },
    ],
    pages: 0.3,
    minutes: 1,
  });
});

test('detects Hebrew scene headings without the dot', () => {
  assert.equal(parse('פנים. סלון - יום')[0].type, 'scene');
  assert.equal(parse('INT. KITCHEN - NIGHT')[0].type, 'scene');
});

test('parses Hebrew transitions only when separated by blank lines', () => {
  for (const text of ['חתך ל:', 'קאט ל:', 'מעבר ל:', 'דיזולב ל:']) {
    const tokens = parse(`!לפני\n\n${text}\n\n!אחרי`);
    assert.equal(tokens[1].type, 'transition');
    assert.equal(tokens[1].text, text);
  }

  assert.equal(parse('!לפני\n\nזה משפט ארוך מאוד שמסתיים ל:\n\n!אחרי')[1].type, 'action');
  assert.equal(parse('!לפני\n\nמעבר ל:\n!אחרי')[1].type, 'action');
  assert.equal(parse('@נועה\nשלום ל:')[1].type, 'dialogue');
});

test('boneyard and notes are not printed, line numbers stay right', () => {
  const tokens = parse('/* old\nline */\n!פעולה [[הערה]]');
  assert.equal(tokens.length, 1);
  assert.equal(tokens[0].line, 3);
  assert.equal(tokens[0].text, 'פעולה');
});

test('multi-line notes preserve line numbers in parsed tokens', () => {
  const [action] = parse('[[note\nline2]]\n!פעולה');
  assert.equal(action.line, 3);
});

test('lint reports problems on the correct line after a multi-line note', () => {
  const problem = lint('[[note\nline2]]\n.פנים. מטבח')
    .find(({ rule }) => rule === 'scene-time');
  assert.equal(problem.line, 3);
});

test('lint rejects unknown scene times and checks the last separator', () => {
  const problems = lint([
    '.פנים. מטבח - לילא',
    '',
    '.פנים. חדר - ערב #12A#',
    '',
    '.פנים. סלון - מטבח - לילה',
    '',
    '.פנים. סלון - מטבח - לילא',
  ].join('\n')).filter(({ rule }) => rule === 'unknown-time');

  assert.deepEqual(problems.map(({ line }) => line), [1, 7]);
});

test('lint accepts known scene times and custom times', () => {
  const times = [
    'יום', 'לילה', 'ערב', 'בוקר', 'צהריים', 'שחר', 'דמדומים', 'המשך',
    'רצוף', 'מאוחר יותר', 'רגעים אחר כך', 'DAY', 'NIGHT', 'CONTINUOUS', 'LATER',
    'day', 'night', 'continuous', 'later',
  ];
  const knownTimes = times.map((time) => `.פנים. חדר - ${time}`).join('\n');

  assert.deepEqual(lint(knownTimes).filter(({ rule }) => rule === 'unknown-time'), []);
  assert.deepEqual(
    lint('.חוץ. חוף - זריחה', { times: ['זריחה'] }).filter(({ rule }) => rule === 'unknown-time'),
    [],
  );
  assert.deepEqual(
    lint('.חוץ. חוף - זריחה').filter(({ rule }) => rule === 'unknown-time').map(({ line }) => line),
    [1],
  );
});

test('parses title-page fields and indented continuations without shifting screenplay lines', () => {
  const tokens = parse([
    'Title: The House',
    '  of Glass',
    'Credit: Written by',
    'Author: Ada Lovelace',
    'Draft date: 2026-12-08',
    'Contact: ada@example.com',
    '  12 Main St',
    '',
    '!OPEN',
  ].join('\n'));

  assert.deepEqual(tokens[0], {
    type: 'titlePage',
    fields: {
      title: 'The House\nof Glass',
      credit: 'Written by',
      author: 'Ada Lovelace',
      draftDate: '2026-12-08',
      contact: 'ada@example.com\n12 Main St',
    },
    line: 1,
  });
  assert.deepEqual(tokens[1], { type: 'action', text: 'OPEN', line: 9 });
});

test('preserves unknown title-page fields and their continuations', () => {
  const token = parse([
    'Source: a novel',
    '  adapted by the author',
    'Author: Ada Lovelace',
    'Notes: first note',
    '  continued note',
    '',
    '!OPEN',
  ].join('\n'))[0];

  assert.equal(token.type, 'titlePage');
  assert.deepEqual(token.fields, {
    author: 'Ada Lovelace',
    extra: [
      { key: 'Source', value: 'a novel\nadapted by the author' },
      { key: 'Notes', value: 'first note\ncontinued note' },
    ],
  });
  const html = toHtml('Source: a novel\nAuthor: Ada Lovelace\n\n!OPEN');
  assert.ok(html.indexOf('Ada Lovelace') < html.indexOf('Source') && html.indexOf('Source') < html.indexOf('OPEN'));
});

test('parses title-page fields that start empty and continue on indented lines', () => {
  const token = parse('Title:\n    THE TITLE\nAuthor: Ada\n\n!OPEN')[0];
  assert.equal(token.fields.title, 'THE TITLE');
});

test('accepts Authors and case-insensitive Draft Date title-page keys', () => {
  const token = parse('Title: The House\nAuthors: Ada Lovelace\nDraft DATE: Today\n\n!OPEN')[0];
  assert.equal(token.fields.author, 'Ada Lovelace');
  assert.equal(token.fields.draftDate, 'Today');
});

test('does not parse title-page fields after the opening blank line', () => {
  const tokens = parse('!OPEN\n\nTitle: Not a title page');
  assert.deepEqual(tokens.map((token) => token.type), ['action', 'action']);
});

test('the example has no lint problems', () => {
  assert.deepEqual(lint(example), []);
});

test('lint finds the common mistakes', () => {
  const rules = lint('.פנים. מטבח\n\n@נועה\n\n(לוחשת)\n\n/* טיוטה').map((p) => p.rule);
  assert.ok(rules.includes('scene-time'));
  assert.ok(rules.includes('empty-dialogue'));
  assert.ok(rules.includes('parenthetical-alone'));
  assert.ok(rules.includes('unclosed-boneyard'));
});

test('fixLongDashes replaces long dashes outside boneyards and notes', () => {
  const source = '!פעולה — עכשיו – ממשיכה\n/* —\n– */\n[[ –\n— ]]\n!סוף —';
  assert.equal(
    fixLongDashes(source),
    '!פעולה - עכשיו - ממשיכה\n/* —\n– */\n[[ –\n— ]]\n!סוף -',
  );
  assert.deepEqual(lint(source).filter(({ rule }) => rule === 'long-dash').map(({ line }) => line), [1, 6]);
});

test('lint flags a colon at the end of a character cue', () => {
  const problems = lint('@נועה:\nשלום').filter((problem) => problem.rule === 'character-colon');
  assert.deepEqual(problems.map(({ line }) => line), [1]);
  assert.deepEqual(lint('@נועה\nשלום').filter((problem) => problem.rule === 'character-colon'), []);
});

test('lint flags character names one edit away from a frequent name', () => {
  const cases = [
    { typo: 'נועא', common: 'נועה' },
    { typo: 'נועהה', common: 'נועה' },
    { typo: 'נעה', common: 'נועה' },
  ];

  for (const { typo, common } of cases) {
    const source = `@${typo}\nשלום\n\n@${common}\nשלום\n\n@${common}\nשלום\n\n@${common}\nשלום`;
    const problems = lint(source).filter(({ rule }) => rule === 'character-typo');
    assert.deepEqual(problems.map(({ line, message }) => ({ line, message })), [
      { line: 1, message: `'${typo}' מופיע פעם אחת. אולי התכוונת ל-'${common}'?` },
    ]);
  }
});

test('character typo ignores frequent names and names two edits away', () => {
  const source = [
    '@נועה', 'שלום', '',
    '@נועה', 'שלום', '',
    '@נועה', 'שלום', '',
    '@נועא', 'שלום', '',
    '@נועא', 'שלום', '',
    '@נועא', 'שלום', '',
    '@נעהה', 'שלום',
  ].join('\n');

  assert.deepEqual(lint(source).filter(({ rule }) => rule === 'character-typo'), []);
});

test('character typo counts dual dialogue character cues', () => {
  const source = [
    '@נועה', 'שלום', '',
    '@דני', 'היי', '',
    '@נועה ^', 'מה נשמע?', '',
    '@נועה', 'בסדר', '',
    '@נועא ^', 'גם אני כאן.',
  ].join('\n');

  const problems = lint(source).filter(({ rule }) => rule === 'character-typo');
  assert.deepEqual(problems.map(({ line }) => line), [13]);
});

test('html export is right-to-left and escapes text', () => {
  const html = toHtml('!<script>');
  assert.match(html, /dir="rtl"/);
  assert.ok(!html.includes('<script>'));
});

test('html export renders a title page before the screenplay', () => {
  const html = toHtml([
    'Title: <House>',
    'Credit: Written by',
    'Author: Ada Lovelace',
    'Draft date: 2026-12-08',
    'Contact: ada@example.com',
    '',
    '!OPEN',
  ].join('\n'));

  const page = html.indexOf('<section class="title-page">');
  const title = html.indexOf('&lt;House&gt;', page);
  const credit = html.indexOf('Written by');
  const author = html.indexOf('Ada Lovelace');
  const footer = html.indexOf('ada@example.com');
  const action = html.indexOf('<p class="action">OPEN</p>');
  assert.ok(page < title && title < credit && credit < author && author < footer && footer < action);
  assert.match(html, /class="title-page"[^>]*>[\s\S]*class="title-page-footer"/);
  assert.match(html, /\.title-page \{[^}]*break-after: page/);
});

test('forced lines with colons are not read as a title page', () => {
  const tokens = parse('!דני: שלום\n!רותי: היי\n\n.פנים. סלון - יום');
  assert.equal(tokens[0].type, 'action');
  assert.equal(tokens.filter((t) => t.type === 'titlePage').length, 0);
});

test('forced scene numbers are read and removed from the heading', () => {
  const [scene] = parse('.פנים. מטבח - לילה #12A#');
  assert.equal(scene.text, 'פנים. מטבח - לילה');
  assert.equal(scene.number, '12A');
});

test('lint reports duplicate forced scene numbers only', () => {
  const problems = lint([
    '.פנים. מטבח - לילה #12A#',
    '',
    '!היא נכנסת.',
    '',
    '.חוץ. רחוב - יום #12A#',
  ].join('\n')).filter((problem) => problem.rule === 'duplicate-scene-number');

  assert.equal(problems.length, 1);
  assert.equal(problems[0].line, 5);
  assert.match(problems[0].message, /שורה 1/);
  assert.deepEqual(
    lint('.פנים. מטבח - לילה #12A#\n\n.חוץ. רחוב - יום #12B#\n\n.פנים. חדר - לילה')
      .filter((problem) => problem.rule === 'duplicate-scene-number'),
    [],
  );
});

test('scene numbers are printed on both sides only when asked, forced numbers always', () => {
  const src = '.פנים. מטבח - לילה\n\n.חוץ. רחוב - יום #7#\n\n.פנים. חדר - לילה';
  const plain = toHtml(src);
  assert.equal((plain.match(/class="scene-number start"/g) || []).length, 1); // only the forced one
  assert.match(plain, />7<\/span>/);
  const numbered = toHtml(src, { sceneNumbers: true });
  assert.equal((numbered.match(/class="scene-number start"/g) || []).length, 3);
  assert.match(numbered, /start">1<\/span>/);
  assert.match(numbered, /start">3<\/span>/);
});

test('dual dialogue renders two blocks side by side', () => {
  const src = '@נועה\nאתה ער?\n\n@דני ^\nעכשיו כן.\n\n!הם צוחקים.';
  const tokens = parse(src);
  const danny = tokens.find((t) => t.text === 'דני');
  assert.equal(danny.dual, true);
  const html = toHtml(src);
  assert.match(html, /<div class="dual"><div><p class="character">נועה<\/p>\n<p class="dialogue">אתה ער\?<\/p><\/div><div><p class="character">דני<\/p>/);
  assert.match(html, /<\/div><\/div>\n<p class="action">הם צוחקים\.<\/p>/);
});

test('lint flags a dual dialogue caret with no first speaker', () => {
  const rules = lint('!פעולה\n\n@דני ^\nשלום').map((p) => p.rule);
  assert.ok(rules.includes('dual-alone'));
  assert.deepEqual(lint('@נועה\nהיי\n\n@דני ^\nשלום'), []);
});

test('lint flags empty scenes around page breaks', () => {
  const problems = lint('.פנים. מטבח - לילה\n\n.חוץ. רחוב - לילה\n\n!הוא רץ.').filter((p) => p.rule === 'empty-scene');
  assert.deepEqual(problems.map((p) => p.line), [1]);
  assert.deepEqual(
    lint('.פנים. מטבח - לילה\n\n===\n\n===\n\n===\n\n.חוץ. רחוב - לילה').filter((p) => p.rule === 'empty-scene').map((p) => p.line),
    [1],
  );
  assert.deepEqual(
    lint('.פנים. מטבח - לילה\n\n===\n\n# מערכה ראשונה\n\n= הבוקר שאחרי\n\n.חוץ. רחוב - לילה').filter((p) => p.rule === 'empty-scene').map((p) => p.line),
    [1],
  );
  assert.deepEqual(
    lint('.פנים. מטבח - לילה\n\n!היא שותה.\n\n===\n\n.חוץ. רחוב - לילה').filter((p) => p.rule === 'empty-scene'),
    [],
  );
});
