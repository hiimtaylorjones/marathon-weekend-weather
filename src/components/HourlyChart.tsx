"use client";

import { useEffect, useRef, useState } from "react";
import { clockLabel, hourLabel } from "@/lib/format";
import { RACE_DAYS } from "@/lib/data";
import { HOURS, median, OBS_OFFSET, raceWindow, type HourlySeries } from "@/lib/scenarios";

type Values = (number | null)[];

interface Props {
  series: HourlySeries[];
  dayIndex: number;
  color: string;
  /** Optional live forecast temperatures for the same hours, drawn on top. */
  forecast?: Values | null;
  label: string;
  /** Use the coming race's window (2027) instead of the past one. */
  upcoming?: boolean;
}

const HEIGHT = 250;

function path(values: Values, x: (h: number) => number, y: (v: number) => number, offset = OBS_OFFSET): string {
  let d = "";
  let on = false;
  values.forEach((v, k) => {
    if (v == null) {
      on = false;
      return;
    }
    d += `${on ? "L" : "M"}${x(HOURS[k] + offset).toFixed(1)},${y(v).toFixed(1)}`;
    on = true;
  });
  return d;
}

function typical(series: HourlySeries[], field: "t" | "d"): Values {
  return HOURS.map((_, k) => {
    const v = series.map((s) => s[field][k]).filter((x): x is number => x != null);
    return v.length ? median(v) : null;
  });
}

export function HourlyChart({ series, dayIndex, color, forecast, label, upcoming = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const W = width;
  const H = HEIGHT;
  const ml = 34;
  const mr = 24;
  const mt = 10;
  const mb = 44;
  const x = (h: number) => ml + ((h - 4.5) / 10.5) * (W - ml - mr);

  const all = series
    .flatMap((s) => [...s.t, ...s.d])
    .concat(forecast ?? [])
    .filter((v): v is number => v != null);
  const lo = all.length ? Math.floor((Math.min(...all) - 3) / 10) * 10 : 30;
  const hi = all.length ? Math.ceil((Math.max(...all) + 3) / 10) * 10 : 90;
  const y = (v: number) => mt + ((hi - v) / (hi - lo)) * (H - mt - mb);

  const [w0, w1] = raceWindow(dayIndex, upcoming).window;
  const tf = RACE_DAYS[dayIndex].typicalFinish;
  // Put the label left of the line when it sits in the right half, so it never runs off the chart.
  const flip = tf != null && x(tf) > W * 0.55;
  const halo = { fill: "var(--ink)", stroke: "var(--bg)", strokeWidth: 4, paintOrder: "stroke" } as const;
  const n = series.length;
  const step = W < 420 ? 2 : 1;
  const grid: number[] = [];
  for (let v = lo; v <= hi; v += 10) grid.push(v);
  const base = H - mb + 20;

  return (
    <div className="hfig" ref={box}>
      {W > 0 && (
        <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`}>
          <rect x={x(w0)} y={mt} width={x(w1) - x(w0)} height={H - mt - mb} fill={color} opacity={0.08} />
          <text x={x(w0) + 4} y={mt + 12} style={{ fill: "var(--ink)" }}>
            Race on course
          </text>
          {tf != null && (
            <g>
              <line x1={x(tf)} x2={x(tf)} y1={mt} y2={H - mb} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="3 3" />
              <text x={x(tf) + (flip ? -5 : 5)} y={mt + 30} textAnchor={flip ? "end" : "start"} style={{ ...halo, fontWeight: 600 }}>
                Typical runner done
              </text>
              <text x={x(tf) + (flip ? -5 : 5)} y={mt + 45} textAnchor={flip ? "end" : "start"} style={halo}>
                about {clockLabel(tf)}
              </text>
            </g>
          )}
          {grid.map((v) => (
            <g key={v}>
              <line x1={ml} x2={W - mr} y1={y(v)} y2={y(v)} stroke="var(--line)" />
              <text x={ml - 6} y={y(v) + 4} textAnchor="end">
                {v}°
              </text>
            </g>
          ))}
          {HOURS.map((h, k) =>
            k % step === 0 ? (
              <text key={h} x={x(h + 1)} y={H - mb + 38} textAnchor="middle">
                {hourLabel(h + 1).replace(" ", "")}
              </text>
            ) : null,
          )}
          {HOURS.map((h, k) => {
            const rain = series.filter((s) => s.f[k] !== ".").length;
            const thunder = series.filter((s) => s.f[k] === "T").length;
            if (!rain) return null;
            const bh = Math.max(7, (rain / n) * 18);
            return (
              <rect
                key={h}
                x={x(h + OBS_OFFSET) - 7}
                y={base - bh}
                width={14}
                height={bh}
                rx={2}
                fill={thunder ? "var(--front)" : "var(--rain)"}
              />
            );
          })}
          <line x1={ml} x2={W - mr} y1={base} y2={base} stroke="var(--line)" />
          {n > 1 ? (
            <>
              {series.map((s) => (
                <path key={s.y} d={path(s.t, x, y)} fill="none" stroke={color} strokeWidth={1.2} opacity={0.28} />
              ))}
              <path d={path(typical(series, "d"), x, y)} fill="none" stroke="var(--mut)" strokeWidth={2} strokeDasharray="4 4" />
              <path d={path(typical(series, "t"), x, y)} fill="none" stroke={color} strokeWidth={3.5} />
            </>
          ) : n === 1 ? (
            <>
              <path d={path(series[0].d, x, y)} fill="none" stroke="var(--mut)" strokeWidth={2} strokeDasharray="4 4" />
              <path d={path(series[0].t, x, y)} fill="none" stroke={color} strokeWidth={3.5} />
              {series[0].t.map((v, k) =>
                v != null && k % 2 === 1 ? (
                  <text key={k} x={x(HOURS[k] + OBS_OFFSET)} y={y(v) - 9} textAnchor="middle" style={{ fill: "var(--ink)" }}>
                    {v}°
                  </text>
                ) : null,
              )}
            </>
          ) : null}
          {forecast && (
            <path d={path(forecast, x, y, 0)} fill="none" stroke="var(--coral)" strokeWidth={3} strokeDasharray="8 5" />
          )}
        </svg>
      )}
    </div>
  );
}
