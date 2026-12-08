import { RACE_DAYS, TARGET } from "@/lib/data";
import { SCENARIO_BY_KEY, patternOf } from "@/lib/scenarios";
import type { DailyObs, Forecast } from "@/lib/types";

const TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function ForecastPanel({ forecast }: { forecast: Forecast }) {
  const updated = `Checked ${TIME.format(new Date(forecast.fetchedAt))} ET`;
  if (forecast.status !== "ok") {
    return (
      <section className="fc" aria-labelledby="fc-title">
        <h2 id="fc-title">Live forecast</h2>
        <p style={{ margin: 0 }}>
          <span className="pill">{forecast.status === "out-of-range" ? "Not in range yet" : "Unavailable"}</span>
          {forecast.status === "out-of-range"
            ? forecast.message
            : "The National Weather Service forecast couldn't be loaded just now. The page tries again every few hours."}
        </p>
        <div className="cap" style={{ marginTop: 6 }}>
          {updated}
        </div>
      </section>
    );
  }
  const full = forecast.days.length === 4 && forecast.days.every((d) => d.low != null);
  const leaning = full
    ? SCENARIO_BY_KEY[
        patternOf(forecast.days.map((d): DailyObs => [d.low!, d.high, (d.pop ?? 0) >= 50 ? 0.1 : 0]))
      ]
    : null;
  return (
    <section className="fc" aria-labelledby="fc-title">
      <h2 id="fc-title">Live forecast for race week</h2>
      <p style={{ margin: 0 }}>
        {leaning ? (
          <>
            Right now the forecast looks most like <b style={{ color: leaning.color }}>{leaning.name.toLowerCase()}</b>.
          </>
        ) : (
          `The forecast covers ${forecast.days.length} of the 4 race days so far.`
        )}{" "}
        From the National Weather Service for EPCOT. {updated}.
      </p>
      <div className="row">
        {RACE_DAYS.map((rd, i) => {
          const d = forecast.days.find((x) => x.date === TARGET.dates[i]);
          return (
            <div key={rd.day} className="dd">
              <div className="d">
                {rd.day} · {rd.race}
              </div>
              <div className="num">{d?.low ?? "–"}°</div>
              <div className="hi">high {d?.high ?? "–"}°</div>
              <div className="r">{d?.pop ? `${d.pop}% rain` : ""}</div>
              {d && <div className="s">{d.summary}</div>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
