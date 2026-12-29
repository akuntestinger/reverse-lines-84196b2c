// Reverse the lines of a file, byte for byte.
//
// Lines are separated by LF (0x0A) only. A final LF ends the last line; it
// does not create an extra empty line after it. The output is the input's
// lines in reverse order, each followed by exactly one LF. Empty input
// produces empty output. Every other byte (CR, NUL, BOM, multibyte UTF-8,
// ...) is line content and is preserved exactly: the transform works purely
// on Buffers and never decodes text.
//
// Two ways to run:
//   node main.ts <input-path>   brief mode: result goes to stdout
//   node main.ts                grader mode: read the only file in /input
//                               (<id>.in) and write /output/<id>.out

import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;

// Pure byte-level transform: input Buffer -> output Buffer.
function reverseLines(input) {
  const n = input.length;
  if (n === 0) return Buffer.alloc(0);

  const endsWithLf = input[n - 1] === LF;

  // Count lines: one per LF, plus the unterminated last line if present.
  // Buffer.indexOf scans natively, so long lines cost no JS-level loop.
  let lineCount = 0;
  for (let at = input.indexOf(LF); at !== -1; at = input.indexOf(LF, at + 1)) {
    lineCount++;
  }
  if (!endsWithLf) lineCount++;

  // Record each line's [start, end) byte range, LF excluded.
  const starts = new Uint32Array(lineCount);
  const ends = new Uint32Array(lineCount);
  let line = 0;
  let start = 0;
  for (let at = input.indexOf(LF); at !== -1; at = input.indexOf(LF, at + 1)) {
    starts[line] = start;
    ends[line] = at;
    line++;
    start = at + 1;
  }
  if (!endsWithLf) {
    starts[line] = start;
    ends[line] = n;
  }

  // Exact output size: same bytes as the input when it ends with LF (the
  // LFs are merely redistributed, one after each line), one byte more when
  // the last line needs its terminating LF added.
  const out = Buffer.allocUnsafe(endsWithLf ? n : n + 1);
  let pos = 0;
  for (let i = lineCount - 1; i >= 0; i--) {
    const len = ends[i] - starts[i];
    if (len > 0) input.copy(out, pos, starts[i], ends[i]);
    pos += len;
    out[pos++] = LF;
  }
  return out;
}

// Write a whole Buffer to stdout, looping over partial writes.
function writeAllToStdout(buf) {
  let offset = 0;
  while (offset < buf.length) {
    offset += writeSync(1, buf, offset, buf.length - offset);
  }
}

const argPath = process.argv[2];

if (argPath !== undefined) {
  // Brief mode: first argument is the input path, result to stdout.
  writeAllToStdout(reverseLines(readFileSync(argPath)));
} else {
  // Grader mode: /input holds exactly one <id>.in file; answer to
  // /output/<id>.out with the same id. Nothing goes to stdout.
  const entries = readdirSync("/input").filter((name) => name.endsWith(".in"));
  const inputName = entries[0];
  const id = inputName.slice(0, -".in".length);
  const result = reverseLines(readFileSync(join("/input", inputName)));
  mkdirSync("/output", { recursive: true });
  const outputPath = join("/output", id + ".out");
  writeFileSync(outputPath, result);
  chmodSync(outputPath, 0o644);
}
