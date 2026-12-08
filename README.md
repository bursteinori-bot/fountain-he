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

Headings that start with `פנים.`, `חוץ.`, `INT.` or `EXT.` are detected even without the dot.
`/* boneyard */` and `[[notes]]` are not printed.

## Use it

```bash
npx github:bursteinori-bot/fountain-he lint examples/scene.fountain     # problems, in Hebrew, with line numbers
npx github:bursteinori-bot/fountain-he html examples/scene.fountain > scene.html   # open and print to PDF
```

```js
import { parse, lint, toHtml } from './src/index.js';
```

### Lint rules

- `scene-time` - a scene heading without " - " and a time of day
- `scene-place` - a scene heading that doesn't start with פנים / חוץ
- `empty-dialogue` - a character cue with no dialogue after it
- `parenthetical-alone` - a parenthetical outside a dialogue block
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
