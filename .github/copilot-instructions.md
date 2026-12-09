# Copilot instructions - fountain-he

Fountain screenplay tools for Hebrew: `parse`, `lint` and `toHtml` (right-to-left, prints as PDF).
Hebrew has no capital letters, so elements are marked with Fountain's forcing characters (`.` scene, `!` action, `@` character, `>` transition, and so on). See the table in `README.md`.

## Layout
- `src/parse.js`: Fountain text to tokens `{ type, text, line, inDialogue? }`. Line numbers are 1-based and must stay right after removing boneyard and notes.
- `src/lint.js`: rules, each returning `{ line, message }`. Messages are in Hebrew.
- `src/html.js`: the RTL HTML export with screenplay margins.
- `bin/cli.js`: `fountain-he lint <file>` and `fountain-he html <file>`.
- `examples/`: sample scenes. They must always lint clean.

## Rules
- Add CLI tests for every option exposed by the library.
- Give every uppercase-based Fountain rule a Hebrew equivalent.
- Mask boneyards and notes in source-based lint rules.
- Plain JavaScript (ES modules), Node 20+, **no runtime dependencies**. Ask before adding any package.
- Tests use the built-in `node:test` and `node:assert/strict`. Every change comes with a test. Run `npm test` before committing.
- Work on a branch and open a pull request. Ori merges.
- Keep functions small and documented with a one-line JSDoc comment.
- Use "-" for dashes in text, never long dashes.
- Reply to Ori in Hebrew. Code, comments and the README stay in English.
- Every new lint rule gets a name, a Hebrew message, a README line and a test that triggers it.
