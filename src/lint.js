import { parse } from './parse.js';

/** Replace long dashes outside Fountain boneyards and notes. */
export function fixLongDashes(source) {
  return source.replace(/\/\*[\s\S]*?(?:\*\/|$)|\[\[[\s\S]*?(?:\]\]|$)|[\u2014\u2013]/g, (match) => (
    /^[\u2014\u2013]$/.test(match) ? '-' : match
  ));
}

/** Mask boneyards and notes while preserving source line numbers. */
function maskBoneyardsAndNotes(source) {
  return source.replace(/\/\*[\s\S]*?(?:\*\/|$)|\[\[[\s\S]*?(?:\]\]|$)/g, (match) => (
    match.replace(/[^\n]/g, ' ')
  ));
}

/** Find repeated forced scene numbers and report each repeat. */
function duplicateSceneNumber(tokens) {
  const firstLines = new Map();
  const problems = [];
  for (const token of tokens) {
    if (token.type !== 'scene' || !token.number) continue;
    const firstLine = firstLines.get(token.number);
    if (firstLine) {
      problems.push({
        line: token.line,
        message: `מספר הסצנה "${token.number}" כבר מופיע בשורה ${firstLine}. שנה אחד מהמספרים.`,
      });
    } else {
      firstLines.set(token.number, token.line);
    }
  }
  return problems;
}

const HEBREW_TIMES = new Set([
  'יום', 'לילה', 'ערב', 'בוקר', 'צהריים', 'שחר', 'דמדומים', 'המשך',
  'רצוף', 'מאוחר יותר', 'רגעים אחר כך',
]);
const ENGLISH_TIMES = new Set(['DAY', 'NIGHT', 'CONTINUOUS', 'LATER']);

/** Report scene headings whose final time is not recognized. */
function unknownTime(tokens, _source, times = []) {
  const allowedTimes = new Set([...HEBREW_TIMES, ...times]);
  return tokens
    .filter((token) => token.type === 'scene')
    .filter((token) => {
      const separator = token.text.lastIndexOf(' - ');
      if (separator === -1) return false;
      const time = token.text.slice(separator + 3).trim();
      return !allowedTimes.has(time) && !ENGLISH_TIMES.has(time.toUpperCase());
    })
    .map((token) => ({ line: token.line, message: 'זמן הסצנה אינו מוכר. השתמש בזמן מוכר או הוסף אותו לרשימת הזמנים.' }));
}

/** Return whether two names differ by exactly one inserted, deleted, or replaced letter. */
function oneEditApart(first, second) {
  const a = [...first];
  const b = [...second];
  if (Math.abs(a.length - b.length) > 1) return false;

  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }

    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }

  if (i < a.length || j < b.length) edits += 1;
  return edits === 1;
}

/** Report single-use character names that are one edit away from a frequent name. */
function characterTypo(tokens) {
  const characters = new Map();
  for (const token of tokens) {
    if (token.type !== 'character') continue;
    const usage = characters.get(token.text) ?? { count: 0, line: token.line };
    usage.count += 1;
    characters.set(token.text, usage);
  }

  return [...characters].flatMap(([name, usage]) => {
    if (usage.count !== 1) return [];
    const match = [...characters].find(([candidate, candidateUsage]) => (
      candidateUsage.count >= 3 && oneEditApart(name, candidate)
    ));
    if (!match) return [];
    return [{
      line: usage.line,
      message: `'${name}' מופיע פעם אחת. אולי התכוונת ל-'${match[0]}'?`,
    }];
  });
}

// Each rule gets the token list and the raw source, and returns problems: { line, rule, message } (message in Hebrew).
const RULES = {
  'scene-time': (tokens) => tokens
    .filter((t) => t.type === 'scene' && !/\s-\s\S/.test(t.text))
    .map((t) => ({ line: t.line, message: 'בכותרת הסצנה חסר זמן אחרי " - " (למשל "פנים. מטבח - לילה").' })),

  'unknown-time': unknownTime,

  'scene-place': (tokens) => tokens
    .filter((t) => t.type === 'scene' && !/^(פנים\/חוץ|פנים|חוץ|INT|EXT|EST|I\/E)/i.test(t.text))
    .map((t) => ({ line: t.line, message: 'כותרת סצנה צריכה להתחיל ב"פנים." או ב"חוץ.".' })),

  'duplicate-scene-number': duplicateSceneNumber,

  'character-typo': characterTypo,

  'empty-scene': (tokens) => tokens
    .filter((t, i) => t.type === 'scene' && tokens.slice(i + 1).find((x) => !['section', 'synopsis', 'pageBreak'].includes(x.type))?.type === 'scene')
    .map((t) => ({ line: t.line, message: `בסצנה "${t.text}" אין תוכן לפני כותרת הסצנה הבאה. הוסף פעולה או מחק את הכותרת.` })),

  'empty-dialogue': (tokens) => tokens
    .filter((t, i) => t.type === 'character' && !tokens[i + 1]?.inDialogue)
    .map((t) => ({ line: t.line, message: `לדמות "${t.text}" אין דיאלוג אחריה.` })),

  'character-colon': (tokens) => tokens
    .filter((t) => t.type === 'character' && t.text.endsWith(':'))
    .map((t) => ({ line: t.line, message: 'שם הדמות מסתיים בנקודתיים. הסר אותן.' })),

  'parenthetical-alone': (tokens) => tokens
    .filter((t) => t.type === 'parenthetical' && !t.inDialogue)
    .map((t) => ({ line: t.line, message: 'הוראת משחק בסוגריים צריכה לבוא בתוך דיאלוג, אחרי שם דמות.' })),

  'dual-alone': (tokens) => tokens
    .filter((t, i) => {
      if (t.type !== 'character' || !t.dual) return false;
      const prev = tokens.slice(0, i).reverse().find((x) => !x.inDialogue);
      return prev?.type !== 'character' || prev.dual;
    })
    .map((t) => ({ line: t.line, message: `"^" אחרי "${t.text}" מסמן דיאלוג כפול, אבל לפניו אין דיאלוג של דמות אחרת.` })),

  'unclosed-boneyard': (_tokens, source) => {
    const open = source.lastIndexOf('/*');
    if (open === -1 || source.indexOf('*/', open) !== -1) return [];
    return [{ line: source.slice(0, open).split('\n').length, message: 'הערת /* נפתחה ולא נסגרה ב-*/.' }];
  },

  'long-dash': (_tokens, source) => maskBoneyardsAndNotes(source).split('\n')
    .map((l, i) => (/[\u2014\u2013]/.test(l) ? { line: i + 1, message: 'יש מקף ארוך. עדיף מקף רגיל "-".' } : null))
    .filter(Boolean),
};

/** Lint Fountain source. `disable` is a list of rule names to skip. */
export function lint(source, { disable = [], times = [] } = {}) {
  const tokens = parse(source);
  return Object.entries(RULES)
    .filter(([name]) => !disable.includes(name))
    .flatMap(([rule, check]) => check(tokens, source, times).map((p) => ({ ...p, rule })))
    .sort((a, b) => a.line - b.line);
}

export const ruleNames = Object.keys(RULES);
