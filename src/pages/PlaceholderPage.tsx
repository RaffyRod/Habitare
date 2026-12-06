export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-brand text-3xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
        {title}
      </h1>
      <p className="mt-2 text-[var(--muted)]">{description}</p>
      <div
        className="mt-6 rounded-2xl border border-dashed border-[var(--line)] p-6 text-sm text-[var(--muted)]"
        style={{ background: "var(--surface)" }}
      >
        Pantalla en construcción · la lógica de dominio ya tiene unit tests.
      </div>
    </div>
  );
}
