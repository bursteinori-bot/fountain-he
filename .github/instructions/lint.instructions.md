---
applyTo: "src/lint.js,test/**/*.js"
---
- A rule is a function `(tokens, source) => [{ line, message }]`. Register it in `RULES` and document it in the README.
- Messages are short Hebrew sentences that say what is wrong and how to fix it.
- Rules must not fire on `examples/scene.fountain`.
