"use client";

import { useRef, type ReactNode } from "react";
import s from "./ElNinoExplainer.module.css";

/** A teaser button that opens a side panel. The panel's content is rendered on the server and passed in. */
export function ElNinoDrawer({ teaser, children }: { teaser: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = () => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>("[data-scroll]")?.scrollTo({ top: 0 });
  };
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className={s.teaser} onClick={open} aria-haspopup="dialog">
        {teaser}
      </button>
      <dialog
        ref={ref}
        className={s.drawer}
        aria-labelledby="el-nino-title"
        onClick={(e) => {
          // A click on the backdrop lands on the dialog element itself.
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className={s.panel} data-scroll>
          <div className={s.bar}>
            <span className={s.kicker}>El Niño background</span>
            <button type="button" className={s.close} onClick={close} aria-label="Close the El Niño background panel">
              ×
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
