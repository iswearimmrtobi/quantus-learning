import { useEffect, useRef, type ReactNode } from "react";

/**
 * A dialog over the page: closed by Escape or by a click on the dimmed page around it (a press
 * that starts inside the dialog never closes it, so selecting text does not). Focus moves into
 * it, unless a child already took it.
 */
export function Modal({
  labelledBy,
  className,
  onClose,
  children,
}: {
  labelledBy: string;
  className?: string;
  onClose(): void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!dialog.current?.contains(document.activeElement))
      dialog.current?.focus();
  }, []);
  return (
    <div
      className="learn-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialog}
        className={className ? `learn-dialog ${className}` : "learn-dialog"}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
