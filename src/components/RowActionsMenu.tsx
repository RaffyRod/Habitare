import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type RowActionItem = {
  id: string;
  label: string;
  onSelect: () => void;
  tone?: "default" | "danger";
  testId?: string;
};

type Props = {
  /** Accessible name; shown as button text unless iconOnly. */
  label: string;
  items: RowActionItem[];
  align?: "left" | "right";
  /** Compact ⋯ trigger; header already names the column. */
  iconOnly?: boolean;
};

type MenuPos = {
  top: number;
  left: number;
};

/**
 * Compact table row actions trigger with a portal dropdown
 * so overflow scroll containers do not clip or stretch the cell.
 */
export function RowActionsMenu({
  label,
  items,
  align = "right",
  iconOnly = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;

    function place() {
      const btn = triggerRef.current;
      const menu = menuRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const menuWidth = menu?.offsetWidth ?? 168;
      const menuHeight = menu?.offsetHeight ?? 0;
      const gap = 6;
      const pad = 8;

      let left = align === "right" ? rect.right - menuWidth : rect.left;
      left = Math.max(pad, Math.min(left, window.innerWidth - menuWidth - pad));

      let top = rect.bottom + gap;
      if (
        menuHeight > 0 &&
        top + menuHeight > window.innerHeight - pad &&
        rect.top - gap - menuHeight >= pad
      ) {
        top = rect.top - gap - menuHeight;
      }
      setPos({ top, left });
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, items.length]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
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

  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`btn-table inline-flex items-center justify-center gap-1.5 ${
          iconOnly ? "h-8 w-8 min-w-8 px-0" : ""
        }`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        {iconOnly ? (
          <span aria-hidden className="text-base leading-none">
            ⋯
          </span>
        ) : (
          <>
            {label}
            <span aria-hidden className="text-[0.7rem] opacity-70">
              ▾
            </span>
          </>
        )}
      </button>
      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              className="fixed z-[80] min-w-[10.5rem] overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_14px_36px_rgba(6,38,28,0.22)]"
              style={{ top: pos.top, left: pos.left }}
            >
              {items.map((item, index) => (
                <MenuButton
                  key={item.id}
                  item={item}
                  bordered={index > 0}
                  onDone={() => setOpen(false)}
                />
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function MenuButton({
  item,
  bordered,
  onDone,
}: {
  item: RowActionItem;
  bordered: boolean;
  onDone: () => void;
}): ReactNode {
  const danger = item.tone === "danger";
  return (
    <button
      type="button"
      role="menuitem"
      data-testid={item.testId}
      className={`block w-full px-3 py-2.5 text-left text-sm font-semibold ${
        bordered ? "border-t border-[var(--line)]" : ""
      } ${
        danger
          ? "text-red-800 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/40"
          : "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
      }`}
      onClick={() => {
        onDone();
        item.onSelect();
      }}
    >
      {item.label}
    </button>
  );
}
