# Changelog

All notable changes to Typesetter are documented in this file.

## [Unreleased]

## [0.1.6] - 2026-12-27

### Changed

- Reuse editor decorations when only the selection changes and reduce repeated scanning on lines with many replacements.
- Keep descending number pairs such as `10-5` literal. Explicit page references such as `pp. 123-5` still use an en dash.

### Fixed

- Protect code, nested HTML, image descriptions, link targets and technical content at syntax boundaries. Recognize URLs split by inline formatting, bare domains and email addresses.
- Reveal the original shorthand when moving the cursor left into it. Restore rendered text when a Reading View or print section is released, including sections prepared off-screen.
- Keep arithmetic expressions such as `x = (3-5)` literal. Recognize supplementary CJK characters in punctuation rules and prevent context from leaking across lines.
- Follow the Obsidian interface language, handle regional Chinese locale variants and provide accessible names for legacy settings controls.
- Preserve settings files that cannot be read or were saved by a newer version. Changes in either case last for the session only. Rendering starts disabled after a read failure, and a failed save leaves the current display intact.

## [0.1.5] - 2026-10-22

### Added

- Opt-in regional spacing for Chinese name separators: `·` occupies half a character cell in Mainland Chinese and a full cell in Taiwan, Hong Kong, and Macau, preserving the source character across formatting and cursor movement.
- Mainland Chinese terminal-punctuation spacing from GB/T 15834—2011: `？？`, `！！`, and `？！` occupy one character cell in total; `？？？` and `！！！` occupy two. Unspecified and mixed-width runs retain their spacing.

### Fixed

- Preserve `、` and `､` as enumeration commas when comma correction is enabled.
- Give existing Chinese commas the same regional font as corrected commas, keeping their display stable at the cursor.
- Respect the PDF output switch independently of Reading View when printing.

### Removed

- Unused legacy CJK-punctuation re-export module; punctuation rules are imported directly from their maintained module.

## [0.1.4] - 2026-09-13

### Added

- Chinese punctuation font preference for Simplified Chinese, Traditional Chinese (Taiwan), and Traditional Chinese (Hong Kong / Macau), independent of the system and Obsidian interface language.

### Changed

- Separate glyph-only rendering from shorthand substitutions and optional punctuation corrections. Glyph rules must preserve the input characters, and the settings present these controls in distinct groups.
- Preserve English, mixed-language, unmatched, and ambiguous curly quotes by default while styling complete CJK-only quotation pairs and existing CJK punctuation. Explicit content language remains authoritative.

### Fixed

- Use an explicit Chinese font fallback for fullwidth Chinese quote glyphs without changing straight English quotes or Markdown source.
- Keep Reading View quote styling across bold and italic text nodes while retaining boundaries around protected content and separate paragraphs; protect URL labels split by formatting.
- Preserve Hong Kong and Macau language tags, respect explicit content language in punctuation correction, honor empty language-tag resets, and apply the selected Chinese font region to Chinese ellipsis shorthands.
- Prevent date and multi-part number hyphens, bare URLs, disabled or unsupported arrows, and disabled ellipsis tokens from being partially converted by another typography rule.
- Prevent punctuation inference from crossing line breaks or removing those breaks.

### Verification

- 304 automated tests, strict lint, TypeScript checks, production build, and release metadata validation pass. The typography fixture source hash is unchanged.
- Manual acceptance in Obsidian Source Mode, Live Preview, Reading View, and PDF output remains pending. Exact regional glyphs depend on the corresponding installed fonts.

## [0.1.3] - 2026-09-10

### Fixed

- Restored dash shorthand rendering in indented nested-list prose, including combined list and emphasis styles, while preserving code, math, links, and other protected syntax.
- Refresh editor typography when the syntax tree changes after background parsing, without requiring an additional edit or cursor movement.
- Keep dash shorthands in the surrounding text font by limiting regional CJK font overrides to glyphs with language metadata explicitly supplied by a typography rule, in both editor and Reading View/print rendering.

## [0.1.2] - 2026-09-05

### Fixed

- Replaced the ES2022-only `Array.prototype.at` call in Live Preview decoration range merging with ES2020-compatible typed indexing, eliminating unsafe-value diagnostics in Obsidian's review environment.

## [0.1.1] - 2026-09-05

### Changed

- Renamed the plugin ID, package name, internal runtime identifiers, CSS classes, and installation directory to `typesetter` to satisfy the current Obsidian manifest rules.
- Expanded the bilingual repository documentation and contribution templates to document mobile support, exporter compatibility, architecture, verification, and project policies.
- Clarified the independent output setting as print and PDF rendering rather than a built-in PDF generator.

## [0.1.0] - 2026-09-05

### Added

- Non-destructive typography rendering for Source Mode, Live Preview, Reading View, and Obsidian's native PDF output, with independent mode switches.
- Syntax-aware protection for frontmatter, Properties, code, math, TikZ, URLs, link targets, embeds, tags, block IDs, HTML source, SVG, scripts, styles, and Markdown structure.
- Independently configurable `--` en dash, `----` em dash, numerical range, deterministic English and Chinese ellipsis tokens, separate opt-in CJK punctuation and curly-quote glyph handling, opt-in visual punctuation correction, and arrow rules. Input-method punctuation is authoritative by default; explicit BCP 47 language tags take precedence, and Simplified Chinese, Traditional Chinese, Japanese, and Korean handling are not mutually exclusive.
- Cursor-sensitive source-token reveal in the editor.
- Searchable Obsidian 1.13 settings with an imperative fallback for the declared minimum app version.
- Typed, offline UI localization that follows Obsidian's language, with complete English, Simplified Chinese, Traditional Chinese, Japanese, and Korean catalogs and English fallback.
- Automated engine, safety, integration, release-consistency, lint, and build checks.
