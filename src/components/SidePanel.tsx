"use client";

import { useRef, type ReactNode } from "react";
import s from "./SidePanel.module.css";

/**
 * A trigger button that opens a side panel from the right. The panel's content is rendered on the server and
 * passed in as children; give its heading the id in `titleId`.
 */
export function SidePanel({
  trigger,
  variant = "card",
  label,
  titleId,
  children,
}: {
  trigger: ReactNode;
  /** "card" is the big teaser card; "link" is a small button for the footer. */
  variant?: "card" | "link";
  /** Shown in the panel's top bar, and used to name the close button. */
  label: string;
  titleId: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = () => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>("[data-scroll]")?.scrollTo({ top: 0 });
  };
  const close = () => ref.current?.close();
  return (
    <>
      <button
        type="button"
        className={variant === "card" ? s.teaser : s.linkBtn}
        onClick={open}
        aria-haspopup="dialog"
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        className={s.drawer}
        aria-labelledby={titleId}
        onClick={(e) => {
          // A click on the backdrop lands on the dialog element itself.
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className={s.panel} data-scroll>
          <div className={s.bar}>
            <span className={s.kicker}>{label}</span>
            <button type="button" className={s.close} onClick={close} aria-label={`Close ${label}`}>
              ×
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
