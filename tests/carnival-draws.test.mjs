import test from "node:test";
import assert from "node:assert/strict";
import { drawMatches } from "../src/lib/carnival/draws.ts";
import { drawBlocker, drawReadiness, drawStatus, hasTimetable, laterResultsRemoved, resultCount, roundName } from "../src/components/carnival/draw-state.ts";

const m = (a, b, extra = {}) => ({ a, b, winner: null, score: "", time: "", court: "", ...extra });
/** Four players, shaped exactly as the server stores and publishes a draw. */
const bracket = (rounds) => ({ entries: ["A", "B", "C", "D"].map((n) => ({ id: `JSC-${n}`, name: `Player ${n}` })), rounds });
const full = () => bracket([
  [m("JSC-A", "JSC-B", { winner: "JSC-A", time: "2027-01-08T02:00:00.000Z", court: "1" }), m("JSC-C", "JSC-D", { winner: "JSC-C" })],
  [m("JSC-A", "JSC-C", { winner: "JSC-A" })],
]);

test("the public page shows names from the draw itself, never entry codes", () => {
  const [first] = drawMatches(full());
  assert.deepEqual([first.a.name, first.b.name], ["Player A", "Player B"]);
  assert.equal(drawMatches(full(), { "JSC-A": "Renamed" })[0].a.name, "Renamed");
});

test("match times and areas are read from the field the server writes", () => {
  const [first, second] = drawMatches(full());
  assert.equal(first.scheduledAt, "2027-01-08T02:00:00.000Z");
  assert.equal(first.court, "1");
  assert.equal(second.scheduledAt, "");
});

test("byes are flagged and don't count as results or need a time", () => {
  const matches = drawMatches(bracket([[m("JSC-A", null, { bye: true, winner: "JSC-A" })]]));
  assert.equal(matches[0].bye, true);
  assert.equal(resultCount(matches), 0);
  assert.equal(hasTimetable(matches), true);
  assert.equal(hasTimetable(drawMatches(bracket([[m("JSC-A", "JSC-B")]]))), false);
});

test("a correction says how many later results it removes", () => {
  const matches = drawMatches(full());
  assert.equal(laterResultsRemoved(matches, 0, 0, "JSC-B"), 1);
  assert.equal(laterResultsRemoved(matches, 0, 0, ""), 1);
  assert.equal(laterResultsRemoved(matches, 0, 0, "JSC-A"), 0);
  assert.equal(laterResultsRemoved(matches, 1, 0, "JSC-C"), 0);
});

const entry = (reviewStatus, extra = {}) => ({ reviewStatus, registrationStatus: "confirmed_free", paymentStatus: "not_required", fee: 0, ...extra });

test("readiness explains what blocks a draw before anyone clicks", () => {
  const r = drawReadiness([entry("approved"), entry("approved"), entry("pending_review"), entry("approved", { fee: 500, paymentStatus: "pending" }), entry("approved", { fee: 500, paymentStatus: "paid" }), entry("pending_review", { registrationStatus: "withdrawn" }), entry("rejected")]);
  assert.deepEqual(r, { eligible: 3, review: 1, unpaid: 1 });
  assert.equal(drawBlocker(r), "review");
  assert.equal(drawBlocker({ eligible: 3, review: 0, unpaid: 1 }), "payment");
  assert.equal(drawBlocker({ eligible: 1, review: 0, unpaid: 0 }), "few");
  assert.equal(drawBlocker({ eligible: 129, review: 0, unpaid: 0 }), "many");
  assert.equal(drawBlocker({ eligible: 2, review: 0, unpaid: 0 }), null);
});

test("each category gets one status; an existing draw wins over everything", () => {
  const readiness = { eligible: 4, review: 0, unpaid: 0 };
  assert.equal(drawStatus({ manual: false, hasDraw: false, readiness }), "ready");
  assert.equal(drawStatus({ manual: true, hasDraw: false, readiness }), "manual");
  assert.equal(drawStatus({ manual: true, hasDraw: true, published: true, readiness }), "published");
  assert.equal(drawStatus({ manual: false, hasDraw: true, published: false, readiness }), "draft");
  assert.equal(drawStatus({ manual: false, hasDraw: false, readiness: { eligible: 0, review: 0, unpaid: 0 } }), "waiting");
});

test("rounds are named from the end", () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => roundName(r, 4).key), ["round", "quarter", "semi", "final"]);
  assert.equal(roundName(0, 1).key, "final");
});
