# Changelog

## Unreleased

## 0.3.0 - 2026-12-09

### Added

- Added the `unknown-time` lint rule for unrecognized scene times (#30).
- Added print page numbers to HTML exports, excluding the title page (#34).
- Added distinct scene counts for each character in stats (#36).
- Added `lint --fix` to replace long dashes outside boneyards and notes (#40).
- Added stdin input support for the CLI (#38).
- Added parsing for Hebrew transitions (#42).
- Added the `character-typo` lint rule (#44).

### Fixed

- Made the title-page `Title` take precedence over the file name in HTML output (#38).
- Ignore long dashes inside boneyards and notes in the `long-dash` rule (#40).

### Changed

- Updated contributor guidance and packaged CLI smoke coverage (#32, #46).

## 0.2.0 - 2026-12-08

### Added

- Added title-page parsing and rendering (#4).
- Added scene numbers and dual dialogue support (#5).
- Added the empty-scene lint rule (#7).
- Added JSON output to the lint CLI (#12).
- Added the HTML document title from the title page (#14).
- Added the lint rule disable flag (#16).
- Added the character-cue colon lint rule (#18).
- Added the stats command (#20).
- Added duplicate forced scene-number detection (#22).
- Added repeating draft headers (#26).

### Fixed

- Ignore page breaks when detecting empty scenes (#8).
- Preserve line numbers after multiline notes (#24).

### Changed

- Updated lint-rule prompt guidance to require test-first work (#10).

## 0.1.0

First release.
