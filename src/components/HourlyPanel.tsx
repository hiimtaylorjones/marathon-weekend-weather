"use client";

import { RACE_DAYS } from "@/lib/data";
import { hourLabel } from "@/lib/format";
import { hourlyReadout, type HourlySeries } from "@/lib/scenarios";
import { HourlyChart } from "./HourlyChart";

interface Props {
  series: HourlySeries[];
  dayIndex: number;
  color: string;
  title?: string;
  caption?: string;
  forecast?: (number | null)[] | null;
  /** Use the coming race's window (2027) instead of the past one. */
  upcoming?: boolean;
}

function dewNote(dp: number | null): string {
  if (dp == null) return "";
  if (dp >= 60) return " (muggy)";
  if (dp <= 40) return " (dry air)";
  return "";
}

export function HourlyPanel({ series, dayIndex, color, title, caption, forecast, upcoming = false }: Props) {
  const r = hourlyReadout(series, dayIndex, upcoming);
  const day = RACE_DAYS[dayIndex];
  return (
    <div className="hp">
      {title && <h4>{title}</h4>}
      {caption && <div className="cap">{caption}</div>}
      <HourlyChart
        series={series}
        dayIndex={dayIndex}
        color={color}
        forecast={forecast}
        upcoming={upcoming}
        label={`Hourly temperature, ${day.race} day`}
      />
      <div className="hkey">
        <span>
          <i style={{ background: color }} />
          Temperature
        </span>
        <span>
          <i style={{ background: "var(--mut)" }} />
          Dew point (60°+ feels muggy)
        </span>
        <span>
          <i style={{ background: color, opacity: 0.25, height: 10 }} />
          Race on course
        </span>
        <span>
          <i style={{ background: "var(--rain)", height: 10, width: 8 }} />
          Rain that hour{series.length > 1 ? " (taller = more years)" : ""}
        </span>
        <span>
          <i style={{ background: "var(--front)", height: 10, width: 8 }} />
          Thunder
        </span>
        {forecast && (
          <span>
            <i style={{ background: "var(--coral)" }} />
            2027 forecast
          </span>
        )}
      </div>
      <div className="hread">
        <div>
          <b>{r.startTemp ?? "–"}°</b>around 5 AM, near the start
        </div>
        <div>
          <b>{r.endTemp ?? "–"}°</b>around {hourLabel(r.endHour)}, near the end of the race window
        </div>
        <div>
          <b>{r.years > 1 ? `${r.yearsWithRain} of ${r.years}` : r.yearsWithRain ? "Rain" : "No rain"}</b>
          {r.years > 1 ? "years with rain during race hours" : "during race hours"}
          {r.yearsWithThunder ? (r.years > 1 ? `, ${r.yearsWithThunder} with thunder` : ", with thunder") : ""}
        </div>
        <div>
          <b>{r.startDewPoint ?? "–"}°</b>dew point at the start{dewNote(r.startDewPoint)}
        </div>
      </div>
    </div>
  );
}
