/** Payment day agreed with tenant: 1–30 inclusive. */
export const PAYMENT_DAY_MIN = 1;
export const PAYMENT_DAY_MAX = 30;

export function isValidPaymentDay(day: number): boolean {
  return (
    Number.isInteger(day) && day >= PAYMENT_DAY_MIN && day <= PAYMENT_DAY_MAX
  );
}

/** Clamp invalid values into 1–30 for form recovery. */
export function clampPaymentDay(day: number): number {
  if (!Number.isFinite(day)) return PAYMENT_DAY_MIN;
  return Math.min(PAYMENT_DAY_MAX, Math.max(PAYMENT_DAY_MIN, Math.trunc(day)));
}

/**
 * Payment-day calendar date (tray window starts 8:00 AM that day).
 * For months with fewer days than `day`, uses the last day of that month.
 */
export function resolveReminderDate(
  year: number,
  monthIndex: number,
  paymentDay: number,
): Date {
  if (!isValidPaymentDay(paymentDay)) {
    throw new RangeError("paymentDay must be 1–30");
  }
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.min(paymentDay, lastDay);
  return new Date(year, monthIndex, day, 0, 0, 0, 0);
}

export function shouldSendReminderToday(
  paymentDay: number,
  now: Date = new Date(),
): boolean {
  if (!isValidPaymentDay(paymentDay)) return false;
  const reminder = resolveReminderDate(
    now.getFullYear(),
    now.getMonth(),
    paymentDay,
  );
  return (
    reminder.getFullYear() === now.getFullYear() &&
    reminder.getMonth() === now.getMonth() &&
    reminder.getDate() === now.getDate()
  );
}

/**
 * Next calendar date for `paymentDay` strictly after local midnight of `now`
 * (today is excluded — use shouldSendReminderToday for that).
 */
export function nextPaymentDateAfterToday(
  paymentDay: number,
  now: Date = new Date(),
): Date | null {
  if (!isValidPaymentDay(paymentDay)) return null;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let offset = 1; offset <= 62; offset += 1) {
    const probe = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + offset,
    );
    const due = resolveReminderDate(
      probe.getFullYear(),
      probe.getMonth(),
      paymentDay,
    );
    if (
      due.getFullYear() === probe.getFullYear() &&
      due.getMonth() === probe.getMonth() &&
      due.getDate() === probe.getDate()
    ) {
      return due;
    }
  }
  return null;
}

/**
 * True when the next payment day after today falls within `withinDays`
 * (1…withinDays inclusive). Does not include today.
 */
export function isPaymentDueWithinUpcomingDays(
  paymentDay: number,
  withinDays: number,
  now: Date = new Date(),
): boolean {
  const due = nextPaymentDateAfterToday(paymentDay, now);
  if (!due) return false;
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = due.getTime() - start.getTime();
  const days = Math.round(diffMs / 86_400_000);
  return days >= 1 && days <= withinDays;
}
