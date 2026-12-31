"use client";

import { RACE_DAYS } from "@/lib/data";
import { hourLabel } from "@/lib/format";
import { raceHours, type HourlySeries } from "@/lib/scenarios";
import { pastThunder, STORM_CHANGES, stormOutlook, type StormOutlook } from "@/lib/storms";
import type { ForecastDay } from "@/lib/types";
import { HourlyChart } from "./HourlyChart";

interface Props {
  series: HourlySeries[];
  dayIndex: number;
  color: string;
  title?: string;
  caption?: string;
  forecast?: ForecastDay | null;
  /** Use the coming race's window (2027) instead of the past one. */
  upcoming?: boolean;
  /** The race date, when showing a single past year. */
  date?: string;
}

function forecastLine({ risk, chance }: StormOutlook): string {
  if (risk === "none") return "No thunder in the 2027 forecast during race hours.";
  const odds = chance != null ? ` (up to ${chance}% chance)` : "";
  return risk === "watch"
    ? `Slight chance of storms in the 2027 forecast${odds}. Worth watching.`
    : `Storms are in the 2027 forecast during race hours${odds}. The race could be changed.`;
}

/** Thunder in words, since what matters is whether it could change the race. */
function StormNote({ series, dayIndex, forecast, upcoming, date }: Omit<Props, "color" | "title" | "caption">) {
  const past = pastThunder(series, dayIndex, upcoming);
  if (past.of === 1 && !upcoming) {
    const change = date ? STORM_CHANGES[date] : undefined;
    if (!past.hours.length && !change) return null;
    return (
      <div className={`storm${change ? " possible" : ""}`}>
        <b>{past.hours.length ? `Thunder around ${past.hours.join(" and ")}` : "No thunder recorded at the airport"}</b>
        {change && <p>{change}</p>}
      </div>
    );
  }
  const outlook = stormOutlook(forecast, dayIndex);
  return (
    <div className={`storm ${outlook?.risk ?? ""}`}>
      <b>Could storms change the race?</b>
      {outlook && <p>{forecastLine(outlook)}</p>}
      <p>
        Thunder during race hours: {past.years} of {past.of} past years like this. runDisney has decided the day before, from the
        forecast: it cancelled the 2017 half and shortened the 2024 half.
      </p>
    </div>
  );
}

export function HourlyPanel({ series, dayIndex, color, title, caption, forecast, upcoming = false, date }: Props) {
  const hours = raceHours(series, dayIndex, upcoming);
  const race = RACE_DAYS[dayIndex].race;
  // Forecast values start at 4 AM; the chart's first hour is 5 AM.
  const temps = forecast?.hourly ? hours.map((h) => forecast.hourly![h.hour - 4] ?? null) : null;
  const drawn = temps?.some((t) => t != null) ? temps : null;
  const known = (drawn ?? []).filter((t): t is number => t != null);
  const coolest = Math.min(...known);
  const warmest = Math.max(...known);
  const spoken = hours
    .map(
      (h) =>
        `${hourLabel(h.hour)}: ${h.temp ?? "no"}° temperature, ${h.dewPoint ?? "no"}° dew point, rain in ${h.rainYears} of ${h.years} years`,
    )
    .join("; ");
  return (
    <div className="hp">
      {title && <h4>{title}</h4>}
      {caption && <div className="cap">{caption}</div>}
      <div className="hkey">
        <span>
          <i style={{ background: color }} />
          {drawn ? "Typical temperature" : "Temperature"}
        </span>
        <span>
          <i style={{ background: "repeating-linear-gradient(90deg,var(--mut) 0 4px,transparent 4px 7px)" }} />
          Dew point (60°+ feels muggy)
        </span>
        {drawn && (
          <span>
            <i style={{ width: 22, background: "repeating-linear-gradient(90deg,var(--ink) 0 9px,transparent 9px 13px)" }} />
            2027 forecast ({coolest === warmest ? `${coolest}°` : `${coolest}° to ${warmest}°`})
          </span>
        )}
      </div>
      <HourlyChart hours={hours} color={color} forecast={drawn} label={`${race} race hours. ${spoken}`} />
      <StormNote series={series} dayIndex={dayIndex} forecast={forecast} upcoming={upcoming} date={date} />
    </div>
  );
}
