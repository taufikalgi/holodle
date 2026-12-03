/** Self-check for the shared endless-run transition. Run via `pnpm test`. */
import assert from "node:assert/strict";

import { applyEndlessRun, type EndlessStats } from "./endless-progress";

const base: EndlessStats = { streak: 0, bestStreak: 0, totalPlayed: 0, totalWon: 0 };

// First run, won: streak starts, best follows, counters move.
assert.deepEqual(applyEndlessRun(base, true), {
  runStreak: 1,
  stats: { streak: 1, bestStreak: 1, totalPlayed: 1, totalWon: 1 },
});

// A miss on an empty run changes nothing but totalPlayed.
assert.deepEqual(applyEndlessRun(base, false), {
  runStreak: 0,
  stats: { streak: 0, bestStreak: 0, totalPlayed: 1, totalWon: 0 },
});

// Mid-run miss: streak resets, best is retained, runStreak reports what the run reached.
const midRun: EndlessStats = { streak: 3, bestStreak: 3, totalPlayed: 5, totalWon: 4 };
assert.deepEqual(applyEndlessRun(midRun, false), {
  runStreak: 3,
  stats: { streak: 0, bestStreak: 3, totalPlayed: 6, totalWon: 4 },
});

// A long streak sets a new best.
const longRun: EndlessStats = { streak: 4, bestStreak: 4, totalPlayed: 9, totalWon: 8 };
assert.deepEqual(applyEndlessRun(longRun, true), {
  runStreak: 5,
  stats: { streak: 5, bestStreak: 5, totalPlayed: 10, totalWon: 9 },
});

// Best streak never regresses, even when the new streak is shorter.
const pastBest: EndlessStats = { streak: 1, bestStreak: 7, totalPlayed: 20, totalWon: 12 };
assert.equal(applyEndlessRun(pastBest, true).stats.bestStreak, 7);

console.log("endless-progress.check: all assertions passed");
