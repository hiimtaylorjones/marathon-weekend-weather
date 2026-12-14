"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { CLIMATE, RACE_DAYS, RACE_WEEKENDS, TARGET } from "@/lib/data";
import { isWet, marathonDay, patternOf, rankLookalikes, SCENARIO_BY_KEY, type ForecastInput } from "@/lib/scenarios";
import type { RaceWeekend } from "@/lib/types";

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

const fromArrays = (lows: number[], wets: number[], highs: number[]): Field[] =>
  RACE_DAYS.map((_, i) => ({ low: String(lows[i]), high: String(highs[i]), wet: !!wets[i] }));

/** Pre-race Januaries, shaped like race weekends so one matcher handles both. */
const PRE_RACE: RaceWeekend[] = CLIMATE.filter((c) => c.y < 1994).map((c) => ({
  y: c.y,
  oni: c.oni,
  dates: [`${c.y}-01-07`, `${c.y}-01-08`, `${c.y}-01-09`, `${c.y}-01-10`],
  d: c.d,
  note: "",
}));

export function LookalikeFinder({ initial }: Props) {
  const [fields, setFields] = useState<Field[]>(() => toFields(initial));
  const [preRace, setPreRace] = useState(false);

  const input: ForecastInput[] = fields.map((f) => ({
    low: f.low === "" ? null : Number(f.low),
    high: f.high === "" ? null : Number(f.high),
    wet: f.wet,
  }));
  const pool = preRace ? [...RACE_WEEKENDS, ...PRE_RACE] : RACE_WEEKENDS;
  const matches = rankLookalikes(pool, input, TARGET.expectedOni);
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
        <span className="era race">Race weekends first</span>
        <h2>Which past race week will 2027 be most like?</h2>
        <p>
          {initial
            ? "The boxes start with the latest National Weather Service forecast for race week. Change any value to see how the matches move."
            : "With no forecast yet, the closest matches are the race years with the strongest El Niño. Once the forecast reaches race week (from about December 31), these boxes fill in by themselves. You can also type your own guesses."}
        </p>
        <div className="inrow">
          {RACE_DAYS.map((d, i) => (
            <div key={d.day}>
              <label htmlFor={`lo${i}`}>
                {d.day} {d.race} low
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
        <div className="btns">
          <button className="btn" type="button" onClick={() => setFields(fromArrays([58, 60, 61, 52], [0, 0, 1, 0], [76, 78, 72, 68]))}>
            Try: mild with rain Saturday
          </button>
          <button className="btn" type="button" onClick={() => setFields(fromArrays([52, 44, 33, 31], [1, 0, 0, 0], [70, 58, 52, 55]))}>
            Try: freezing weekend
          </button>
          {initial && (
            <button className="btn" type="button" onClick={() => setFields(toFields(initial))}>
              Back to forecast
            </button>
          )}
          <button className="btn" type="button" onClick={() => setFields(EMPTY)}>
            Clear
          </button>
        </div>
        <label className="chk">
          <input type="checkbox" checked={preRace} onChange={(e) => setPreRace(e.target.checked)} />
          Also search 1950 to 1993 (before the race, Jan 7 to 10)
        </label>
        <p className="cap">
          Matching compares lows day by day, and highs at half weight; a rain mismatch counts like a 6°F miss. A forecast day
          counts as rainy when the chance of rain is 50% or more. Rows show low/high.
        </p>
      </div>
      <div>
        <div className="mode">
          {given
            ? `Matched on the ${given} day${given > 1 ? "s" : ""} entered`
            : `Matched on El Niño strength only (this winter forecast near ${TARGET.expectedOni.toFixed(1)})`}
          , across {pool.length} {preRace ? "race weekends and pre-race Januaries" : "race weekends"}.
        </div>
        <ol className="rank" ref={listRef} style={{ position: "relative" }}>
          {matches.map(({ weekend: w, score }) => {
            const p = SCENARIO_BY_KEY[patternOf(w.d)];
            const race = w.y >= 1994;
            return (
              <li key={w.y} data-y={w.y}>
                <div className="y">{w.y}</div>
                <div className="lows">
                  {w.d.map((d, i) => (
                    <span key={i} className={isWet(d) ? "w" : ""}>
                      {d[0]}°<small style={{ color: "var(--mut)" }}>/{d[1] ?? "–"}</small>
                    </span>
                  ))}
                </div>
                <span className="tag" style={{ background: p.color }}>
                  {p.short}
                </span>
                <div className="sub">
                  {race ? `Race weekend, marathon ${marathonDay(w)}` : "Before the race · Jan 7 to 10"} · ONI {w.oni.toFixed(2)}
                  {given ? ` · off by about ${score.toFixed(1)}°F a day` : ""}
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
