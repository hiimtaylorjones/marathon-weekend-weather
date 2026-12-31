"use client";

import { useState } from "react";
import { RACE_DAYS, RACE_WEEKENDS, SCENARIOS } from "@/lib/data";
import { clock } from "@/lib/format";
import { hourlyFor, isStrong, pct, raceWindow, summarizeScenarios, type HourlySeries } from "@/lib/scenarios";
import type { ForecastDay, ScenarioKey } from "@/lib/types";
import { HourlyPanel } from "./HourlyPanel";

interface Props {
  /** Today's odds for each scenario (see currentOdds), shown as the big numbers. */
  odds: Record<ScenarioKey, number>;
  /** How many strong El Niño Januaries since 1950 had each pattern, out of climateTotal. */
  climateCounts: Record<ScenarioKey, number>;
  climateTotal: number;
  /** Live forecast by race day, when available. */
  forecastDays?: (ForecastDay | null)[];
}

/** What the lines are, and how much the starts really varied behind the typical one. */
function typicalCaption(series: HourlySeries[], dayIndex: number): string {
  const starts = series.map((x) => x.t[0]).filter((t): t is number => t != null);
  const [from, to] = raceWindow(dayIndex, true).window;
  const lo = Math.min(...starts);
  const hi = Math.max(...starts);
  const range = starts.length > 1 && lo !== hi ? ` Starts ranged from ${lo}° to ${hi}°.` : "";
  return `Race hours, ${clock(from)} to ${clock(to)}. Typical of ${series.length} past race weekend${series.length === 1 ? "" : "s"} like this.${range}`;
}

export function ScenarioBoards({ odds, climateCounts, climateTotal, forecastDays }: Props) {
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
        // How often this weather has happened before, as [label, count, out of].
        const past: [string, number, number][] = [
          ["All race weekends", sum.years.length, total],
          ["Strong El Niño race years", sum.strongYears.length, strongTotal],
          ["Strong El Niño Januaries", climateCounts[s.key], climateTotal],
        ];
        return (
          <article key={s.key} className="board" style={{ "--c": s.color } as React.CSSProperties}>
            <div className="hd">
              <h3>{s.name}</h3>
              <div className="odds">
                <div className="num">{pct(odds[s.key])}</div>
                <small>Today&apos;s chance</small>
              </div>
              <dl className="past">
                {past.map(([label, n, of]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <b>{pct(n / of)}</b> <span>{n} of {of}</span>
                    </dd>
                  </div>
                ))}
              </dl>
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
            <div className="tapnote">Tap a day to see race hours, hour by hour.</div>
            {dayOpen != null && (
              <HourlyPanel
                series={series}
                dayIndex={dayOpen}
                color={s.color}
                forecast={forecastDays?.[dayOpen] ?? null}
                upcoming
                title={`${RACE_DAYS[dayOpen].day} · ${RACE_DAYS[dayOpen].race}, hour by hour`}
                caption={typicalCaption(series, dayOpen)}
              />
            )}
            <p style={{ margin: 0 }}>{s.blurb}</p>
            <div className="like">
              <b>Similar to:</b>
              <div>
                {[...sum.years].reverse().map((w) => (
                  <span key={w.y} className={`yr${isStrong(w.oni) ? " s" : ""}`}>
                    {w.y}
                  </span>
                ))}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
