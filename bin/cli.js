#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fixLongDashes, lint, ruleNames, stats, toHtml } from '../src/index.js';

const args = process.argv.slice(2);
const sceneNumbers = args.includes('--scene-numbers');
const draft = args.includes('--draft');
const contd = args.includes('--contd');
const fix = args.includes('--fix');
const jsonOutput = args.includes('--json');
const disableIndex = args.indexOf('--disable');
const disable = disableIndex === -1
  ? []
  : (args[disableIndex + 1] ?? '').split(',').map((name) => name.trim()).filter(Boolean);
const [cmd, file] = args.filter((arg, index) => !arg.startsWith('--') && (disableIndex === -1 || index !== disableIndex + 1));
const usage = 'Usage:\n  fountain-he lint [--json] [--fix] [--disable <rule,...>] [<file.fountain>|-]\n  fountain-he html [--draft] [--scene-numbers] [--contd] [<file.fountain>|-]\n  fountain-he stats [--json] [<file.fountain>|-]\n\n  Read from stdin when the file is omitted or - and stdin is piped.\n  --json                            print lint problems or stats as JSON\n  --fix                             replace long dashes before linting\n  --disable <rule,...>              skip named lint rules\n  --draft                           print a repeating draft header\n  --scene-numbers                   number scene headings on both sides\n  --contd                            mark repeated dialogue after action';
const useStdin = file === '-' || !file;

if (!['lint', 'html', 'stats'].includes(cmd) || (useStdin && process.stdin.isTTY)) {
  console.log(usage);
  process.exit(cmd ? 1 : 0);
}

const unknownRules = disable.filter((name) => !ruleNames.includes(name));
if (cmd === 'lint' && unknownRules.length) {
  console.error(`כלל לא מוכר: ${unknownRules.join(', ')}. כללים זמינים: ${ruleNames.join(', ')}.`);
  process.exit(2);
}

let source;
if (useStdin) {
  process.stdin.setEncoding('utf8');
  source = '';
  for await (const chunk of process.stdin) source += chunk;
} else {
  source = await readFile(file, 'utf8');
}
if (cmd === 'lint' && fix) {
  source = fixLongDashes(source);
  if (!useStdin) await writeFile(file, source);
}
if (cmd === 'lint' && fix && useStdin) {
  process.stdout.write(source);
} else if (cmd === 'html') {
  const fallbackTitle = useStdin ? undefined : basename(file).replace(/\.fountain(\.md)?$/, '');
  process.stdout.write(toHtml(source, { fallbackTitle, sceneNumbers, draft, contd }));
} else if (cmd === 'stats') {
  const summary = stats(source);
  if (jsonOutput) {
    console.log(JSON.stringify(summary));
  } else {
    console.log(`מספר סצנות: ${summary.sceneCount}`);
    console.log('בלוקי דיאלוג לפי דמות:');
    for (const character of summary.characters) {
      const dialogueLabel = character.dialogueBlocks === 1 ? 'בלוק דיאלוג' : 'בלוקי דיאלוג';
      const sceneLabel = character.scenes === 1 ? 'סצנה' : 'סצנות';
      console.log(`${character.name}: ${character.dialogueBlocks} ${dialogueLabel}, ${character.scenes} ${sceneLabel}`);
    }
    console.log(`עמודים (הערכה): ${summary.pages.toFixed(1)}`);
    const minuteLabel = summary.minutes === 1 ? 'דקה' : 'דקות';
    console.log(`זמן מסך משוער: ${summary.minutes} ${minuteLabel}`);
  }
} else {
  const problems = lint(source, { disable });
  if (jsonOutput) {
    console.log(JSON.stringify(problems));
  } else {
    const inputName = useStdin ? 'stdin' : file;
    for (const p of problems) console.log(`${inputName}:${p.line}  ${p.message}  [${p.rule}]`);
    console.log(problems.length ? `\n${problems.length} problem(s)` : 'No problems.');
  }
  process.exit(problems.length ? 1 : 0);
}
