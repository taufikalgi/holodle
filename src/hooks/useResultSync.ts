"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import {
  buildLegacySeedPayload,
  drainResultQueue,
  enqueueResult,
  fetchGameStats,
  recordGameResult,
  type GameKind,
  type GameStats,
  type PlayResultPayload,
} from "@/lib/results-api";

interface LocalDailyStats {
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
  lastPlayedDate?: string;
}

/**
 * Keeps one game's stats in sync with the account.
 *
 * - On sign-in: flushes anything queued while offline, then seeds the server
 *   from local aggregates the first time (so an existing streak survives the
 *   switch to server-side stats), then hydrates.
 * - On completion: posts the result; on failure it goes to a localStorage queue
 *   that the next mount retries.
 *
 * Guests never touch the API — their stats stay local, as before.
 */
export function useResultSync(game: GameKind, localDaily?: LocalDailyStats) {
  const { user, loading } = useAuth();
  const [serverStats, setServerStats] = useState<GameStats | null>(null);
  const userKey = user?.id ?? "";
  const seededRef = useRef(false);

  useEffect(() => {
    if (loading || !userKey) {
      setServerStats(null);
      seededRef.current = false;
      return;
    }

    let alive = true;
    void (async () => {
      try {
        await drainResultQueue();
        let stats = await fetchGameStats(game);
        const needsSeed =
          !seededRef.current &&
          localDaily !== undefined &&
          localDaily.played > 0 &&
          stats.daily.played === 0;
        if (needsSeed) {
          const seeded = await recordGameResult(
            buildLegacySeedPayload({
              game,
              mode: "daily",
              played: localDaily.played,
              won: localDaily.won,
              bestStreak: localDaily.bestStreak,
              currentStreak: localDaily.currentStreak,
              lastPlayedDate: localDaily.lastPlayedDate,
            })
          );
          seededRef.current = true;
          stats = seeded;
        }
        if (alive) setServerStats(stats.daily);
      } catch {
        // Offline or a bad response: keep showing local stats, retry next mount.
      }
    })();

    return () => {
      alive = false;
    };
    // localDaily is read once per sign-in to seed; watching every field would
    // re-run the whole sync whenever a guess lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, userKey, loading]);

  const record = useCallback(
    async (payload: PlayResultPayload) => {
      if (!userKey) return;
      try {
        const stats = await recordGameResult(payload);
        setServerStats(stats.daily);
      } catch {
        enqueueResult(payload);
      }
    },
    [userKey]
  );

  return { serverDaily: serverStats, record };
}
