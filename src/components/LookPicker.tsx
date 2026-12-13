"use client";

import { useEffect, useState } from "react";

/** Theme-preview switcher. Mockup only: lets Taylor flip between candidate looks. */
const LOOKS = [
  { key: "", label: "Current" },
  { key: "fireworks", label: "1 · Fireworks finish line" },
  { key: "sunrise", label: "2 · Sunrise over the lagoon" },
  { key: "poster", label: "3 · Retro park poster" },
] as const;

/** Runs before paint: ?look=… wins, then the last look picked. */
export const LOOK_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).get("look");var l=q!==null?q:localStorage.getItem("look")||"";if(q!==null)localStorage.setItem("look",q);if(l)document.documentElement.dataset.look=l;}catch(e){}})();`;

function applyLook(key: string) {
  const root = document.documentElement;
  if (key) root.setAttribute("data-look", key);
  else root.removeAttribute("data-look");
}

export function LookPicker() {
  const [look, setLook] = useState("");
  useEffect(() => {
    // Read the look the inline script applied before hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLook(document.documentElement.dataset.look ?? "");
  }, []);
  function pick(key: string) {
    setLook(key);
    applyLook(key);
    try {
      localStorage.setItem("look", key);
    } catch {}
    const u = new URL(location.href);
    if (key) u.searchParams.set("look", key);
    else u.searchParams.delete("look");
    history.replaceState(null, "", u);
  }
  return (
    <div className="lookpick" role="group" aria-label="Preview a visual theme">
      <span>Preview look</span>
      {LOOKS.map((l) => (
        <button key={l.key} type="button" aria-pressed={look === l.key} onClick={() => pick(l.key)}>
          {l.label}
        </button>
      ))}
    </div>
  );
}
