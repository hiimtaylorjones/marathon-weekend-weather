"use client";

import { useEffect, useRef, useState } from "react";
import { hourLabel } from "@/lib/format";
import type { RaceHour } from "@/lib/scenarios";
import { DROP_PATH } from "./RainDrop";

type Values = (number | null)[];

interface Props {
  hours: RaceHour[];
  color: string;
  /** Live forecast temperatures for the same hours, drawn on top. */
  forecast?: Values | null;
  label: string;
}

const PLOT_TOP = 24;
const PLOT_H = 130;
const RAIN_H = 30;

/** Temperature and dew point over the race hours, with the rain chance for each hour underneath. */
export function HourlyChart({ hours, color, forecast, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setWidth] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pad = 24;
  const x = (k: number) => (hours.length > 1 ? pad + (k / (hours.length - 1)) * (W - 2 * pad) : W / 2);
  const temps = hours.map((h) => h.temp);
  const dews = hours.map((h) => h.dewPoint);
  const all = [...temps, ...dews, ...(forecast ?? [])].filter((v): v is number => v != null);
  // At least 20 degrees tall, so a steady morning looks steady.
  const mid = all.length ? (Math.min(...all) + Math.max(...all)) / 2 : 60;
  const half = Math.max(10, all.length ? (Math.max(...all) - Math.min(...all)) / 2 : 10);
  const y = (v: number) => PLOT_TOP + ((mid + half - v) / (2 * half)) * PLOT_H;
  const line = (values: Values) => {
    let d = "";
    let on = false;
    values.forEach((v, k) => {
      if (v != null) d += `${on ? "L" : "M"}${x(k).toFixed(1)},${y(v).toFixed(1)}`;
      on = v != null;
    });
    return d;
  };

  const single = hours[0]?.years === 1;
  const anyRain = hours.some((h) => h.rainYears > 0);
  const rainTitle = PLOT_TOP + PLOT_H + 48;
  const tallest = Math.max(0, ...hours.map((h) => h.rainYears / h.years)) * RAIN_H;
  const base = rainTitle + (single ? 28 : 26 + tallest);
  const H = (anyRain ? base : rainTitle) + 26;
  const last = hours.length - 1;
  // On phones a long race has no room for AM and PM on every hour.
  const tight = W / hours.length < 46;

  return (
    <div className="hfig" ref={box} style={{ minHeight: H }}>
      {W > 0 && (
        <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} height={H}>
          <path d={line(dews)} fill="none" stroke="var(--mut)" strokeWidth={2} strokeDasharray="4 4" />
          <path d={line(temps)} fill="none" stroke={color} strokeWidth={3.5} strokeLinejoin="round" />
          {forecast && <path d={line(forecast)} fill="none" stroke="var(--ink)" strokeWidth={2.5} strokeDasharray="9 5" />}
          {temps.map((v, k) =>
            v != null ? (
              <text key={k} x={x(k)} y={y(v) - 10} textAnchor="middle" style={{ fill: "var(--ink)", fontWeight: 600 }}>
                {v}°
              </text>
            ) : null,
          )}
          {[0, last].map((k) =>
            dews[k] != null ? (
              <text key={k} x={x(k)} y={y(dews[k]!) + 19} textAnchor="middle">
                {dews[k]}°
              </text>
            ) : null,
          )}
          <text x={0} y={rainTitle} style={{ fill: "var(--ink)", fontWeight: 600 }}>
            {single ? (anyRain ? "Rain" : "No rain during race hours") : anyRain ? "Rain chance" : "Rain chance: none of these years had rain in race hours"}
          </text>
          {anyRain &&
            hours.map((h, k) => {
              if (single)
                return h.rainYears ? (
                  <path key={h.hour} d={DROP_PATH} transform={`translate(${x(k) - 6} ${base - 16}) scale(1.2)`} fill="var(--rain)" />
                ) : null;
              const share = h.rainYears / h.years;
              const bh = share * RAIN_H;
              return (
                <g key={h.hour}>
                  {bh > 0 && <rect x={x(k) - 9} y={base - bh} width={18} height={bh} rx={2} fill="var(--rain)" />}
                  <text x={x(k)} y={base - bh - 5} textAnchor="middle" style={share ? { fill: "var(--ink)" } : undefined}>
                    {Math.round(share * 100)}%
                  </text>
                </g>
              );
            })}
          {anyRain && <line x1={0} x2={W} y1={base} y2={base} stroke="var(--dim)" />}
          {hours.map((h, k) => (
            <text key={h.hour} x={x(k)} y={H - 6} textAnchor="middle">
              {tight && k !== 0 && k !== last && h.hour !== 12 ? h.hour % 12 : hourLabel(h.hour).replace(" ", "")}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}
