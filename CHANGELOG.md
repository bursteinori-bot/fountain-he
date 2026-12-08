# Changelog

## Unreleased

### Added

- Added print page numbers to HTML exports, excluding the title page (#33).
- Added a smoke test for the packaged CLI (#31).
- Added the `unknown-time` lint rule for unrecognized scene times.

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
