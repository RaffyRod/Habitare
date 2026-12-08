import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="font-brand text-[clamp(1.85rem,1.5rem+1.2vw,2.35rem)] font-semibold leading-tight text-[var(--green-900)] dark:text-[var(--cream-100)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-[0.95rem] text-[var(--muted)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`overflow-hidden rounded-2xl border border-[var(--line)] shadow-soft ${className}`}
      style={{ background: "var(--surface)" }}
    >
      {children}
    </section>
  );
}

export function PanelHead({
  title,
  meta,
  actions,
}: {
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-[var(--line)] px-4 py-2.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2 className="font-brand text-xl font-semibold leading-none tracking-wide text-[var(--green-900)] dark:text-[var(--cream-100)]">
          {title}
        </h2>
        {meta ? <div className="flex items-center">{meta}</div> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/** Compact control for toolbar filters (not full h-11 form fields). */
export function filterSelectClassName() {
  return "box-border h-8 w-auto min-w-[5.5rem] rounded-lg border border-[var(--line)] bg-white px-2 pr-7 text-sm leading-none text-[var(--ink)] outline-none focus:border-[var(--green-700)] dark:bg-[#101a16] dark:text-[#e8f2ec]";
}

export function PanelBody({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`p-4 ${className}`}>{children}</div>;
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className = "",
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid min-w-0 content-start gap-1.5 ${className}`}>
      <label
        htmlFor={htmlFor}
        className="field-label flex min-h-[1.4rem] items-end font-brand text-[1.05rem] font-semibold leading-none text-[var(--green-900)] dark:text-[var(--cream-100)]"
      >
        {label}
      </label>
      {children}
      {hint ? (
        <span className="text-[0.78rem] leading-snug text-[var(--muted)]">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** Section divider inside forms — clear, readable, not tiny gold caps */
export function FormSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-4 border-t border-[var(--line)] pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-brand text-lg font-semibold leading-none text-[var(--green-900)] dark:text-[var(--cream-100)]">
        {title}
      </h3>
      {children}
    </div>
  );
}

const CONTROL_H = "h-11"; // 44px — shared by input/select/money/locked

export function inputClassName() {
  return `box-border ${CONTROL_H} w-full min-w-0 rounded-[10px] border border-[var(--line)] bg-white px-3 text-[0.95rem] leading-none text-[var(--ink)] outline-none focus:border-[var(--green-700)] dark:bg-[#101a16] dark:text-[#e8f2ec]`;
}

/** Multi-line control — no fixed height; padded so text is not flush to the border */
export function textareaClassName() {
  return `box-border min-h-[5.5rem] w-full min-w-0 resize-y rounded-[10px] border border-[var(--line)] bg-white px-3.5 py-3.5 text-[0.95rem] leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--green-700)] dark:bg-[#101a16] dark:text-[#e8f2ec]`;
}

/** Extra right padding so native chevron never clips option text */
export function selectClassName() {
  return `${inputClassName()} appearance-auto pr-10`;
}

/** Read-only auto value — same height as inputs for grid alignment */
export function LockedValue({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      className={`box-border flex ${CONTROL_H} w-full min-w-0 items-center rounded-[10px] border border-[var(--line)] bg-black/[0.04] px-3 text-[0.95rem] font-semibold tabular-nums text-[var(--green-900)] dark:bg-white/[0.04] dark:text-[var(--cream-100)]`}
      aria-readonly="true"
    >
      {children}
    </div>
  );
}

export function MoneyInput({
  id,
  value,
  onChange,
  readOnly,
}: {
  id?: string;
  value: string | number;
  onChange?: (value: string) => void;
  readOnly?: boolean;
}) {
  return (
    <div
      className={`flex ${CONTROL_H} min-w-0 items-stretch overflow-hidden rounded-[10px] border border-[var(--line)] bg-white focus-within:border-[var(--green-700)] dark:bg-[#101a16]`}
    >
      <span className="field-label flex shrink-0 items-center border-r border-[var(--line)] bg-black/[0.04] px-3 font-brand text-base font-semibold text-[var(--green-900)] dark:bg-white/[0.06] dark:text-[var(--cream-100)]">
        RD$
      </span>
      <input
        id={id}
        type="number"
        readOnly={readOnly}
        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-[0.95rem] font-semibold leading-none tabular-nums outline-none dark:text-[#e8f2ec]"
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      />
    </div>
  );
}

export function AptBadge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-md bg-[var(--gold-100)] px-2 py-0.5 text-xs font-bold text-[var(--green-900)]">
      {children}
    </span>
  );
}

export function BtnPrimary({
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)] disabled:opacity-60 ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function BtnGhost({
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-black/5 dark:hover:bg-white/5 ${props.className ?? ""}`}
    >
      {children}
    </button>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = "md",
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => {
      const focusable = panelRef.current?.querySelector<HTMLElement>(
        "input:not([type='hidden']), textarea, select, button",
      );
      focusable?.focus();
    }, 0);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 border-0 bg-[var(--green-900)]/45 backdrop-blur-[2px]"
        aria-label="Cerrar"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 max-h-[min(90vh,52rem)] w-full overflow-y-auto rounded-2xl border border-[var(--line)] p-5 shadow-soft ${
          size === "lg" ? "max-w-3xl" : "max-w-lg"
        }`}
        style={{ background: "var(--surface)" }}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2
            id={titleId}
            className="font-brand text-xl font-semibold tracking-wide text-[var(--green-900)] dark:text-[var(--cream-100)]"
          >
            {title}
          </h2>
          <button
            type="button"
            className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
            onClick={onClose}
          >
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
