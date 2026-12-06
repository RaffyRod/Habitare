import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { AptBadge, PageHeader, Panel, PanelBody, PanelHead } from "../components/ui";
import { useAuth } from "../context/AuthContext";

const todayReminders = [
  { apt: "1A", name: "Frank Encarnacion Pérez", day: 5, amount: "10,000" },
  { apt: "2A", name: "Raúl Peguero", day: 5, amount: "10,000" },
];

const pendingWeek = [
  { apt: "1A", name: "Frank Encarnacion Pérez", amount: "RD$ 10,000", status: "Sin recibo" },
  { apt: "3C", name: "Emily Zamora", amount: "RD$ 8,500", status: "Sin recibo" },
  { apt: "7B", name: "Yanileise Morales", amount: "RD$ 9,000", status: "Borrador" },
];

const activity = [
  {
    title: "Recordatorio Gmail · Apt 1A y 2A",
    hint: "Hoy 00:00 · Día de pago acordado",
  },
  {
    title: "PDF guardado · Frank · Noviembre 2026",
    hint: "Mis Documentos\\Habitare\\Diciembre 2026\\…",
  },
  {
    title: "Backup semanal enviado",
    hint: "Viernes 8:00 AM · Gmail admin",
  },
];

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={`Diciembre 2026 · Semana 1 · Hola, ${user?.displayName}`}
        actions={
          <>
            <Link
              to="/historial"
              className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-white/50 dark:hover:bg-white/5"
            >
              Ver historial
            </Link>
            <Link
              to="/recibo"
              className="rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)]"
            >
              Generar recibo
            </Link>
          </>
        }
      />

      <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Inquilinos activos", value: "24", hint: "Secciones A–E" },
          {
            label: "Recibos este mes",
            value: "18",
            hint: "6 pendientes por emitir",
          },
          {
            label: "Contratos por vencer",
            value: "3",
            hint: "Próximos 90 días",
          },
          {
            label: "Cobrado (mes)",
            value: "RD$162k",
            hint: "Solo alquileres pagados",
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
            title: "Lote mensual",
            text: "Generar recibos de alquiler pendientes de diciembre",
          },
          {
            to: "/recibo",
            title: "Recibo histórico",
            text: "Cargar mes o año pasado · se guarda en Mis Documentos",
          },
          {
            to: "/configuracion",
            title: "Recordatorios y carpeta",
            text: "Gmail 12:00 AM · Mis Documentos\\Habitare",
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
            <span className="mt-1 block text-sm text-[var(--muted)]">{item.text}</span>
          </Link>
        ))}
      </section>

      <Panel className="mb-4">
        <PanelHead
          title="Cobros de hoy · recordatorio 12:00 AM"
          meta={<StatusPill tone="warn">2 avisos enviados</StatusPill>}
        />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
              <tr>
                <th className="px-4 py-3">Apt</th>
                <th className="px-4 py-3">Inquilino</th>
                <th className="px-4 py-3 text-right">Día pactado</th>
                <th className="px-4 py-3 text-right">Monto</th>
                <th className="px-4 py-3 text-center">Recordatorio</th>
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
                      Generar recibo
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
            title="Pendientes de esta semana"
            meta={<span className="text-xs text-[var(--muted)]">6 apts</span>}
          />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3">Apt</th>
                  <th className="px-4 py-3">Inquilino</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                  <th className="px-4 py-3 text-center">Estado</th>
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
                        tone={row.status === "Borrador" ? "info" : "warn"}
                      >
                        {row.status}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <PanelHead title="Actividad reciente" />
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
                  <span className="text-xs text-[var(--muted)]">{item.hint}</span>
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
