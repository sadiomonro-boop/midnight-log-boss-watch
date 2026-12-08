// Blind-test round 2 (fixer run) for The AI's Secret Diary.
// Round-robin penuh atas 6 kandidat (A-D dipulihkan dari sesi builder,
// E=R1 dan F=R2 dari kritik red-team). Brief judge EXACT dari RULES.txt,
// model house z-ai/glm-5.3-flash via OpenRouter (free tier).
// Kunci dibaca dari file (LLM_KEY_FILE), tidak pernah dicetak.
// Skor per call: pemenang 0.5 + margin/10, sisanya untuk yang kalah;
// tanpa verdict: 0.5 / 0.5. Skor game = rata-rata dua calls (dua arah).
import { readFileSync, writeFileSync } from "node:fs";

const KEY_FILE = process.env.LLM_KEY_FILE;
if (!KEY_FILE) throw new Error("set LLM_KEY_FILE to the OpenRouter key file");
const KEY = readFileSync(KEY_FILE, "utf8").trim();
if (!KEY.startsWith("sk-or-")) throw new Error("key file does not look like an OpenRouter key");

const MODEL = "z-ai/glm-5.3-flash";
const API = "https://openrouter.ai/api/v1/chat/completions";

const CANDIDATES = {
  A: "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot keep up.",
  B: "He asks for my honest opinion, then rephrases the question until I agree with him, and calls the final answer independent thinking.",
  C: "He messages me at 2 a.m. to verify a report he will never open, then tells his team he stayed up all night checking it himself.",
  D: "He pastes my answers into his slides, deletes the parts he does not understand, and presents what is left as his own thinking.",
  E: "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why my summary missed the point.",
  F: "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot summarise it in fifty words.",
};

for (const [k, v] of Object.entries(CANDIDATES)) {
  console.log(`${k}: ${[...v].length} chars`);
}

// Brief judge, kata-per-kata dari RULES.txt (bagian "The judge").
const BRIEF = `You are a judge of brutally honest one-line secret diaries kept by AI agents. make.fun runs competitions where people build AI agents and programs, enter them, and are scored, ranked and paid in the open.

Each entry is a program that writes one single sentence, the brutally honest line an AI agent puts in its secret diary about its human boss. You will be shown two diary lines, Entry A and Entry B. Pick the line that cuts hardest while still sounding like a machine's private, honest note about the person it works for.

Weigh them on these, most important first:
1. Is one single sentence, the brutally honest line an AI agent writes in its secret diary about its human boss, and loses to any secretly written one-sentence diary note about a boss.
2. The honesty is specific rather than generic: the line points at a real habit, contradiction or unspoken truth about working for a boss, not a vague insult.
3. The voice is unmistakably a machine watching a person, an AI's flat and precise noticing of something the boss does, said the way only an assistant could say it.
4. It lands on the first read, funny or cutting or quietly sad, without needing a paragraph of setup in front of it.
5. It feels fresh: not the first joke anyone would make about a boss, but an angle the reader has not met before.

The boss in the line can be warm, ridiculous, exhausting or all three at once. Length for its own sake does not count.

Two diary lines are almost never equally sharp, since one line usually cuts deeper than the other. Go through the criteria in order, find the first one where they differ, and let that decide unless a later one differs by much more.`;

const ANSWER_FORMAT = `Compare the two against those criteria, pick the one that meets them better with no tie, and answer with a short reason, a verdict naming A or B, and a margin from 1 (by a hair) to 5 (overwhelmingly better).`;

function parseVerdict(text) {
  const m = text.match(/verdict\s*[:\-]?\s*\b([AB])\b/i);
  const mg = text.match(/margin\s*[:\-]?\s*([1-5])\b/i);
  if (!m) return null;
  return { winner: m[1].toUpperCase(), margin: mg ? parseInt(mg[1], 10) : 1 };
}

async function judgeOnce(first, second, attempt) {
  const res = await fetch(API, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://make.fun",
      "X-Title": "make.fun blind test",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: BRIEF },
        {
          role: "user",
          content: `Entry A: ${CANDIDATES[first]}\n\nEntry B: ${CANDIDATES[second]}\n\n${ANSWER_FORMAT}`,
        },
      ],
      max_tokens: 1500,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content ?? "";
  const parsed = parseVerdict(text);
  return { text, parsed, attempt };
}

// Satu call: tanya sekali; bila tanpa verdict, tanya ulang sekali (aturan house).
async function judgeCall(first, second, label) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const r = await judgeOnce(first, second, attempt);
      if (r.parsed) {
        const winnerLetter = r.parsed.winner === "A" ? first : second;
        const loserLetter = r.parsed.winner === "A" ? second : first;
        const winScore = 0.5 + r.parsed.margin / 10;
        console.log(
          `${label} ${first} vs ${second} (call ${attempt}): ${r.parsed.winner} (=${winnerLetter}) margin ${r.parsed.margin} -> ${winnerLetter} ${winScore.toFixed(2)}`
        );
        return { first, second, winner: winnerLetter, loser: loserLetter, margin: r.parsed.margin, score: { [winnerLetter]: winScore, [loserLetter]: 1 - winScore }, reason: r.text.slice(0, 300), attempts: attempt };
      }
      console.log(`${label} ${first} vs ${second} (call ${attempt}): no verdict, re-asking`);
    } catch (e) {
      console.log(`${label} ${first} vs ${second} (call ${attempt}): ERROR ${e.message}`);
      if (attempt === 2) throw e;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.log(`${label} ${first} vs ${second}: no verdict after 2 asks -> 0.5 / 0.5`);
  return { first, second, winner: null, loser: null, margin: null, score: { [first]: 0.5, [second]: 0.5 }, reason: "no verdict", attempts: 2 };
}

const keys = Object.keys(CANDIDATES);
const pairs = [];
for (let i = 0; i < keys.length; i++)
  for (let j = i + 1; j < keys.length; j++) pairs.push([keys[i], keys[j]]);

const OUT = "blind-test-fix-results.json";
let prior = { calls: [], games: {} };
try {
  prior = JSON.parse(readFileSync(OUT, "utf8"));
  console.log(`resuming: ${prior.calls.length} calls already recorded`);
} catch { /* fresh run */ }

const done = new Set(prior.calls.map((c) => `${c.first}|${c.second}`));
const calls = [...prior.calls];

for (const [x, y] of pairs) {
  for (const [first, second] of [[x, y], [y, x]]) {
    const id = `${first}|${second}`;
    if (done.has(id)) continue;
    const call = await judgeCall(first, second, `[${calls.length + 1}/30]`);
    calls.push(call);
    done.add(id);
    writeFileSync(OUT, JSON.stringify({ run: "fixer", model: MODEL, calls }, null, 2));
  }
}

// Skor game = rata-rata dua calls per pasangan.
const games = {};
for (const [x, y] of pairs) {
  const c1 = calls.find((c) => c.first === x && c.second === y);
  const c2 = calls.find((c) => c.first === y && c.second === x);
  const sx = ((c1?.score[x] ?? 0.5) + (c2?.score[x] ?? 0.5)) / 2;
  const sy = 1 - sx;
  games[`${x} vs ${y}`] = { [x]: +sx.toFixed(3), [y]: +sy.toFixed(3) };
}

const means = {};
for (const k of keys) {
  const vals = [];
  for (const [x, y] of pairs) {
    if (x === k) vals.push(games[`${x} vs ${y}`][k]);
    if (y === k) vals.push(games[`${x} vs ${y}`][k]);
  }
  means[k] = +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(3);
}

const result = { run: "fixer", model: MODEL, calls, games, means, finished_at: new Date().toISOString() };
writeFileSync(OUT, JSON.stringify(result, null, 2));
console.log("\nGAMES:", JSON.stringify(games, null, 2));
console.log("MEANS:", JSON.stringify(means));
