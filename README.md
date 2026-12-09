# fountain-he

[Fountain](https://fountain.io) screenplay tools for **Hebrew**: parse, lint, and export to right-to-left HTML that prints as a properly formatted PDF.

Hebrew has no capital letters, so the usual Fountain rules ("a line in CAPS is a character") don't work.
`fountain-he` relies on Fountain's forcing characters instead:

| Mark | Element | Example |
|---|---|---|
| `.` | Scene heading | `.פנים. מטבח - לילה` |
| `!` | Action | `!האור של המקרר הוא האור היחיד בחדר.` |
| `@` | Character | `@נועה` |
| line after a character | Dialogue | `אתה ער?` |
| `( )` | Parenthetical | `(בלי להסתובב)` |
| `>` | Transition | `>חיתוך ל:` |
| `> <` | Centered | `> סוף <` |
| `~` `=` `#` `===` | Lyric, synopsis, section, page break | |
| `^` after a character | Dual dialogue (second speaker) | `@דני ^` |
| `#…#` at the end of a heading | Forced scene number | `.פנים. מטבח - לילה #12A#` |

Headings that start with `פנים.`, `חוץ.`, `INT.` or `EXT.` are detected even without the dot.
Hebrew transitions ending in ` ל:` are detected when they have at most four words and blank lines on both sides.
`/* boneyard */` and `[[notes]]` are not printed.

## Title page

A title page at the beginning of a document supports `Title:`, `Credit:`, `Author:` (or `Authors:`), `Draft date:`, and `Contact:` fields. Indented lines continue the preceding field, and the first blank line ends the title page. Other `Key: value` fields are preserved and rendered below the author; a title page may begin with an unknown field if another key follows it. The HTML export renders it as a centered first page, with contact and draft date at the bottom, followed by a page break.

```fountain
Title: A Quiet Room
Credit: Written by
Author: Noa Example
Draft date: 2026-12-08
Contact: noa@example.com

.פנים. חדר - לילה
```

`parse()` returns title-page metadata as a `titlePage` token with a `fields` object. Use `fountain-he html --draft <file>` to print "טיוטה" and the draft date (if present) at the top of every page.

## Use it

```bash
npx github:bursteinori-bot/fountain-he lint examples/scene.fountain     # problems, in Hebrew, with line numbers
npx github:bursteinori-bot/fountain-he lint --json examples/scene.fountain  # problems as JSON for editors and scripts
npx github:bursteinori-bot/fountain-he lint --fix examples/scene.fountain  # replace long dashes in place, then report remaining problems
npx github:bursteinori-bot/fountain-he lint --disable long-dash,scene-time examples/scene.fountain  # skip selected lint rules
npx github:bursteinori-bot/fountain-he html examples/scene.fountain > scene.html   # open and print to PDF
npx github:bursteinori-bot/fountain-he html --draft examples/scene.fountain > draft.html  # repeating draft header on printed pages
npx github:bursteinori-bot/fountain-he html --scene-numbers examples/scene.fountain > scene.html
npx github:bursteinori-bot/fountain-he html --contd examples/scene.fountain > scene.html  # mark continued dialogue after action
npx github:bursteinori-bot/fountain-he stats examples/scene.fountain              # scenes and dialogue blocks per character
npx github:bursteinori-bot/fountain-he stats --json examples/scene.fountain       # stats as JSON
```

The HTML export option `--contd` appends `(המשך)` to a repeated character cue when only action separates their dialogue in the same scene. It is off by default, and does not affect dual dialogue.

For scripts and pipes, `lint`, `html` and `stats` also read from stdin when the file is omitted or `-`:

```bash
pbpaste | fountain-he lint
cat scene.fountain | fountain-he stats --json
cat scene.fountain | fountain-he html > scene.html
cat scene.fountain | fountain-he lint -
```

The lint CLI accepts `--disable <rule,...>` to skip named rules. Unknown rule names print the available rules and exit with status 2.
Use `lint --fix <file>` to replace em and en dashes outside boneyards and notes, then lint the rewritten file. With stdin, `lint --fix` prints only the fixed script.

```js
import { parse, lint, fixLongDashes, stats, toHtml } from './src/index.js';
```

`stats(source)` returns the scene count, each character's dialogue-block count and distinct scene count (sorted most-first by dialogue blocks), and estimates printed pages and screen time. Page estimates use 55 lines per page, wrapping action at 60 characters and dialogue at 35; `pages` is rounded to one decimal, and `minutes` to the nearest whole minute with a minimum of one for a non-empty script. Title pages, boneyards, and notes are excluded. Dialogue before the first scene heading does not count as a scene appearance. A dual-dialogue block counts for both speakers.

### Lint rules

- `scene-time` - a scene heading without " - " and a time of day
- `unknown-time` - a scene heading with an unrecognized time after its last " - "
- `scene-place` - a scene heading that doesn't start with פנים / חוץ
- `duplicate-scene-number` - a forced scene number used more than once
- `character-typo` - a character name used once that is one letter away from a name used at least three times
- `empty-scene` - a scene heading followed directly by another scene heading (sections, synopses and page breaks do not count as content)
- `empty-dialogue` - a character cue with no dialogue after it
- `character-colon` - a character cue ending in a colon
- `parenthetical-alone` - a parenthetical outside a dialogue block
- `dual-alone` - a dual-dialogue `^` with no other speaker right before it
- `unclosed-boneyard` - `/*` without `*/`
- `long-dash` - a long dash where a plain "-" is preferred

Turn rules off with `lint(source, { disable: ['long-dash'] })`.

## Develop

```bash
npm test
```

No dependencies. Node 20 or later.

## License

MIT
