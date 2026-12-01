// Every complaint status the server allows, grouped the way the dashboard and reports show them.
// A status left out of a group would disappear from the counts, so keep this list complete.

export const STATUS_GROUPS = {
  open: ["open"],
  assigned: ["assigned"],
  in_progress: ["in_progress"],
  reopened: ["reopened_assigned", "reopened_in_progress"],
  waiting: ["pending_user", "pending_admin"],
  resolved: ["resolved", "reopened_resolved"],
  closed: ["closed"],
} as const;

export type StatusGroup = keyof typeof STATUS_GROUPS;
export type StatusCounts = Record<string, number | undefined>;
export type GroupCounts = Record<StatusGroup, number>;

export const GROUP_KEYS = Object.keys(STATUS_GROUPS) as StatusGroup[];
export const ALL_STATUSES: string[] = GROUP_KEYS.flatMap((key) => [...STATUS_GROUPS[key]]);

export function groupCounts(counts: StatusCounts): GroupCounts {
  return Object.fromEntries(
    GROUP_KEYS.map((key) => [
      key,
      STATUS_GROUPS[key].reduce<number>((sum, status) => sum + (counts[status] ?? 0), 0),
    ]),
  ) as GroupCounts;
}

/** Complaints that still need work: everything that is not resolved or closed. */
export function pendingCount(groups: GroupCounts): number {
  return groups.open + groups.assigned + groups.in_progress + groups.reopened + groups.waiting;
}

/** "Waiting" is rarely used, so it is only listed when something is in it. */
export function visibleGroups(...rows: GroupCounts[]): StatusGroup[] {
  return GROUP_KEYS.filter((key) => key !== "waiting" || rows.some((row) => row.waiting > 0));
}

/** The admin statistics list: [{ _id: status, count }]. */
export function countsFromByStatus(rows: Array<{ _id: string; count: number }>): StatusCounts {
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export function countStatuses(tickets: Array<{ status: string }>): StatusCounts {
  const counts: Record<string, number> = {};
  for (const ticket of tickets) counts[ticket.status] = (counts[ticket.status] ?? 0) + 1;
  return counts;
}
