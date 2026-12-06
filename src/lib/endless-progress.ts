// Shared endless-run progress maths.
//
// Classic and avatar endless kept byte-identical copies of this transition in
// two hooks; a fix to one would silently skip the other. Both now call these
// pure functions, which the check suite can exercise directly.

export interface EndlessStats {
  streak: number;
  bestStreak: number;
  totalPlayed: number;
  totalWon: number;
}

export interface EndlessRunResult {
  /** Stats after the run ended. */
  stats: EndlessStats;
  /** The streak that run finished on — survives the reset that `stats.streak` takes. */
  runStreak: number;
}

/**
 * Applies one finished endless run.
 *
 * A correct final guess extends the streak; a miss ends it, so `streak` resets
 * while `bestStreak` keeps the high-water mark and `runStreak` reports what the
 * run actually achieved.
 */
export function applyEndlessRun(stats: EndlessStats, won: boolean): EndlessRunResult {
  const runStreak = won ? stats.streak + 1 : stats.streak;
  return {
    runStreak,
    stats: {
      streak: won ? stats.streak + 1 : 0,
      bestStreak: won ? Math.max(stats.bestStreak, stats.streak + 1) : stats.bestStreak,
      totalPlayed: stats.totalPlayed + 1,
      totalWon: stats.totalWon + (won ? 1 : 0),
    },
  };
}
