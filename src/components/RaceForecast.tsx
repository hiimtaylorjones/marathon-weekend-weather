import { RACE_DAYS, TARGET } from "@/lib/data";
import { SCENARIO_BY_KEY, patternOf } from "@/lib/scenarios";
import type { DailyObs, Forecast } from "@/lib/types";
import ui from "./SidePanel.module.css";
import s from "./OddsTracker.module.css";

const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const deg = (t: number | null | undefined) => (t == null ? "–" : `${t}°`);
const raceDays = (forecast: Forecast) =>
  RACE_DAYS.map((rd, i) => ({ ...rd, forecast: forecast.days.find((x) => x.date === TARGET.dates[i]) }));

/** The forecast at a glance, for the tracker's trigger card. Spans only, since it sits inside a button. */
export function RaceForecastGlance({ forecast }: { forecast: Forecast }) {
  if (forecast.status !== "ok") {
    return (
      <span>
        {forecast.status === "out-of-range"
          ? "The daily race-week forecast isn't out yet. It starts to appear here around December 31."
          : "The daily race-week forecast couldn't be loaded just now."}
      </span>
    );
  }
  return (
    <span className={s.glance}>
      {raceDays(forecast).map(({ day, race, forecast: d }) => (
        <span key={day} className={s.glanceDay}>
          <span>
            {day} · {race}
          </span>{" "}
          {d ? (
            <>
              <strong>
                {deg(d.low)} / {deg(d.high)}
              </strong>{" "}
              {d.pop != null && <span className={s.rain}>{d.pop}% rain</span>}
            </>
          ) : (
            <span>Not out yet</span>
          )}
        </span>
      ))}
    </span>
  );
}

/** The National Weather Service forecast for each race day, as a section of the tracker panel. */
export function RaceForecast({ forecast }: { forecast: Forecast }) {
  const updated = `Checked ${TIME.format(new Date(forecast.fetchedAt))} ET.`;
  const full = forecast.days.length === 4 && forecast.days.every((d) => d.low != null);
  const leaning = full
    ? SCENARIO_BY_KEY[
        patternOf(forecast.days.map((d): DailyObs => [d.low!, d.high, (d.pop ?? 0) >= 50 ? 0.1 : 0]))
      ]
    : null;
  return (
    <section className={ui.sec}>
      <h3>Race-week forecast</h3>
      {forecast.status === "ok" ? (
        <>
          <p>
            {leaning ? (
              <>
                Right now the forecast looks most like <b>{leaning.name.toLowerCase()}</b>.
              </>
            ) : (
              `The forecast covers ${forecast.days.length} of the 4 race days so far. Once it covers all four, the odds switch to it.`
            )}
          </p>
          <ul className={s.days}>
            {raceDays(forecast).map(({ day, race, forecast: d }) => (
              <li key={day}>
                <span className={s.day}>
                  {day} · {race}
                </span>
                {d ? (
                  <>
                    <span className={s.num}>{deg(d.low)}</span>
                    <span className={s.delta}>high {deg(d.high)}</span>
                    {d.pop != null && <span className={s.rain}>{d.pop}% rain</span>}
                    <span className={s.sky}>{d.summary}</span>
                  </>
                ) : (
                  <span className={s.delta}>Not out yet</span>
                )}
              </li>
            ))}
          </ul>
          <p className={ui.fine}>
            Morning low, afternoon high and chance of rain from the National Weather Service for EPCOT. {updated}
          </p>
        </>
      ) : (
        <>
          <p>
            {forecast.status === "out-of-range"
              ? `${forecast.message} Once it covers all four race days, the odds switch to it.`
              : "The National Weather Service forecast couldn't be loaded just now. The site tries again shortly."}
          </p>
          <p className={ui.fine}>{updated}</p>
        </>
      )}
    </section>
  );
}
