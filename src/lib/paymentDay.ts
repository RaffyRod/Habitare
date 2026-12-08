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
