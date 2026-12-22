"use client";

import { useState } from "react";
import { HOURLY, NO_RACE, RACE_DAYS, RACE_WEEKENDS, SCENARIOS, THRESHOLDS } from "@/lib/data";
import { dayOfMonth, oniText } from "@/lib/format";
import { heatFlags, isStrong, isWet, marathonDay, patternOf, rainInches, SCENARIO_BY_KEY } from "@/lib/scenarios";
import type { RaceWeekend } from "@/lib/types";
import { HourlyPanel } from "./HourlyPanel";
import { DROP_PATH, RainDrop } from "./RainDrop";

const T0 = 25;
const T1 = 90;

function MiniBars({ w, color }: { w: RaceWeekend; color: string }) {
  const W = 100;
  const H = 76;
  // Room under the bars for a raindrop on wet days.
  const DROPS = 15;
  const y = (v: number) => H - 2 - ((v - T0) / (T1 - T0)) * (H - 4);
  const bw = 16;
  const gap = (W - 4 * bw) / 5;
  return (
    <svg viewBox={`0 0 ${W} ${H + DROPS}`} preserveAspectRatio="none" aria-hidden="true">
      <line x1={0} x2={W} y1={y(THRESHOLDS.coldLowF)} y2={y(THRESHOLDS.coldLowF)} stroke="var(--cold)" strokeDasharray="3 3" strokeWidth={1} />
      {w.d.map((d, i) => {
        const y1 = y(d[1] ?? d[0]);
        const y0 = y(d[0]);
        const x = gap + i * (bw + gap);
        return (
          <g key={i}>
            <rect x={x} y={y1} width={bw} height={Math.max(2, y0 - y1)} rx={3} fill={color} opacity={0.85} />
            {isWet(d) && <path d={DROP_PATH} transform={`translate(${x + bw / 2 - 5} ${H + 1})`} fill="var(--rain)" />}
          </g>
        );
      })}
    </svg>
  );
}

function YearDetail({ w }: { w: RaceWeekend }) {
  const [day, setDay] = useState<number | null>(null);
  const p = SCENARIO_BY_KEY[patternOf(w.d)];
  const hourly = day != null ? HOURLY[w.dates[day]] : undefined;
  return (
    <div className="tld" style={{ "--c": p.color } as React.CSSProperties}>
      <h3>
        {w.y} · <span style={{ color: p.color }}>{p.name}</span>
      </h3>
      <div className="cap">
        Marathon {marathonDay(w)} · El Niño index {oniText(w.oni)}
        {isStrong(w.oni) ? " · strong El Niño" : ""}
      </div>
      {w.note && (
        <p style={{ margin: "6px 0 0" }}>
          <b>{w.note}.</b>
        </p>
      )}
      <div className="row">
        {w.d.map((d, i) => (
          <button key={i} type="button" className="dd" aria-pressed={day === i} onClick={() => setDay(day === i ? null : i)}>
            <div className="d">
              {RACE_DAYS[i].day} {dayOfMonth(w.dates[i])}
            </div>
            <div className="num" style={{ color: d[0] <= THRESHOLDS.coldLowF ? "var(--cold)" : "var(--ink)" }}>
              {d[0]}°
            </div>
            <div className="hi">high {d[1] ?? "–"}°</div>
            <div className="r">{isWet(d) ? `${rainInches(d[2]).toFixed(2)}" rain` : ""}</div>
          </button>
        ))}
      </div>
      <div className="tapnote" style={{ marginTop: 6 }}>
        Tap a day for its hour-by-hour readings.
      </div>
      {day != null && hourly && <HourlyPanel series={[{ y: w.y, ...hourly }]} dayIndex={day} color={p.color} />}
      {day != null && !hourly && <p className="cap">No hourly readings for this day.</p>}
      <div>
        {heatFlags(w).map((f) => (
          <span key={f} className="flag">
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Timeline() {
  const newest = RACE_WEEKENDS.reduce((a, b) => (b.y > a.y ? b : a)).y;
  const [selected, setSelected] = useState(2024);
  const years: number[] = [];
  for (let y = newest; y >= 1994; y--) years.push(y);
  const sel = RACE_WEEKENDS.find((w) => w.y === selected);

  return (
    <>
      <div className="key">
        {SCENARIOS.map((s) => (
          <span key={s.key}>
            <i style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
      <div className="key">
        <span>
          <RainDrop /> A day with {THRESHOLDS.wetInches.toFixed(2)}&quot; or more rain
        </span>
        <span>
          <span className="kdash" />
          {THRESHOLDS.coldLowF}°F
        </span>
        <span>
          <span className="kstrong" />
          Strong El Niño winter
        </span>
        <span>
          <span className="kstar">★</span>
          Something happened at the race
        </span>
      </div>
      {sel && <YearDetail key={sel.y} w={sel} />}
      <div className="tl">
        {years.map((y) => {
          const w = RACE_WEEKENDS.find((x) => x.y === y);
          if (!w)
            return (
              <div key={y} className="tile none">
                <div className="ty">{y}</div>
                <div className="tn">{NO_RACE[y] ?? "No data"}</div>
              </div>
            );
          const p = SCENARIO_BY_KEY[patternOf(w.d)];
          const lows = w.d.map((d) => d[0]);
          const highs = w.d.map((d) => d[1]).filter((v): v is number => v != null);
          return (
            <button
              key={y}
              type="button"
              className={`tile${isStrong(w.oni) ? " s" : ""}`}
              aria-pressed={y === selected}
              aria-label={`${y}, ${p.name}`}
              style={{ "--c": p.color } as React.CSSProperties}
              onClick={() => setSelected(y)}
            >
              <div className="ty">
                {y}
                {w.note ? <sup>★</sup> : null}
              </div>
              <MiniBars w={w} color={p.color} />
              <div className="tn">
                {Math.min(...lows)}° to {Math.max(...highs)}°
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
}
