import { authedJson } from "./api-client";

export type GameKind = "classic" | "avatar";
export type GameMode = "daily" | "endless";

export interface GameStats {
  played: number;
  won: number;
  current_streak: number;
  best_streak: number;
  last_played_date?: string;
  seeded: boolean;
}

export interface GameStatsResponse {
  daily: GameStats;
  endless: GameStats;
}

export interface GameResultLogEntry {
  id: string;
  game: GameKind;
  mode: GameMode;
  challenge_date?: string;
  won: boolean;
  guesses_used: number;
  streak: number;
  score: number;
  created_at: string;
}

export interface PlayResultPayload {
  game: GameKind;
  mode: GameMode;
  challenge_date?: string;
  won: boolean;
  guesses_used: number;
  streak: number;
  score: number;
}

export interface LegacySeedPayload {
  game: GameKind;
  mode: GameMode;
  source: "legacy";
  played: number;
  won_count: number;
  best_streak: number;
  current_streak: number;
  last_played_date?: string;
}

/** Pure builder so the wire shape is testable without a network call. */
export function buildPlayPayload(args: {
  game: GameKind;
  mode: GameMode;
  won: boolean;
  guessesUsed: number;
  streak?: number;
  score?: number;
  challengeDate?: string;
}): PlayResultPayload {
  const payload: PlayResultPayload = {
    game: args.game,
    mode: args.mode,
    won: args.won,
    guesses_used: Math.max(0, Math.trunc(args.guessesUsed)),
    streak: Math.max(0, Math.trunc(args.streak ?? 0)),
    score: Math.max(0, Math.trunc(args.score ?? 0)),
  };
  if (args.mode === "daily" && args.challengeDate) payload.challenge_date = args.challengeDate;
  return payload;
}

export function buildLegacySeedPayload(args: {
  game: GameKind;
  mode: GameMode;
  played: number;
  won: number;
  bestStreak: number;
  currentStreak: number;
  lastPlayedDate?: string;
}): LegacySeedPayload {
  return {
    game: args.game,
    mode: args.mode,
    source: "legacy",
    played: Math.max(0, Math.trunc(args.played)),
    won_count: Math.max(0, Math.trunc(args.won)),
    best_streak: Math.max(0, Math.trunc(args.bestStreak)),
    current_streak: Math.max(0, Math.trunc(args.currentStreak)),
    ...(args.lastPlayedDate ? { last_played_date: args.lastPlayedDate } : {}),
  };
}

export async function recordGameResult(
  payload: PlayResultPayload | LegacySeedPayload
): Promise<GameStatsResponse> {
  const data = await authedJson<GameStatsResponse>("/api/v1/results", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!data) throw new Error("empty results payload");
  return data;
}

export async function fetchGameStats(game: GameKind): Promise<GameStatsResponse> {
  const data = await authedJson<GameStatsResponse>(
    `/api/v1/results/stats?game=${encodeURIComponent(game)}`,
    { method: "GET", credentials: "include" }
  );
  if (!data) throw new Error("empty stats payload");
  return data;
}

export async function fetchGameHistory(
  game: GameKind,
  limit = 20
): Promise<GameResultLogEntry[]> {
  const data = await authedJson<GameResultLogEntry[]>(
    `/api/v1/results/history?game=${encodeURIComponent(game)}&limit=${limit}`,
    { method: "GET", credentials: "include" }
  );
  return data ?? [];
}

// ── Offline queue ────────────────────────────────────────────────────────────
// A finished round must not be lost because the network blipped or the tab
// closed mid-request; failed posts are retried on the next mount.

const QUEUE_KEY = "holodle-results-queue";

function readQueue(): PlayResultPayload[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as PlayResultPayload[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: PlayResultPayload[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) window.localStorage.removeItem(QUEUE_KEY);
    else window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // storage full or blocked — dropping the queue beats crashing the game
  }
}

export function enqueueResult(payload: PlayResultPayload): void {
  const queue = readQueue();
  queue.push(payload);
  writeQueue(queue);
}

/** Posts queued results oldest-first; returns how many were accepted. */
export async function drainResultQueue(): Promise<number> {
  const queue = readQueue();
  if (queue.length === 0) return 0;

  const remaining: PlayResultPayload[] = [];
  let sent = 0;
  for (const payload of queue) {
    try {
      await recordGameResult(payload);
      sent += 1;
    } catch {
      remaining.push(payload);
    }
  }
  writeQueue(remaining);
  return sent;
}

export function pendingResultCount(): number {
  return readQueue().length;
}
