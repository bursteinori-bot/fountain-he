import { parse } from './parse.js';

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

// Each rule gets the token list and the raw source, and returns problems: { line, rule, message } (message in Hebrew).
const RULES = {
  'scene-time': (tokens) => tokens
    .filter((t) => t.type === 'scene' && !/\s-\s\S/.test(t.text))
    .map((t) => ({ line: t.line, message: 'בכותרת הסצנה חסר זמן אחרי " - " (למשל "פנים. מטבח - לילה").' })),

  'scene-place': (tokens) => tokens
    .filter((t) => t.type === 'scene' && !/^(פנים\/חוץ|פנים|חוץ|INT|EXT|EST|I\/E)/i.test(t.text))
    .map((t) => ({ line: t.line, message: 'כותרת סצנה צריכה להתחיל ב"פנים." או ב"חוץ.".' })),

  'duplicate-scene-number': duplicateSceneNumber,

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

  'long-dash': (_tokens, source) => source.split('\n')
    .map((l, i) => (/[\u2014\u2013]/.test(l) ? { line: i + 1, message: 'יש מקף ארוך. עדיף מקף רגיל "-".' } : null))
    .filter(Boolean),
};

/** Lint Fountain source. `disable` is a list of rule names to skip. */
export function lint(source, { disable = [] } = {}) {
  const tokens = parse(source);
  return Object.entries(RULES)
    .filter(([name]) => !disable.includes(name))
    .flatMap(([rule, check]) => check(tokens, source).map((p) => ({ ...p, rule })))
    .sort((a, b) => a.line - b.line);
}

export const ruleNames = Object.keys(RULES);
