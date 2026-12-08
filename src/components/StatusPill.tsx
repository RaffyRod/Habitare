type StatusTone = "ok" | "warn" | "bad" | "info";

export function StatusPill({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: StatusTone;
}) {
  return <span className={`status-pill status-pill--${tone}`}>{children}</span>;
}
