import { useLocale } from "../context/LocaleContext";
import type { MessageKey } from "../i18n/messages";
import { formatRd } from "../lib/money";

export type GananciasChartPoint = {
  month: number;
  income: number;
  egresos: number;
  gain: number;
  faltante: number;
};

type Props = {
  points: GananciasChartPoint[];
  title: string;
};

/**
 * Lightweight SVG bars for cobrado / egresos / ganancia / faltante by month.
 */
export function GananciasTrendChart({ points, title }: Props) {
  const { t } = useLocale();
  const max = Math.max(
    ...points.flatMap((p) => [p.income, p.egresos, p.gain, p.faltante]),
    1,
  );

  return (
    <section
      className="ganancias-chart rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft"
      data-testid="ganancias-chart"
    >
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="font-brand m-0 text-xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
          {title}
        </h2>
        <ul
          className="ganancias-chart__legend m-0 flex list-none flex-wrap gap-3 p-0 text-xs font-extrabold"
          data-testid="ganancias-chart-legend"
        >
          <li className="inline-flex items-center gap-1.5">
            <span className="ganancias-chart__swatch ganancias-chart__swatch--income" />
            {t("pages.earnings.colIncome")}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="ganancias-chart__swatch ganancias-chart__swatch--out" />
            {t("pages.earnings.egresosChip")}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="ganancias-chart__swatch ganancias-chart__swatch--gain" />
            {t("pages.earnings.gainChip")}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span className="ganancias-chart__swatch ganancias-chart__swatch--gap" />
            {t("pages.earnings.faltanteChip")}
          </li>
        </ul>
      </div>
      <div
        className="ganancias-chart__grid"
        role="img"
        aria-label={title}
        data-testid="ganancias-chart-grid"
      >
        {points.map((p) => {
          const monthKey = `common.month.${p.month}` as MessageKey;
          return (
            <div
              key={p.month}
              className="ganancias-chart__col"
              data-testid={`ganancias-chart-month-${p.month}`}
            >
              <div className="ganancias-chart__bars" aria-hidden="true">
                <span
                  className="ganancias-chart__bar ganancias-chart__bar--income"
                  style={{ height: `${(p.income / max) * 100}%` }}
                  title={formatRd(p.income)}
                  data-testid={`ganancias-bar-income-${p.month}`}
                  data-value={p.income.toFixed(2)}
                />
                <span
                  className="ganancias-chart__bar ganancias-chart__bar--out"
                  style={{ height: `${(p.egresos / max) * 100}%` }}
                  title={formatRd(p.egresos)}
                  data-testid={`ganancias-bar-egresos-${p.month}`}
                  data-value={p.egresos.toFixed(2)}
                />
                <span
                  className="ganancias-chart__bar ganancias-chart__bar--gain"
                  style={{ height: `${(p.gain / max) * 100}%` }}
                  title={formatRd(p.gain)}
                  data-testid={`ganancias-bar-gain-${p.month}`}
                  data-value={p.gain.toFixed(2)}
                />
                <span
                  className="ganancias-chart__bar ganancias-chart__bar--gap"
                  style={{ height: `${(p.faltante / max) * 100}%` }}
                  title={formatRd(p.faltante)}
                  data-testid={`ganancias-bar-faltante-${p.month}`}
                  data-value={p.faltante.toFixed(2)}
                />
              </div>
              <span className="ganancias-chart__label">{t(monthKey)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
