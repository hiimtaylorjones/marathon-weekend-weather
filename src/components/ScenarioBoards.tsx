"use client";

import { useState } from "react";
import { RACE_DAYS, RACE_WEEKENDS, SCENARIOS } from "@/lib/data";
import { hourlyFor, isStrong, pct, raceWindow, summarizeScenarios } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";
import { HourlyPanel } from "./HourlyPanel";

interface Props {
  /** Today's odds for each scenario (see currentOdds), shown as the big numbers. */
  odds: Record<ScenarioKey, number>;
  /** Share of strong El Niño Januaries since 1950 with each pattern. */
  climateShare: Record<ScenarioKey, number>;
  /** Live forecast temperatures by race day (4 AM to 2 PM), when available. */
  forecastHourly?: ((number | null)[] | null)[];
}

export function ScenarioBoards({ odds, climateShare, forecastHourly }: Props) {
  const [open, setOpen] = useState<Partial<Record<ScenarioKey, number>>>({});
  const total = RACE_WEEKENDS.length;
  const strongTotal = RACE_WEEKENDS.filter((w) => isStrong(w.oni)).length;
  const summaries = summarizeScenarios(RACE_WEEKENDS);

  return (
    <div className="boards">
      {summaries.map((sum) => {
        const s = SCENARIOS.find((x) => x.key === sum.key)!;
        const dayOpen = open[s.key];
        const series = dayOpen != null ? hourlyFor(sum.years, dayOpen) : [];
        return (
          <article key={s.key} className="board" style={{ "--c": s.color } as React.CSSProperties}>
            <div className="hd">
              <div>
                <h3>{s.name}</h3>
                <div className="cap">
                  {sum.years.length} of {total} race weekends ({pct(sum.share)})
                </div>
              </div>
              <div className="odds">
                <div className="num">{pct(odds[s.key])}</div>
                <small>
                  {sum.strongYears.length
                    ? `Strong El Niño race years: ${sum.strongYears.length} of ${strongTotal}`
                    : 'No historical "Strong" El Niño precedent'}
                  <br />
                  all Strong El Niño Januaries: {pct(climateShare[s.key])}
                </small>
              </div>
            </div>
            <div className="week">
              {RACE_DAYS.map((d, i) => {
                const t = sum.typical[i];
                return (
                  <button
                    key={d.day}
                    type="button"
                    className="bib"
                    aria-pressed={dayOpen === i}
                    onClick={() => setOpen((o) => ({ ...o, [s.key]: o[s.key] === i ? undefined : i }))}
                  >
                    <div className="d">
                      {d.day} · {d.race}
                    </div>
                    <div className="num" style={{ color: s.color }}>
                      {Number.isFinite(t.low) ? t.low : "–"}°
                    </div>
                    <div className="hi">high {Number.isFinite(t.high) ? t.high : "–"}°</div>
                    <div className="r">{t.wetShare >= 0.25 ? `${pct(t.wetShare)} wet` : ""}</div>
                  </button>
                );
              })}
            </div>
            <div className="tapnote">Tap a day to see it hour by hour, 4 AM to 3 PM.</div>
            {dayOpen != null && (
              <HourlyPanel
                series={series}
                dayIndex={dayOpen}
                color={s.color}
                forecast={forecastHourly?.[dayOpen] ?? null}
                upcoming
                title={`${RACE_DAYS[dayOpen].day} · ${RACE_DAYS[dayOpen].race}, hour by hour`}
                caption={`${series.length} race weekends with this pattern: ${series.map((x) => x.y).join(", ")}. Thin lines are single years; the bold line is the typical year. ${raceWindow(dayOpen, true).windowNote}.`}
              />
            )}
            <p style={{ margin: 0 }}>{s.blurb}</p>
            <div className="like">
              <b>Similar to:</b>{" "}
              {[...sum.years].reverse().map((w) => (
                <span key={w.y} className={`yr${isStrong(w.oni) ? " s" : ""}`}>
                  {w.y}
                </span>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
