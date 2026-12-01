// Wire bodies for endpoints pinned by contracts/http-contract.json.
// Kept in a module with no path aliases so the check script can compile them
// standalone; the network layer imports these rather than inlining objects.

export function buildAnswerBody(talentId: string, expectedVersion: number) {
  return { talent_id: talentId, expected_version: expectedVersion };
}

export function buildQuizGuessBody(songId: string, expectedVersion: number) {
  return { song_id: songId, expected_version: expectedVersion };
}
