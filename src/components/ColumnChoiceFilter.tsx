import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type ColumnChoiceOption = {
  value: string;
  label: string;
};

type ColumnChoiceFilterProps = {
  /** Accessible name for the funnel control. */
  label: string;
  options: ColumnChoiceOption[];
  value: string;
  onChange: (value: string) => void;
  /** Value that means “no filter” (button inactive). Defaults to first option. */
  clearValue?: string;
  testId?: string;
  align?: "left" | "center" | "right";
};

/**
 * Compact funnel filter for table headers (Ganancias APTO pattern).
 * Single-choice list in a fixed portal menu.
 */
export function ColumnChoiceFilter({
  label,
  options,
  value,
  onChange,
  clearValue,
  testId = "column-filter",
  align = "left",
}: ColumnChoiceFilterProps) {
  const inactiveValue = clearValue ?? options[0]?.value ?? "";
  const active = value !== inactiveValue;
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const menuWidth = 220;
    const pad = 12;
    let left = rect.left;
    if (align === "right") left = rect.right - menuWidth;
    if (align === "center") left = rect.left + rect.width / 2 - menuWidth / 2;
    left = Math.max(pad, Math.min(left, window.innerWidth - menuWidth - pad));
    const top = Math.min(rect.bottom + 6, window.innerHeight - pad);
    setPos({ top, left });
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (btnRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`inline-grid h-6 w-6 shrink-0 place-items-center rounded-md border text-[0.7rem] transition-colors ${
          active || open
            ? "border-[var(--green-700)] bg-[var(--green-700)] text-white"
            : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--green-700)] hover:text-[var(--ink)]"
        }`}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listId}
        data-testid={testId}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <svg
          viewBox="0 0 16 16"
          width="12"
          height="12"
          aria-hidden="true"
          fill="currentColor"
        >
          <path d="M1.5 2.5h13l-4.5 5.2V13l-4-1.5V7.7L1.5 2.5z" />
        </svg>
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              role="listbox"
              id={listId}
              aria-label={label}
              data-testid={`${testId}-menu`}
              className="fixed z-[80] w-[min(13.75rem,calc(100vw-1.5rem))] rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1.5 shadow-[0_16px_40px_rgba(6,38,28,0.22)]"
              style={{ top: pos.top, left: pos.left }}
            >
              <ul className="m-0 max-h-64 list-none overflow-y-auto p-0">
                {options.map((opt) => {
                  const selected = opt.value === value;
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        data-testid={`${testId}-opt-${opt.value || "all"}`}
                        className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-left text-sm font-bold transition-colors ${
                          selected
                            ? "bg-[var(--green-700)] text-white"
                            : "text-[var(--ink)] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                        }`}
                        onClick={() => {
                          onChange(opt.value);
                          setOpen(false);
                        }}
                      >
                        {opt.label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

type SortableFilterHeaderProps = {
  label: ReactNode;
  sortLabel: string;
  sortActive: boolean;
  sortDir: "asc" | "desc";
  onSort: () => void;
  filter?: ReactNode;
  align?: "left" | "center" | "right";
  className?: string;
};

/**
 * Table header cell: sort toggle + optional funnel filter.
 */
export function SortableFilterHeader({
  label,
  sortLabel,
  sortActive,
  sortDir,
  onSort,
  filter,
  align = "left",
  className = "",
}: SortableFilterHeaderProps) {
  const justify =
    align === "center"
      ? "justify-center"
      : align === "right"
        ? "justify-end"
        : "justify-start";
  return (
    <th
      className={`px-2.5 py-2 whitespace-nowrap ${
        align === "center"
          ? "text-center"
          : align === "right"
            ? "text-right"
            : "text-left"
      } ${className}`}
    >
      <div className={`inline-flex items-center gap-1 ${justify}`}>
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 whitespace-nowrap font-extrabold tracking-wide uppercase hover:text-[var(--ink)] ${justify}`}
          aria-label={sortLabel}
          aria-pressed={sortActive}
          onClick={onSort}
        >
          {label}
          <span
            aria-hidden
            className={`text-[0.85rem] normal-case ${
              sortActive ? "text-[var(--green-700)]" : "opacity-40"
            }`}
          >
            {sortActive ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
          </span>
        </button>
        {filter}
      </div>
    </th>
  );
}
