"use client";

import { useState } from "react";
import { RACE_DAYS, RACE_WEEKENDS, SCENARIOS, TARGET } from "@/lib/data";
import { hourLabel } from "@/lib/format";
import { MULTI_RACE_GEAR, RACE_GEAR, SCENARIO_GEAR, type GearShift } from "@/lib/gear";
import { hourlyFor, hourlyReadout, type LikelyScenario, SCENARIO_BY_KEY, summarizeScenarios } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";

const MARK: Record<GearShift["kind"], { sym: string; label: string }> = {
  add: { sym: "+", label: "Add" },
  swap: { sym: "⇄", label: "Swap" },
  skip: { sym: "–", label: "Skip" },
};

const summaries = summarizeScenarios(RACE_WEEKENDS);

function Shifts({ items }: { items: GearShift[] }) {
  return (
    <ul className="shifts">
      {items.map((s) => (
        <li key={s.text} className={s.kind}>
          <span className="mk" aria-label={MARK[s.kind].label} title={MARK[s.kind].label}>
            {MARK[s.kind].sym}
          </span>
          {s.text}
        </li>
      ))}
    </ul>
  );
}

export function GearGuide({ likely }: { likely: LikelyScenario }) {
  const [pick, setPick] = useState<ScenarioKey>(likely.key);
  const s = SCENARIO_BY_KEY[pick];
  const gear = SCENARIO_GEAR[pick];
  const sum = summaries.find((x) => x.key === pick)!;

  return (
    <div className="gear" style={{ "--c": s.color } as React.CSSProperties}>
      <div className="seg gseg" role="group" aria-label="Weather scenario">
        {SCENARIOS.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={pick === x.key}
            style={{ "--c": x.color } as React.CSSProperties}
            onClick={() => setPick(x.key)}
          >
            {x.short}
            {x.key === likely.key && <em>Most likely now</em>}
          </button>
        ))}
      </div>

      <div className="gbanner">
        <h3>If it&apos;s {s.name.toLowerCase()}</h3>
        <p>{gear.headline}</p>
        <p className="cap">
          {pick === likely.key ? (
            <>
              <b>Most likely right now.</b> {likely.reason}
            </>
          ) : (
            <>
              {sum.years.length} of {RACE_WEEKENDS.length} race weekends since 1994 looked like this.
            </>
          )}
        </p>
        <h4>Every race this weekend</h4>
        <Shifts items={gear.all} />
      </div>

      <div className="gcards">
        {RACE_GEAR.map((g, i) => {
          const day = RACE_DAYS[i];
          const r = hourlyReadout(hourlyFor(sum.years, i), i, true);
          return (
            <article key={g.race} className="gcard">
              <div className="ghd">
                <div>
                  <span className="d">
                    {day.day} Jan {Number(TARGET.dates[i].slice(8))}
                  </span>
                  <h3>{g.race === "Full" ? "Marathon" : g.race}</h3>
                </div>
                <span className="dist">{g.distance}</span>
              </div>
              {r.years > 0 && (
                <p className="gwx">
                  In this pattern it&apos;s typically <b>{r.startTemp}°F</b> at 4 AM and <b>{r.endTemp}°F</b> by{" "}
                  {hourLabel(r.endHour)}
                  {r.yearsWithRain > 0 && (
                    <>
                      , with rain during the race window in {r.yearsWithRain} of {r.years} years
                    </>
                  )}
                  .
                </p>
              )}
              <h4>Always pack</h4>
              <ul className="base">
                {g.base.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              {(() => {
                const extra = gear.byRace[g.race] ?? [];
                const adding = extra.filter((x) => x.kind !== "skip");
                const removing = extra.filter((x) => x.kind === "skip");
                return (
                  <>
                    {adding.length > 0 && (
                      <>
                        <h4>Consider adding</h4>
                        <Shifts items={adding} />
                      </>
                    )}
                    {removing.length > 0 && (
                      <>
                        <h4>Consider removing</h4>
                        <Shifts items={removing} />
                      </>
                    )}
                  </>
                );
              })()}
            </article>
          );
        })}
      </div>

      <div className="gmulti">
        <h3>Running Dopey, or more than one race</h3>
        <ul className="base">
          {MULTI_RACE_GEAR.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
