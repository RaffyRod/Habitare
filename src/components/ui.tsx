import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type ChangeEventHandler,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { useLocale } from "../context/LocaleContext";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-brand text-[clamp(1.85rem,1.5rem+1.2vw,2.35rem)] font-semibold leading-tight text-[var(--green-900)] dark:text-[var(--cream-100)]">
          {title}
        </h1>
        {description ? (
          typeof description === "string" ? (
            <p className="mt-1.5 text-[0.95rem] font-medium text-[var(--muted)]">
              {description}
            </p>
          ) : (
            description
          )
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  children,
  className = "",
  ...rest
}: {
  children: ReactNode;
  className?: string;
} & HTMLAttributes<HTMLElement>) {
  const overflowClass = /\boverflow-/.test(className) ? "" : "overflow-hidden";
  return (
    <section
      className={`${overflowClass} rounded-2xl border border-[var(--line)] shadow-soft ${className}`.trim()}
      style={{ background: "var(--surface)" }}
      {...rest}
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
  return "form-control box-border h-8 w-max min-w-[5.5rem] shrink-0 rounded-lg border border-[var(--line)] bg-[var(--field)] px-2 pr-7 text-sm font-semibold leading-none text-[var(--ink)] outline-none focus:border-[var(--green-700)]";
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
        <span className="text-[0.82rem] font-medium leading-snug text-[var(--ink)]">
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
  return `form-control box-border ${CONTROL_H} w-full min-w-0 rounded-[10px] border border-[var(--line)] bg-[var(--field)] px-3 text-[0.95rem] font-semibold leading-none text-[var(--ink)] outline-none focus:border-[var(--green-700)]`;
}

type SearchFieldProps = {
  id?: string;
  value: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
  "data-testid"?: string;
  autoFocus?: boolean;
};

/**
 * Soft toolbar search with leading icon — use instead of bare search inputs.
 */
export function SearchField({
  id,
  value,
  onChange,
  placeholder,
  "aria-label": ariaLabel,
  className = "",
  "data-testid": testId,
  autoFocus,
}: SearchFieldProps) {
  return (
    <label className={`search-field ${className}`.trim()}>
      <svg
        className="search-field__icon"
        viewBox="0 0 16 16"
        width="15"
        height="15"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="7" cy="7" r="4.25" />
        <path d="M10.35 10.35 13.5 13.5" />
      </svg>
      <input
        id={id}
        type="search"
        className="search-field__input"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        aria-label={ariaLabel}
        data-testid={testId}
        autoFocus={autoFocus}
      />
    </label>
  );
}

/** Multi-line control — no fixed height; padded so text is not flush to the border */
export function textareaClassName() {
  return `form-control box-border min-h-[5.5rem] w-full min-w-0 resize-y rounded-[10px] border border-[var(--line)] bg-[var(--field)] px-3.5 py-3.5 text-[0.95rem] font-medium leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--green-700)]`;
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
      className={`flex ${CONTROL_H} min-w-0 items-stretch overflow-hidden rounded-[10px] border border-[var(--line)] bg-[var(--field)] focus-within:border-[var(--green-700)]`}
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

export type AptBadgeStatus = "ok" | "pending" | "partial";

function AptStatusIcon({ status }: { status: AptBadgeStatus }) {
  if (status === "ok") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 2.6l2.7 6.1 6.6.6-5 4.4 1.5 6.5L12 16.8 6.2 20.2l1.5-6.5-5-4.4 6.6-.6L12 2.6z"
        />
      </svg>
    );
  }
  if (status === "partial") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M7.5 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zm9 10a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5zM17.7 5.3l1.4 1.4L6.7 18.7 5.3 17.3 17.7 5.3z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M14.2 3.1c.3-.4.9-.5 1.3-.2l1.2.9c.4.3.5.9.2 1.3l-.5.7c.9.4 1.7 1 2.3 1.8l.8-.3c.5-.2 1 .1 1.2.6l.4 1.3c.2.5-.1 1-.6 1.2l-.9.3c.1.5.1 1 .1 1.5 0 4.1-3.3 7.4-7.4 7.4S5 16.4 5 12.3 8.3 4.9 12.4 4.9c.7 0 1.4.1 2 .3l-.2-.7zm-1.8 6.2c-2.3 0-4.1 1.9-4.1 4.1s1.9 4.1 4.1 4.1 4.1-1.9 4.1-4.1-1.8-4.1-4.1-4.1z"
      />
      <circle fill="currentColor" cx="18.2" cy="4.2" r="1.1" />
    </svg>
  );
}

/**
 * Apartment chip. Optional status uses corner-burst icon (star / bomb / %).
 */
export function AptBadge({
  children,
  status,
}: {
  children: ReactNode;
  status?: AptBadgeStatus;
}) {
  if (!status) {
    return <span className="apt-badge">{children}</span>;
  }
  return (
    <span className={`apt-status apt-status--${status} apt-status--burst`}>
      <span className="apt-status__ico" aria-hidden="true">
        <AptStatusIcon status={status} />
      </span>
      <span className="apt-status__label">{children}</span>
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
      className={`btn-primary rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)] disabled:cursor-not-allowed disabled:opacity-55 ${props.className ?? ""}`}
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
      className={`rounded-xl border border-[color-mix(in_srgb,var(--ink)_28%,var(--line))] bg-[color-mix(in_srgb,var(--ink)_4%,transparent)] px-4 py-2.5 text-sm font-bold text-[var(--ink)] hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-45 dark:border-[color-mix(in_srgb,var(--ink)_22%,var(--line))] dark:bg-white/[0.06] dark:hover:bg-white/10 ${props.className ?? ""}`}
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
  const { t } = useLocale();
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
      const panel = panelRef.current;
      const preferred = panel?.querySelector<HTMLElement>(
        "input:not([type='hidden']):not([disabled]), textarea:not([disabled]), select:not([disabled])",
      );
      const fallback = panel?.querySelector<HTMLElement>(
        "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
      );
      (preferred ?? fallback)?.focus();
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
        className="absolute inset-0 border-0 bg-[var(--green-900)]/55 backdrop-blur-[3px]"
        aria-label={t("common.close")}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`relative z-10 max-h-[min(90vh,52rem)] w-full overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 shadow-soft ${
          size === "lg" ? "max-w-3xl" : "max-w-lg"
        }`}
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
            {t("common.close")}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
