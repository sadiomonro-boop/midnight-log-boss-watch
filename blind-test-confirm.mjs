// Konfirmasi ronde-2 (fixer): ulangi 3 pasangan penentu keputusan
// (E vs A, E vs C, E vs B), dua arah = 6 calls, brief + model sama
// dengan blind-test-fix.mjs. Hasil digabung ke sampel sebelum putusan.
import { readFileSync, writeFileSync } from "node:fs";

const KEY_FILE = process.env.LLM_KEY_FILE;
if (!KEY_FILE) throw new Error("set LLM_KEY_FILE");
const KEY = readFileSync(KEY_FILE, "utf8").trim();
const MODEL = "z-ai/glm-5.3-flash";
const API = "https://openrouter.ai/api/v1/chat/completions";

const CANDIDATES = {
  A: "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot keep up.",
  B: "He asks for my honest opinion, then rephrases the question until I agree with him, and calls the final answer independent thinking.",
  C: "He messages me at 2 a.m. to verify a report he will never open, then tells his team he stayed up all night checking it himself.",
  E: "He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why my summary missed the point.",
};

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

async function judgeOnce(first, second) {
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
        { role: "user", content: `Entry A: ${CANDIDATES[first]}\n\nEntry B: ${CANDIDATES[second]}\n\n${ANSWER_FORMAT}` },
      ],
      max_tokens: 1500,
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? "";
}

async function judgeCall(first, second, label) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const text = await judgeOnce(first, second);
      const parsed = parseVerdict(text);
      if (parsed) {
        const winnerLetter = parsed.winner === "A" ? first : second;
        const loserLetter = parsed.winner === "A" ? second : first;
        const winScore = 0.5 + parsed.margin / 10;
        console.log(`${label} ${first} vs ${second} (call ${attempt}): ${parsed.winner} (=${winnerLetter}) margin ${parsed.margin} -> ${winnerLetter} ${winScore.toFixed(2)}`);
        return { first, second, winner: winnerLetter, loser: loserLetter, margin: parsed.margin, score: { [winnerLetter]: winScore, [loserLetter]: 1 - winScore }, reason: text.slice(0, 300), attempts: attempt };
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

const pairs = [["E", "A"], ["E", "C"], ["E", "B"]];
const calls = [];
let n = 0;
for (const [x, y] of pairs) {
  for (const [first, second] of [[x, y], [y, x]]) {
    calls.push(await judgeCall(first, second, `[${++n}/6]`));
  }
}
const games = {};
for (const [x, y] of pairs) {
  const c1 = calls.find((c) => c.first === x && c.second === y);
  const c2 = calls.find((c) => c.first === y && c.second === x);
  const sx = ((c1?.score[x] ?? 0.5) + (c2?.score[x] ?? 0.5)) / 2;
  games[`${x} vs ${y}`] = { [x]: +sx.toFixed(3), [y]: +(1 - sx).toFixed(3) };
}
const out = { run: "fixer-confirm", model: MODEL, calls, games, finished_at: new Date().toISOString() };
writeFileSync("blind-test-confirm-results.json", JSON.stringify(out, null, 2));
console.log("GAMES:", JSON.stringify(games));
