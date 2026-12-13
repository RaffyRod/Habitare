import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocale } from "../context/LocaleContext";
import { getDefaultBillingPeriod } from "../lib/billingPeriod";

export type DashboardPeriod = {
  year: number;
  month: number;
};

type Props = {
  period: DashboardPeriod;
  onChange: (next: DashboardPeriod) => void;
  /** Periods that exist in admin data (receipts). No invented years/months. */
  availablePeriods: DashboardPeriod[];
  className?: string;
  /**
   * Inline "Hoy" chip next to the control. Turn off in tight form rows
   * (Mora / Ganancias) — the popover footer already has the same action.
   */
  showInlineToday?: boolean;
};

const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function periodKey(p: DashboardPeriod): string {
  return `${p.year}-${p.month}`;
}

/**
 * Ensure calendar month + configured default billing period are selectable.
 */
function periodsForPicker(
  available: DashboardPeriod[],
  now: Date,
): DashboardPeriod[] {
  const current: DashboardPeriod = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
  const defaultBilling = getDefaultBillingPeriod(now);
  const map = new Map<string, DashboardPeriod>();
  for (const p of available) {
    if (p.year >= 2000 && p.month >= 1 && p.month <= 12) {
      map.set(periodKey(p), p);
    }
  }
  map.set(periodKey(current), current);
  map.set(periodKey(defaultBilling), defaultBilling);
  return [...map.values()].sort((a, b) => b.year - a.year || b.month - a.month);
}

function CalendarDayIcon({ day }: { day: number }) {
  const label = String(Math.min(31, Math.max(1, day)));
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-[17px] w-[17px]"
    >
      <rect x="3.25" y="4.75" width="17.5" height="15.5" rx="2.5" />
      <path d="M8 3.25v3.25M16 3.25v3.25M3.25 10h17.5" />
      <text
        x="12"
        y="17.8"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="800"
        fontFamily="Manrope, system-ui, sans-serif"
        fill="currentColor"
        stroke="none"
      >
        {label}
      </text>
    </svg>
  );
}

/**
 * Quiet dashboard period control driven by real receipt periods.
 */
export function DashboardPeriodMeta({
  period,
  onChange,
  availablePeriods,
  className = "",
  showInlineToday = true,
}: Props) {
  const { locale, t } = useLocale();
  const now = useMemo(() => new Date(), []);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [browseYear, setBrowseYear] = useState(period.year);

  const pickerPeriods = useMemo(
    () => periodsForPicker(availablePeriods, now),
    [availablePeriods, now],
  );

  const years = useMemo(() => {
    const set = new Set(pickerPeriods.map((p) => p.year));
    return [...set].sort((a, b) => b - a);
  }, [pickerPeriods]);

  const months = useMemo(
    () =>
      pickerPeriods
        .filter((p) => p.year === browseYear)
        .map((p) => p.month)
        .sort((a, b) => b - a),
    [pickerPeriods, browseYear],
  );

  const monthNames = locale === "en" ? MONTHS_EN : MONTHS_ES;
  const periodLabel = `${monthNames[period.month - 1]} ${period.year}`;
  const isCurrent =
    period.year === now.getFullYear() && period.month === now.getMonth() + 1;
  const todayDay = now.getDate();
  const hasDataPeriods = availablePeriods.length > 0;

  useEffect(() => {
    if (open) {
      const yearOk = years.includes(period.year);
      setBrowseYear(yearOk ? period.year : (years[0] ?? period.year));
    }
  }, [open, period.year, years]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(year: number, month: number) {
    onChange({ year, month });
    setOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className={`dashboard-period-meta mt-1.5 flex flex-wrap items-center gap-2 text-[0.95rem] text-[var(--muted)] ${className}`.trim()}
    >
      <button
        type="button"
        className="dashboard-period-meta__link"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span data-testid="dashboard-period-label">{periodLabel}</span>
        <span className="dashboard-period-meta__caret" aria-hidden>
          ▾
        </span>
        <span className="dashboard-period-meta__tip" role="tooltip">
          {t("pages.dashboard.changeDate")}
        </span>
      </button>

      <span aria-hidden="true">·</span>

      <button
        type="button"
        className="dashboard-period-meta__cal"
        aria-label={t("pages.dashboard.pickPeriod")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <CalendarDayIcon day={todayDay} />
      </button>

      {showInlineToday && !isCurrent ? (
        <button
          type="button"
          className="dashboard-period-meta__today"
          onClick={() => pick(now.getFullYear(), now.getMonth() + 1)}
        >
          {t("pages.dashboard.periodToday")}
        </button>
      ) : null}

      {open ? (
        <div
          id={panelId}
          className="dashboard-period-meta__pop"
          role="dialog"
          aria-label={t("pages.dashboard.pickPeriod")}
        >
          {years.length > 0 ? (
            <div
              className="dashboard-period-meta__years"
              role="listbox"
              aria-label={t("pages.dashboard.periodYears")}
            >
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  role="option"
                  aria-selected={y === browseYear}
                  className="dashboard-period-meta__year"
                  onClick={() => setBrowseYear(y)}
                >
                  {y}
                </button>
              ))}
            </div>
          ) : null}
          <div
            className="dashboard-period-meta__months"
            role="grid"
            aria-label={t("pages.dashboard.periodMonths")}
          >
            {months.map((m) => (
              <button
                key={`${browseYear}-${m}`}
                type="button"
                className="dashboard-period-meta__month"
                aria-selected={browseYear === period.year && m === period.month}
                onClick={() => pick(browseYear, m)}
              >
                {monthNames[m - 1].slice(0, 3)}
              </button>
            ))}
          </div>
          <div className="dashboard-period-meta__foot">
            <span className="text-[11.5px] text-[var(--muted)]">
              {hasDataPeriods
                ? t("pages.dashboard.periodHint")
                : t("pages.dashboard.periodHintEmpty")}
            </span>
            <button
              type="button"
              className="dashboard-period-meta__today"
              onClick={() => pick(now.getFullYear(), now.getMonth() + 1)}
            >
              {t("pages.dashboard.periodToday")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
