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
const RAIN_H = 110;

/** One hour in words. */
function describe(h: RaceHour, forecast?: number | null): string {
  const parts = [
    h.temp != null ? `${h.temp}°` : "no temperature reading",
    h.dewPoint != null ? `dew point ${h.dewPoint}°` : null,
    h.years > 1 ? `rain in ${h.rainYears} of ${h.years} years` : h.rainYears ? "rain" : "no rain",
    forecast != null ? `2027 forecast ${forecast}°` : null,
  ];
  return `${hourLabel(h.hour)}: ${parts.filter(Boolean).join(", ")}`;
}

/**
 * Two graphs on one set of hours: temperature and dew point on top, rain chance below. Pointing at, tapping or
 * arrowing to an hour marks it in both and spells it out underneath.
 */
export function HourlyChart({ hours, color, forecast, label }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Room on the left for the rain scale; every hour gets an equal column.
  const left = 34;
  const col = (W - left) / hours.length;
  const x = (k: number) => left + (k + 0.5) * col;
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
  const rainTitle = PLOT_TOP + PLOT_H + 46;
  const shares = hours.map((h) => (h.years ? h.rainYears / h.years : 0));
  // A half-height scale unless some hour goes past 50%, so ordinary chances are easy to compare.
  const top = Math.max(...shares) > 0.5 ? 1 : 0.5;
  const plotTop = rainTitle + 24;
  const base = anyRain ? plotTop + (single ? 22 : RAIN_H) : rainTitle;
  const H = base + 26;
  const last = hours.length - 1;
  // On phones a long race has no room for AM and PM on every hour.
  const tight = col < 46;

  return (
    <div
      className="hfig"
      ref={box}
      style={{ minHeight: H }}
      tabIndex={0}
      role="group"
      aria-label="Race hours. Use the left and right arrow keys to pick an hour."
      onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const step = e.key === "ArrowRight" ? 1 : -1;
        setPicked((p) => (p == null ? (step > 0 ? 0 : last) : Math.min(last, Math.max(0, p + step))));
      }}
    >
      {W > 0 && (
        <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} height={H}>
          {picked != null && (
            <rect x={x(picked) - col / 2} y={0} width={col} height={H} rx={4} fill="var(--panel)" />
          )}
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
          {anyRain && !single &&
            [0.5, 1].map((f) => (
              <g key={f}>
                <line x1={left} x2={W} y1={base - f * RAIN_H} y2={base - f * RAIN_H} stroke="var(--dim)" strokeDasharray="2 4" />
                <text x={left - 6} y={base - f * RAIN_H + 4} textAnchor="end">
                  {Math.round(f * top * 100)}%
                </text>
              </g>
            ))}
          {anyRain &&
            hours.map((h, k) => {
              if (single)
                return h.rainYears ? (
                  <path key={h.hour} d={DROP_PATH} transform={`translate(${x(k) - 7} ${base - 23}) scale(1.4)`} fill="var(--rain)" />
                ) : null;
              const bh = (shares[k] / top) * RAIN_H;
              const bw = Math.min(56, col * 0.66);
              return (
                <g key={h.hour} opacity={picked == null || picked === k ? 1 : 0.55}>
                  {bh > 0 && <rect x={x(k) - bw / 2} y={base - bh} width={bw} height={bh} rx={3} fill="var(--rain)" />}
                  <text x={x(k)} y={base - bh - 6} textAnchor="middle" style={bh ? { fill: "var(--ink)", fontWeight: 600 } : undefined}>
                    {Math.round(shares[k] * 100)}%
                  </text>
                </g>
              );
            })}
          {anyRain && <line x1={left} x2={W} y1={base} y2={base} stroke="var(--mut)" />}
          {hours.map((h, k) => (
            <text key={h.hour} x={x(k)} y={H - 6} textAnchor="middle">
              {tight && k !== 0 && k !== last && h.hour !== 12 ? h.hour % 12 : hourLabel(h.hour).replace(" ", "")}
            </text>
          ))}
          {hours.map((h, k) => (
            <rect
              key={h.hour}
              x={x(k) - col / 2}
              y={0}
              width={col}
              height={H}
              fill="transparent"
              onPointerEnter={() => setPicked(k)}
              onPointerDown={() => setPicked(k)}
            />
          ))}
        </svg>
      )}
      <p className="hpick" aria-live="polite">
        {picked != null && hours[picked] ? describe(hours[picked], forecast?.[picked]) : "Pick an hour to compare."}
      </p>
    </div>
  );
}
