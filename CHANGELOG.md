# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] - 2026-12-28

### Added

- Keyboard support for the popovers: Tab reaches each hint and shows its popover, Enter or Space toggles it, and Escape closes it. Screen readers read it as the hint's description. `keyboard: false` turns it off

### Fixed

- The popover stays open while the mouse moves onto it, so it can be read when zoomed in, and closes when the page changes instead of staying over the next one
- A long word or path in a popover wraps instead of running past its edge

## [0.4.6] - 2026-12-24

### Changed

- Update development dependencies to their latest compatible versions

## [0.4.5] - 2026-11-26

### Changed

- README: point website, documentation and logo links to binarynoir.com, the new BinaryNoir domain

## [0.4.4] - 2026-10-22

### Changed

- README: replace the plugin list with a generated More from BinaryNoir section, and use a BinaryNoir logo that shows on light and dark backgrounds

## [0.4.3] - 2026-10-15

### Changed

- README: add Sidebar Accordion to the list of BinaryNoir plugins

## [0.4.2] - 2026-10-14

### Changed

- README: list the Exclude, README Index and Broken Links plugins under More from BinaryNoir, and point documentation and website links to binarynoir.tech

## [0.4.1] - 2026-10-13

### Changed

- README: remove the binarynoir.github.io badge; the binarynoir.tech website badge remains

## [0.4.0] - 2026-10-13

### Added

- `asCode` option, and `htmlEscape: { asCode: true }` per page, which shows what the plugin escapes as inline code, as if it had been written in backticks. The code covers the whole word, so `Array<string>` and `<host>:<port>` stay in one piece, while sentence punctuation, quotes and wrapping brackets stay outside. Applies to unbalanced tags, stray `<?…?>` and CDATA, and `{{ }}` in prose; with hints on, the hint marks just the construct inside the code

### Changed

- README: add a Feedback and support section with links to report a bug, request a feature, or browse open issues
- README: add a More from BinaryNoir section with the BinaryNoir logo and links to the other plugins and command-line tools on [binarynoir.github.io](https://binarynoir.github.io)
- README: add a binarynoir.github.io badge
- Add a link to the documentation site in README

## [0.3.0] - 2026-10-13

### Added

- `hints` option, and `htmlEscape: { hints: true }` per page, which marks everything the plugin escaped or corrected so authors can fix it: unbalanced tags, unclosed comments, stray `<?…?>` and CDATA (errors), and void end tags and `{{ }}` in prose (warnings). Each hint carries a message saying what is wrong and how to fix it, with its source line and, under VitePress, its file
- rules for each kind of problem, all on by default: `tags` takes `unclosedTags`, `strayEndTags`, `unclosedComments`, `xmlSyntax` and `voidEndTags`, and `interpolation` takes `prose` and `code`. Turn single rules off in the options (`tags: { voidEndTags: false }`) or per page in `htmlEscape` frontmatter, where an object changes only the rules it names. `true` and `false` still switch a whole group
- `enableHtmlEscapeHints()` from `@binarynoir/vitepress-html-escape/client`, which underlines hints with a wavy line, gives them a `not-allowed` cursor, and shows the message in a popover on hover, click or tap

## [0.2.0] - 2026-10-13

### Fixed

- `{{ }}` in inline code and indented code blocks is escaped too. VitePress protects only fenced code, so Vue evaluated these, and `` `{{ value }}` `` rendered as empty code
- end tags for void elements are written the way browsers read them: `</br>` becomes `<br>` instead of being dropped by Vue, other void end tags (`</img>`) are removed, and upper-case ones such as `</BR>` no longer fail the build with `Invalid end tag`

## [0.1.0] - 2026-10-13

### Added

- initial release: `markdownHtmlEscape` markdown-it plugin, which escapes unbalanced tags (`Array<string>`, `<your-name>`, stray end tags) and `{{ }}` interpolation in Markdown text, and the `withHtmlEscape` VitePress wrapper
- `htmlEscape` frontmatter key to turn escaping off, or tune it, for a single page
- unclosed `<!--` comments, and processing instructions (`<?php ?>`) and CDATA outside `<svg>` and `<math>`, are escaped too, since Vue rejects them
