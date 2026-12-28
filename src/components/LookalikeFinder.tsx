"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { oniText } from "@/lib/format";
import { RACE_DAYS, RACE_ERA_LABEL, RACE_WEEKENDS, TARGET } from "@/lib/data";
import {
  isWet,
  marathonDay,
  patternOf,
  rankLookalikes,
  SCENARIO_BY_KEY,
  summarizeScenarios,
  typicalInput,
  type ForecastInput,
} from "@/lib/scenarios";
import { RainDrop } from "./RainDrop";

interface Props {
  /** Values from the live forecast, if it reaches race week. */
  initial: ForecastInput[] | null;
}

interface Field {
  low: string;
  high: string;
  wet: boolean;
}

const EMPTY: Field[] = RACE_DAYS.map(() => ({ low: "", high: "", wet: false }));

const toFields = (input: ForecastInput[] | null): Field[] =>
  input
    ? RACE_DAYS.map((_, i) => ({
        low: input[i]?.low?.toString() ?? "",
        high: input[i]?.high?.toString() ?? "",
        wet: input[i]?.wet ?? false,
      }))
    : EMPTY;

/** One button per scenario, filled with the typical weekend shown on its card. */
const PRESETS = summarizeScenarios(RACE_WEEKENDS).map((sum) => ({
  scenario: SCENARIO_BY_KEY[sum.key],
  fields: toFields(typicalInput(sum.typical)),
}));

const sameFields = (a: Field[], b: Field[]) =>
  a.every((f, i) => f.low === b[i].low && f.high === b[i].high && f.wet === b[i].wet);

export function LookalikeFinder({ initial }: Props) {
  const [fields, setFields] = useState<Field[]>(() => toFields(initial));

  const input: ForecastInput[] = fields.map((f) => ({
    low: f.low === "" ? null : Number(f.low),
    high: f.high === "" ? null : Number(f.high),
    wet: f.wet,
  }));
  const matches = rankLookalikes(RACE_WEEKENDS, input, TARGET.expectedOni);
  const picked = PRESETS.find((p) => sameFields(p.fields, fields));
  const given = input.filter((x) => x.low != null || x.high != null).length;

  // Animate re-ranking (FLIP): rows slide from their old slot to the new one; newly ranked rows fade in.
  const listRef = useRef<HTMLOListElement>(null);
  const lastTops = useRef(new Map<string, number>());
  const order = matches.map((m) => m.weekend.y).join(",");
  useLayoutEffect(() => {
    const ol = listRef.current;
    if (!ol) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prev = lastTops.current;
    const next = new Map<string, number>();
    for (const li of Array.from(ol.children) as HTMLElement[]) {
      const y = li.dataset.y ?? "";
      next.set(y, li.offsetTop);
      if (still || prev.size === 0) continue;
      const before = prev.get(y);
      if (before == null) {
        li.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], {
          duration: 320,
          easing: "ease-out",
        });
      } else if (Math.abs(before - li.offsetTop) > 1) {
        li.animate([{ transform: `translateY(${before - li.offsetTop}px)` }, { transform: "none" }], {
          duration: 450,
          easing: "cubic-bezier(.2,.8,.2,1)",
        });
      }
    }
    lastTops.current = next;
  }, [order]);

  const set = (i: number, patch: Partial<Field>) =>
    setFields((fs) => fs.map((f, k) => (k === i ? { ...f, ...patch } : f)));

  return (
    <div className="wrap mgrid">
      <div>
        <span className="era race">{RACE_ERA_LABEL}</span>
        <h2>Which past race week will 2027 be most like?</h2>
        <p>
          {initial
            ? "The boxes start with the latest National Weather Service forecast for race week. Pick a scenario or change any value to see how the matches move."
            : "With no forecast yet, the closest matches are the race years with the strongest El Niño. Once the forecast reaches race week (from about December 31), these boxes fill in by themselves. Until then, pick a scenario or type your own guesses."}
        </p>
        <div className="inrow">
          {RACE_DAYS.map((d, i) => (
            <div key={d.day}>
              <label htmlFor={`lo${i}`}>
                {d.day}
                <br />
                {d.race} low
              </label>
              <input
                type="number"
                id={`lo${i}`}
                inputMode="numeric"
                min={20}
                max={80}
                placeholder="°F"
                value={fields[i].low}
                onChange={(e) => set(i, { low: e.target.value })}
              />
              <div className="lab2">
                <label htmlFor={`hi${i}`} style={{ display: "inline" }}>
                  high
                </label>
              </div>
              <input
                className="h"
                type="number"
                id={`hi${i}`}
                inputMode="numeric"
                min={35}
                max={95}
                placeholder="°F"
                value={fields[i].high}
                onChange={(e) => set(i, { high: e.target.value })}
              />
              <label className="wet">
                <input type="checkbox" checked={fields[i].wet} onChange={(e) => set(i, { wet: e.target.checked })} />
                Rain
              </label>
            </div>
          ))}
        </div>
        <div className="btns presets">
          {PRESETS.map((p) => (
            <button
              key={p.scenario.key}
              className="btn preset"
              type="button"
              aria-pressed={p === picked}
              style={{ "--c": p.scenario.color } as React.CSSProperties}
              onClick={() => setFields(p.fields)}
            >
              {p.scenario.name}
            </button>
          ))}
        </div>
        <div className="btns" style={{ marginTop: 12, justifyContent: "center" }}>
          {initial && (
            <button className="btn" type="button" onClick={() => setFields(toFields(initial))}>
              Back to forecast
            </button>
          )}
          <button className="btn" type="button" onClick={() => setFields(EMPTY)}>
            Clear
          </button>
        </div>
        <p className="cap" style={{ marginTop: 14 }}>
          Closest match first. Each box is that day&apos;s low/high. <RainDrop /> marks a rainy day.
        </p>
        <p className="cap">
          Scenario buttons fill in the typical temperatures from the cards above, with rain on days when at least half of
          those years were wet. For each year day by day and hour by hour, see{" "}
          <Link href="/history" style={{ color: "inherit", fontWeight: 600 }}>Past Race Weekends</Link>.
        </p>
      </div>
      <div>
        <div className="mode">
          {picked
            ? `Matched on a typical "${picked.scenario.name}" weekend`
            : given
            ? `Matched on the ${given} day${given > 1 ? "s" : ""} entered`
            : `Matched on El Niño strength only (this winter's index is forecast to be near +${TARGET.expectedOni.toFixed(1)})`}
          , across {RACE_WEEKENDS.length} race weekends.
        </div>
        <ol className="rank" ref={listRef} style={{ position: "relative" }}>
          {matches.map(({ weekend: w, score }) => {
            const p = SCENARIO_BY_KEY[patternOf(w.d)];
            return (
              <li key={w.y} data-y={w.y}>
                <div className="y">{w.y}</div>
                <div className="lows">
                  {w.d.map((d, i) => (
                    <span key={i} className={isWet(d) ? "w" : ""}>
                      {d[0]}°<small style={{ color: "var(--mut)" }}>/{d[1] ?? "–"}</small>
                      {isWet(d) && <RainDrop />}
                    </span>
                  ))}
                </div>
                <span className="tag" style={{ background: p.color }}>
                  {p.short}
                </span>
                <div className="sub">
                  Race weekend, marathon {marathonDay(w)} · El Niño index {oniText(w.oni)}
                  {given ? ` · match score ${score.toFixed(1)} (lower is closer)` : ""}
                  {w.note ? ` · ${w.note}` : ""}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
