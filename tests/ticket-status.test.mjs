import test from "node:test";
import assert from "node:assert/strict";
import { ALL_STATUSES, countStatuses, countsFromByStatus, groupCounts, pendingCount, visibleGroups } from "../src/lib/ticket-status.ts";

// The live mix on 1 Dec 2026.
const live = countsFromByStatus([["closed", 74], ["open", 38], ["assigned", 17], ["reopened_assigned", 4], ["in_progress", 2]].map(([_id, count]) => ({ _id, count })));
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

test("every server status belongs to exactly one group", () => {
  const server = ["open", "assigned", "in_progress", "pending_user", "pending_admin", "resolved", "closed", "reopened_assigned", "reopened_in_progress", "reopened_resolved"];
  assert.deepEqual([...ALL_STATUSES].sort(), [...server].sort());
});
test("the rows add up to the total", () => {
  const g = groupCounts(live);
  assert.equal(sum(g), 135);
  assert.deepEqual([g.open, g.assigned, g.in_progress, g.reopened, g.resolved, g.closed], [38, 17, 2, 4, 0, 74]);
});
test("pending means not resolved and not closed", () => {
  assert.equal(pendingCount(groupCounts(live)), 61);
  assert.equal(pendingCount(groupCounts({ resolved: 3, reopened_resolved: 2, closed: 1 })), 0);
  assert.equal(pendingCount(groupCounts({ pending_user: 1, pending_admin: 2, reopened_in_progress: 1 })), 4);
});
test("waiting is listed only when something is waiting", () => {
  assert.ok(!visibleGroups(groupCounts(live)).includes("waiting"));
  assert.ok(visibleGroups(groupCounts(live), groupCounts({ pending_admin: 1 })).includes("waiting"));
});
test("counting a ticket list", () => {
  assert.deepEqual(countStatuses([{ status: "open" }, { status: "open" }, { status: "closed" }]), { open: 2, closed: 1 });
});
