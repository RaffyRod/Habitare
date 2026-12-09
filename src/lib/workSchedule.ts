/**
 * Employee weekly work pattern.
 * Day numbers match JavaScript Date#getDay(): 0=Sun … 6=Sat.
 */
export type WorkSchedule = "mon_fri" | "mon_sat" | "all_week";

export const WORK_SCHEDULES: WorkSchedule[] = [
  "mon_fri",
  "mon_sat",
  "all_week",
];

/** Weekday numbers the employee works. */
export function workDayNumbers(schedule: WorkSchedule): ReadonlySet<number> {
  if (schedule === "mon_fri") return new Set([1, 2, 3, 4, 5]);
  if (schedule === "mon_sat") return new Set([1, 2, 3, 4, 5, 6]);
  return new Set([0, 1, 2, 3, 4, 5, 6]);
}

/**
 * Inclusive count of workdays between ISO dates.
 * Non-work days do not count as vacation days.
 */
export function countWorkDaysInRange(
  startDate: string,
  endDate: string,
  schedule: WorkSchedule,
): number {
  const start = Date.parse(`${startDate}T12:00:00`);
  const end = Date.parse(`${endDate}T12:00:00`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;

  const work = workDayNumbers(schedule);
  let count = 0;
  for (let t = start; t <= end; t += 86_400_000) {
    if (work.has(new Date(t).getDay())) count += 1;
  }
  return count;
}

/** Inclusive calendar days (every day counts). */
export function countCalendarDaysInRange(
  startDate: string,
  endDate: string,
): number {
  const start = Date.parse(`${startDate}T12:00:00`);
  const end = Date.parse(`${endDate}T12:00:00`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / 86_400_000) + 1;
}
