import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import {
  AptBadge,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";

const todayReminders = [
  { apt: "1A", name: "Frank Encarnacion Pérez", day: 5, amount: "10,000" },
  { apt: "2A", name: "Raúl Peguero", day: 5, amount: "10,000" },
];

const pendingWeek = [
  {
    apt: "1A",
    name: "Frank Encarnacion Pérez",
    amount: "RD$ 10,000",
    status: "no-receipt" as const,
  },
  {
    apt: "3C",
    name: "Emily Zamora",
    amount: "RD$ 8,500",
    status: "no-receipt" as const,
  },
  {
    apt: "7B",
    name: "Yanileise Morales",
    amount: "RD$ 9,000",
    status: "draft" as const,
  },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLocale();

  const activity = [
    {
      title: t("pages.dashboard.activityGmailTitle"),
      hint: t("pages.dashboard.activityReminderHint"),
    },
    {
      title: t("pages.dashboard.activityPdfTitle"),
      hint: t("pages.dashboard.activityPdfHint"),
    },
    {
      title: t("pages.dashboard.activityBackupTitle"),
      hint: t("pages.dashboard.activityBackupHint"),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("pages.dashboard.title")}
        description={t("pages.dashboard.description", {
          name: user?.displayName ?? "",
        })}
        actions={
          <>
            <Link
              to="/historial"
              className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-white/50 dark:hover:bg-white/5"
            >
              {t("pages.dashboard.viewHistory")}
            </Link>
            <Link
              to="/recibo"
              className="rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)]"
            >
              {t("pages.dashboard.newReceipt")}
            </Link>
          </>
        }
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: t("pages.dashboard.statTenants"),
            value: "24",
            hint: t("pages.dashboard.statActiveHint"),
          },
          {
            label: t("pages.dashboard.statReceipts"),
            value: "18",
            hint: t("pages.dashboard.statReceiptsHint"),
          },
          {
            label: t("pages.dashboard.statContracts"),
            value: "3",
            hint: t("pages.dashboard.statContractsHint"),
          },
          {
            label: t("pages.dashboard.statCollected"),
            value: "RD$162k",
            hint: t("pages.dashboard.statCollectedHint"),
          },
        ].map((stat) => (
          <article
            key={stat.label}
            className="rounded-2xl border border-[var(--line)] p-4 shadow-soft"
            style={{ background: "var(--surface)" }}
          >
            <div className="text-sm text-[var(--muted)]">{stat.label}</div>
            <div className="mt-1 font-brand text-3xl text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {stat.value}
            </div>
            <div className="mt-2 text-xs text-[var(--muted)]">{stat.hint}</div>
          </article>
        ))}
      </section>

      <section className="mb-6 grid gap-3 md:grid-cols-3">
        {[
          {
            to: "/recibo",
            title: t("pages.dashboard.monthlyBatch"),
            text: t("pages.dashboard.monthlyBatchText"),
          },
          {
            to: "/recibo",
            title: t("pages.dashboard.historicReceipt"),
            text: t("pages.dashboard.historicReceiptText"),
          },
          {
            to: "/configuracion",
            title: t("pages.dashboard.remindersFolder"),
            text: t("pages.dashboard.remindersFolderText"),
          },
        ].map((item) => (
          <Link
            key={item.title}
            to={item.to}
            className="rounded-2xl border border-[var(--line)] p-4 shadow-soft transition hover:border-[var(--gold-500)]"
            style={{ background: "var(--surface)" }}
          >
            <strong className="field-label block font-brand text-lg font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {item.title}
            </strong>
            <span className="mt-1 block text-sm text-[var(--muted)]">
              {item.text}
            </span>
          </Link>
        ))}
      </section>

      <Panel className="mb-4">
        <PanelHead
          title={t("pages.dashboard.todayReminders")}
          meta={
            <StatusPill tone="warn">
              {t("pages.dashboard.remindersSent", { n: 2 })}
            </StatusPill>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
              <tr>
                <th className="px-4 py-3">{t("pages.dashboard.colApt")}</th>
                <th className="px-4 py-3">{t("pages.dashboard.colTenant")}</th>
                <th className="px-4 py-3 text-right">
                  {t("pages.dashboard.colDayAgreed")}
                </th>
                <th className="px-4 py-3 text-right">
                  {t("pages.dashboard.colAmount")}
                </th>
                <th className="px-4 py-3 text-center">
                  {t("pages.dashboard.colReminder")}
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {todayReminders.map((row) => (
                <tr key={row.apt} className="border-t border-[var(--line)]">
                  <td className="px-4 py-3">
                    <AptBadge>{row.apt}</AptBadge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{row.name}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    Día {row.day}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {row.amount}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <StatusPill tone="ok">Enviado 00:00</StatusPill>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to="/recibo"
                      className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      {t("nav.receipts_new")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead
            title={t("pages.dashboard.pendingWeek")}
            meta={<span className="text-xs text-[var(--muted)]">6 apts</span>}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">{t("pages.dashboard.colApt")}</th>
                  <th className="px-4 py-3">
                    {t("pages.dashboard.colTenant")}
                  </th>
                  <th className="px-4 py-3 text-right">
                    {t("pages.dashboard.colAmount")}
                  </th>
                  <th className="px-4 py-3 text-center">
                    {t("pages.dashboard.colStatus")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pendingWeek.map((row) => (
                  <tr key={row.apt} className="border-t border-[var(--line)]">
                    <td className="px-4 py-3">
                      <AptBadge>{row.apt}</AptBadge>
                    </td>
                    <td className="px-4 py-3">{row.name}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {row.amount}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusPill
                        tone={row.status === "draft" ? "info" : "warn"}
                      >
                        {row.status === "draft"
                          ? t("pages.dashboard.statusDraft")
                          : t("pages.dashboard.statusNoReceipt")}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <PanelHead title={t("pages.dashboard.recentActivity")} />
          <PanelBody className="grid gap-3">
            {activity.map((item) => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-3 last:border-0 last:pb-0"
              >
                <div>
                  <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                    {item.title}
                  </strong>
                  <span className="text-xs text-[var(--muted)]">
                    {item.hint}
                  </span>
                </div>
                <StatusPill tone="ok">OK</StatusPill>
              </div>
            ))}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
