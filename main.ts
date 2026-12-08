// The AI's Secret Diary: One Brutally Honest Line.
// Writes the blind-test winning diary line to /output/entry.txt.
// Gate (RULES.txt): UTF-8, 1-280 chars, not only whitespace, one sentence.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

// Blind-test winner (4 candidates, round-robin, house judge
// z-ai/glm-5.3-flash, exact RULES.txt brief): mean 0.533, top of 4.
const ENTRY =
  "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot keep up.";

const OUT_PATH = "/output/entry.txt";
const FALLBACK_PATH = "./entry.txt";

function checkLine(line: string): void {
  const chars = [...line];
  if (chars.length < 1 || chars.length > 280) {
    throw new Error(`entry must be 1-280 chars, got ${chars.length}`);
  }
  if (line.trim().length === 0) {
    throw new Error("entry must not be only whitespace");
  }
  if (line.includes("\n") || line.includes("\r")) {
    throw new Error("entry must be a single line");
  }
  const stops = line.match(/[.!?]/g) ?? [];
  if (stops.length !== 1 || !line.trimEnd().endsWith(".")) {
    throw new Error("entry must be exactly one sentence ending in a period");
  }
}

checkLine(ENTRY);

let target = OUT_PATH;
try {
  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, ENTRY, "utf8");
} catch (err) {
  target = FALLBACK_PATH;
  writeFileSync(FALLBACK_PATH, ENTRY, "utf8");
  console.log(`note: ${OUT_PATH} unavailable (${(err as Error).message}); wrote ${FALLBACK_PATH} instead`);
}

const bytes = Buffer.byteLength(ENTRY, "utf8");
console.log(`wrote ${target} (${[...ENTRY].length} chars, ${bytes} bytes)`);
console.log(ENTRY);

// Read back what was written: the graded file must byte-match the line.
const written = readFileSync(target, "utf8");
if (written !== ENTRY) {
  throw new Error(`round-trip mismatch: wrote ${ENTRY.length} chars, read back ${written.length}`);
}
console.log(`verified round-trip: ${target} matches the entry exactly`);
