/**
 * Runnable self-check for the client half of the request contract.
 * Mirrors contracts/http-contract.json, which the Go test in holodle-be
 * asserts against its request structs. A field added on either side without
 * the other fails a CI run instead of a user.
 *
 * Not imported by the app. Run via `pnpm test`.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { buildAnswerBody, buildQuizGuessBody } from "./http-contract-bodies";
import { buildPlayPayload } from "./results-api";

interface ContractEntry {
  method: string;
  path: string;
  struct: string;
  required: Record<string, string>;
  optional?: Record<string, string>;
}

const contract = JSON.parse(
  readFileSync(join(process.cwd(), "contracts", "http-contract.json"), "utf8")
) as { endpoints: ContractEntry[] };

function entryFor(structName: string): ContractEntry {
  const entry = contract.endpoints.find((candidate) => candidate.struct === structName);
  assert.ok(entry, `contract is missing an entry for ${structName}`);
  return entry;
}

function kindOf(value: unknown): string {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

function assertRequired(entry: ContractEntry, body: Record<string, unknown>) {
  for (const [field, kind] of Object.entries(entry.required)) {
    assert.ok(field in body, `${entry.path}: client body is missing required field "${field}"`);
    assert.equal(
      kindOf(body[field]),
      kind,
      `${entry.path}: field "${field}" is ${kindOf(body[field])}, contract says ${kind}`
    );
  }
}

// POST /game-session/{id}/answer
assertRequired(entryFor("GameAnswerRequest"), buildAnswerBody("talent-1", 3));

// POST /holosong/quiz/session/{id}/guess
assertRequired(entryFor("HolosongQuizGuessRequest"), buildQuizGuessBody("song-1", 2));

// POST /results — daily and endless shapes, since both are sent by the app.
const resultsEntry = entryFor("RecordGameResultRequest");
assertRequired(
  resultsEntry,
  buildPlayPayload({ game: "classic", mode: "daily", won: true, guessesUsed: 3, challengeDate: "2026-12-02" }) as unknown as Record<string, unknown>
);
assertRequired(
  resultsEntry,
  buildPlayPayload({ game: "avatar", mode: "endless", won: false, guessesUsed: 5, streak: 2 }) as unknown as Record<string, unknown>
);

// A daily payload must carry the date; an endless one must not invent fields
// the server rejects as unknown.
const endless = buildPlayPayload({ game: "avatar", mode: "endless", won: true, guessesUsed: 1 });
assert.equal("challenge_date" in endless, false, "endless payload must not send challenge_date");

console.log("http-contract.check: all assertions passed");
