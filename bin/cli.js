#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { lint, toHtml } from '../src/index.js';

const args = process.argv.slice(2);
const sceneNumbers = args.includes('--scene-numbers');
const jsonOutput = args.includes('--json');
const [cmd, file] = args.filter((a) => !a.startsWith('--'));
const usage = 'Usage:\n  fountain-he lint <file.fountain>   report problems (in Hebrew)\n  fountain-he html <file.fountain>   print right-to-left HTML to stdout\n    --scene-numbers                  number the scene headings on both sides';

if (!['lint', 'html'].includes(cmd) || !file) {
  console.log(usage);
  process.exit(cmd ? 1 : 0);
}

const source = await readFile(file, 'utf8');
if (cmd === 'html') {
  process.stdout.write(toHtml(source, { title: basename(file).replace(/\.fountain(\.md)?$/, ''), sceneNumbers }));
} else {
  const problems = lint(source);
  if (jsonOutput) {
    console.log(JSON.stringify(problems));
  } else {
    for (const p of problems) console.log(`${file}:${p.line}  ${p.message}  [${p.rule}]`);
    console.log(problems.length ? `\n${problems.length} problem(s)` : 'No problems.');
  }
  process.exit(problems.length ? 1 : 0);
}
