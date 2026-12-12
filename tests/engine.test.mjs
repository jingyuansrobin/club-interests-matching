import test from "node:test";
import assert from "node:assert/strict";
import { isEligibleCandidate, scoreCandidate } from "../supabase/functions/match-v2/engine.ts";

const base = {
  interest_scores: { tech: 4, building: 1 }, current_intents: ["tech"],
  intent_updated_at: new Date().toISOString(), availability_grid: { sat_afternoon: 2 },
  playstyle_preferences: {}, role_preferences: {}, boundary_preferences: {}, learning_preferences: {},
};
const rate = (other) => scoreCandidate(base, { ...base, ...other }, { availability: null }, true);
test("hidden accounts stay hidden even with positive interests", () => {
  assert.equal(isEligibleCandidate({ discoverable: false }, base), false);
  assert.equal(isEligibleCandidate({ discoverable: false }), false);
  assert.equal(isEligibleCandidate({ discoverable: true }), true);
});
test("V2 needs two answers and at least one positive one", () => {
  for (const scores of [{}, { tech: 4 }, { tech: 4, magic: null }, { tech: 0, building: 0 }]) {
    assert.equal(isEligibleCandidate({ discoverable: true }, { interest_scores: scores }), false);
  }
  assert.equal(isEligibleCandidate({ discoverable: true }, base), true);
});
test("common play time improves the ranking", () => {
  assert.ok(rate({}).ranking > rate({ availability_grid: { sun_evening: 2 } }).ranking);
});
test("incompatible hard boundaries rule out a candidate", () => {
  const one = { ...base, boundary_preferences: { voice: { ideal: 0, hard: true, tolerance: 1 } } };
  const two = { ...base, boundary_preferences: { voice: { ideal: 4 } } };
  assert.equal(scoreCandidate(one, two, { availability: null }, true), null);
});
