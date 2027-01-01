"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Talent } from "@/lib/talents";
import { deriveAvatarStatus } from "@/lib/game-status";
import { useLocalStorageState } from "@/hooks/useLocalStorageState";
import { useResultSync } from "@/hooks/useResultSync";
import { applyEndlessRun } from "@/lib/endless-progress";
import { buildPlayPayload } from "@/lib/results-api";
import { useAvatarTalentPool } from "@/hooks/useAvatarTalentPool";
import {
  fetchAvatarAreas,
  pickRandomAvatarTalent,
} from "@/lib/avatar-api";
import {
  isValidEndlessPersisted,
  isValidEndlessRoundState,
  type EndlessPersisted,
  type EndlessRoundState,
  type RoundStatus,
} from "@/components/avatar/types";

export const MAX_GUESSES = 5;
const ROUND_KEY = "holodle-avatar-endless-round";
const STATS_KEY = "holodle-avatar-endless-stats";

const emptyRound: EndlessRoundState = { round: null, guesses: [], gameOver: false, won: false };
const emptyPersisted: EndlessPersisted = {
  stats: { streak: 0, bestStreak: 0, totalPlayed: 0, totalWon: 0 },
  recentTalentIds: [],
  lastRunStreak: 0,
};

export function useAvatarEndlessRound() {
  const [roundState, setRoundState, roundHydrated] = useLocalStorageState<EndlessRoundState>(
    ROUND_KEY,
    emptyRound,
    isValidEndlessRoundState
  );
  const [persisted, setPersisted, persistedHydrated] = useLocalStorageState<EndlessPersisted>(
    STATS_KEY,
    emptyPersisted,
    isValidEndlessPersisted
  );
  const { serverEndless, record: recordResult } = useResultSync("avatar", undefined, {
    played: persisted.stats.totalPlayed,
    won: persisted.stats.totalWon,
    currentStreak: persisted.stats.streak,
    bestStreak: persisted.stats.bestStreak,
  });
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (!serverEndless || hydratedRef.current) return;
    hydratedRef.current = true;
    setPersisted((prev) => ({
      ...prev,
      stats: {
        streak: serverEndless.current_streak,
        bestStreak: serverEndless.best_streak,
        totalPlayed: serverEndless.played,
        totalWon: serverEndless.won,
      },
    }));
  }, [serverEndless, setPersisted]);
  const [roundStatus, setRoundStatus] = useState<RoundStatus>("loading");
  const [roundError, setRoundError] = useState("");
  const hasStoredRound = Boolean(roundState.round);
  const { validTalents, poolStatus, poolError, retry: retryPool } = useAvatarTalentPool();
  const recentTalentIdsRef = useRef(persisted.recentTalentIds);

  useEffect(() => {
    if (!persistedHydrated) return;
    recentTalentIdsRef.current = persisted.recentTalentIds;
  }, [persistedHydrated, persisted.recentTalentIds]);

  const pool = useMemo(() => {
    const round = roundState.round;
    if (!round) return validTalents;
    return validTalents.some((t) => t.id === round.talent.id)
      ? validTalents
      : [...validTalents, round.talent];
  }, [validTalents, roundState.round]);

  const startRound = useCallback(
    async (talentPool: Talent[], avoid: string[]) => {
      setRoundStatus("loading");
      setRoundError("");

      if (talentPool.length === 0) {
        setRoundStatus("noValid");
        return null;
      }

      try {
        const talent = pickRandomAvatarTalent(talentPool, avoid);
        if (!talent) {
          setRoundStatus("noValid");
          return null;
        }
        const areas = await fetchAvatarAreas(talent.id);
        const round = { talent, areas };
        setRoundState({ round, guesses: [], gameOver: false, won: false });
        setPersisted((prev) => ({
          ...prev,
          recentTalentIds: [...prev.recentTalentIds, talent.id].slice(-20),
        }));
        setRoundStatus("ready");
        return round;
      } catch (e) {
        setRoundError(e instanceof Error ? e.message : "Failed to load round");
        setRoundStatus("error");
        return null;
      }
    },
    [setRoundState, setPersisted]
  );

  useEffect(() => {
    if (!roundHydrated) return;
    if (hasStoredRound) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- mark a hydrated stored round ready without a separate status state source
      setRoundStatus((prev) => (prev === "loading" ? "ready" : prev));
      return;
    }
    if (poolStatus === "ready") {
      void startRound(validTalents, recentTalentIdsRef.current);
    }
  }, [roundHydrated, hasStoredRound, poolStatus, validTalents, startRound]);

  const makeGuess = useCallback(
    (talent: Talent) => {
      const { round } = roundState;
      if (!round || roundState.gameOver) return false;
      if (roundState.guesses.some((g) => g.talent.id === talent.id)) return false;
      const correct = talent.id === round.talent.id;
      const newGuesses = [...roundState.guesses, { talent, correct }];
      const gameOver = correct || newGuesses.length >= MAX_GUESSES;
      setRoundState({ ...roundState, guesses: newGuesses, gameOver, won: correct });
      if (gameOver) {
        void recordResult(
          buildPlayPayload({
            game: "avatar",
            mode: "endless",
            won: correct,
            guessesUsed: newGuesses.length,
            streak: correct ? persisted.stats.streak + 1 : persisted.stats.streak,
          })
        );
        setPersisted((prev) => ({
          ...prev,
          stats: applyEndlessRun(prev.stats, correct).stats,
          lastRunStreak: applyEndlessRun(prev.stats, correct).runStreak,
        }));
      }
      return true;
    },
    [roundState, setRoundState, setPersisted, recordResult, persisted.stats.streak]
  );

  const nextRound = useCallback(async () => {
    const finishedId = roundState.round?.talent.id;
    const avoid = finishedId
      ? [...persisted.recentTalentIds, finishedId]
      : persisted.recentTalentIds;
    await startRound(pool, avoid);
  }, [pool, persisted.recentTalentIds, roundState.round, startRound]);

  const retry = useCallback(() => {
    if (poolStatus === "error" || validTalents.length === 0) {
      retryPool();
      return;
    }
    const finishedId = roundState.round?.talent.id;
    const avoid = finishedId
      ? [...persisted.recentTalentIds, finishedId]
      : persisted.recentTalentIds;
    void startRound(validTalents, avoid);
  }, [poolStatus, retryPool, startRound, validTalents, persisted.recentTalentIds, roundState.round]);

  const { guesses } = roundState;
  const poolFailed = !hasStoredRound && poolStatus === "error";
  const resolvedRoundStatus: RoundStatus =
    poolFailed && roundStatus === "loading" ? "error" : roundStatus;
  const resolvedRoundError =
    poolFailed && resolvedRoundStatus === "error" ? poolError : roundError;
  const status = deriveAvatarStatus(resolvedRoundStatus, roundState.gameOver, roundState.won);
  const guessesLeft = MAX_GUESSES - guesses.length;

  return {
    roundState,
    persisted,
    roundStatus: resolvedRoundStatus,
    roundError: resolvedRoundError,
    pool,
    status,
    guessesLeft,
    retry,
    makeGuess,
    nextRound,
  };
}
