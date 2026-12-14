"use client";

import { RACE_DAYS } from "@/lib/data";
import { clockLabel, hourLabel } from "@/lib/format";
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
        {day.typicalFinish != null && (
          <span>
            <i style={{ borderTop: "2px dashed var(--ink)", height: 0 }} />
            Typical runner finishes
          </span>
        )}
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
          <b>{r.startTemp ?? "–"}°</b>around the first start (about 5 AM)
        </div>
        {day.typicalFinish != null && (
          <div>
            <b>{r.typicalFinishTemp ?? "–"}°</b>when a typical runner finishes, about {clockLabel(day.typicalFinish)}
          </div>
        )}
        <div>
          <b>{r.endTemp ?? "–"}°</b>around {hourLabel(r.endHour)}, as the last runners finish
        </div>
        <div>
          <b>
            {r.yearsWithRain} of {r.years}
          </b>
          {r.years > 1 ? "years " : ""}with rain during race hours
          {r.yearsWithThunder ? `, ${r.yearsWithThunder} with thunder` : ""}
        </div>
        <div>
          <b>{r.startDewPoint ?? "–"}°</b>dew point at the start{dewNote(r.startDewPoint)}
        </div>
      </div>
    </div>
  );
}
