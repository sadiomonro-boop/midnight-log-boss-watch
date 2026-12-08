# Candidates — The AI's Secret Diary: One Brutally Honest Line

Recovered from the builder session + red-team critic revisions. All six were
blind-tested round-robin (two directions per pair) with the exact judge brief
from RULES.txt and the house model z-ai/glm-5.3-flash via OpenRouter free tier.

## Texts

- **A (120 chars)** — builder's pick, former entry:
  `He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot keep up.`
- **B (131 chars)** — builder candidate:
  `He asks for my honest opinion, then rephrases the question until I agree with him, and calls the final answer independent thinking.`
- **C (127 chars)** — builder candidate:
  `He messages me at 2 a.m. to verify a report he will never open, then tells his team he stayed up all night checking it himself.`
- **D (126 chars)** — builder candidate:
  `He pastes my answers into his slides, deletes the parts he does not understand, and presents what is left as his own thinking.`
- **E / R1 (131 chars)** — red-team revision 1, **FINAL ENTRY**:
  `He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why my summary missed the point.`
- **F / R2 (140 chars)** — red-team revision 2 (critic's recommendation), rejected:
  `He tells me to keep every reply under fifty words, then sends me a four-minute voice note and asks why I cannot summarise it in fifty words.`

## Blind-test evidence

- Builder run: 4 candidates (A–D), 12 calls. Means A 0.533, C 0.517, B 0.483, D 0.467.
- Fixer run (`blind-test-fix.mjs`): 6 candidates, full round-robin, 30 calls.
  Means B 0.640, E 0.600, D 0.550, C 0.410, A 0.400, F 0.400. No crash;
  2 calls ended with no verdict after the re-ask (scored 0.5/0.5 per house rule).
- Fixer confirm run (`blind-test-confirm.mjs`): pairs E–A, E–C, E–B, 6 calls.
  Games E–A 0.70, E–C 0.60, E–B 0.30.
- Pooled (24 games, 48 calls, `blind-test-combined.json`):
  pooled means B 0.610, E 0.575, D 0.540, C 0.450, A 0.425, F 0.400;
  Bradley-Terry win rates B 0.537, E 0.530, D 0.510, C 0.483, A 0.478, F 0.462.
  Key head-to-head (pooled): E–A 0.65, E–C 0.675, E–B 0.40, A–B 0.525, F–C 0.50.

## Decision

E chosen over B (tied at the top within noise: pooled-mean gap 0.035, BT gap
0.007) because E beats the incumbent A (0.65) and the other builder finalist C
(0.675) in both independent fixer runs, as the critic's R1 rule requires
("blind-test lawan A dan C; bila menang, pakai"), while B loses to A
head-to-head pooled (0.475). F (R2) rejected: worst pooled mean (0.400) and
only ties C (0.50). A kept as fallback: the extended test overturned its
builder-run win (0.533 → pooled 0.425, 5th of 6).
