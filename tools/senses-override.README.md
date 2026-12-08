// Per-(word, sense) icon overrides, applied after the default word/gloss mapping.
//
// Format (TSV, UTF-8, no header row):
//   word <TAB> senseIndex <TAB> senseText <TAB> emoji <TAB> scene
//
// - senseIndex is 0-based, matching the order produced by build-senses.js
// - senseText guards against drift: if it no longer equals the split sense,
//   the row is reported and skipped
// - scene is a short editorial note (why this pictograph, 4-12 chars), not rendered
//
// Written by the art workflow (tools/art/*.tsv) and applied by tools/build-senses.js.
