---
description: Add a new lint rule for Hebrew screenplays
agent: agent
---
Add a lint rule: ${input:rule:what the rule should catch}.
Give it a short kebab-case name and a Hebrew message.
1. Write tests that trigger the rule and one that must not, including non-triggering cases inside a boneyard and inside a note; run `npm test` and confirm it fails.
2. Implement the rule, add its README line, and make sure the example still lints clean. Run `npm test` until it passes.
Sections, synopses and page breaks are not scene content.
