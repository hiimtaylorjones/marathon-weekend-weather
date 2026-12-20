import { RACE_WEEKENDS, SCENARIOS, TARGET } from "@/lib/data";
import { historyWithToday, leaderOf, LOOKALIKE_COUNT, oddsChanges, type OddsSnapshot } from "@/lib/oddsHistory";
import { SidePanel } from "./SidePanel";
import ui from "./SidePanel.module.css";
import s from "./OddsTracker.module.css";

/** The National Weather Service 7-day forecast first reaches Thursday's 5K around this date. */
const FORECAST_REACH = "2026-12-31";
const RACE_START = TARGET.dates[0];
const RACE_END = TARGET.dates[3];

const DAY_MS = 86_400_000;
const toDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const fromDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

function weekChange(now: number, before: number | undefined): string {
  if (before == null) return "new this week";
  const d = Math.round((now - before) * 100);
  if (d === 0) return "same as a week ago";
  return `${d > 0 ? "up" : "down"} ${Math.abs(d)} points from a week ago`;
}

/** A column chart of each day's odds, stacked to 100%, running on to the marathon so the days ahead show. */
function OddsChart({ history }: { history: OddsSnapshot[] }) {
  const first = toDay(history[0].date);
  const last = toDay(RACE_END);
  const n = last - first + 1;
  const W = 560;
  const H = 230;
  const left = 38;
  const right = 6;
  const top = 26;
  const bottom = 34;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const col = plotW / n;
  const barW = Math.max(3, col - 2);
  const x = (day: number) => left + (day - first) * col;
  const y = (share: number) => top + plotH * (1 - share);
  const byDay = new Map(history.map((h) => [toDay(h.date), h]));
  const reach = toDay(FORECAST_REACH);
  const raceStart = toDay(RACE_START);
  // A date label each week, and on the forecast and race-week markers.
  const ticks = Array.from({ length: n }, (_, i) => first + i).filter(
    (d) => (d - first) % 7 === 0 && Math.abs(d - reach) > 2 && Math.abs(d - raceStart) > 2,
  );

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={s.chart} role="img" aria-labelledby="odds-chart-desc">
      <desc id="odds-chart-desc">
        Each day&apos;s scenario odds from {label(history[0].date)} to today, stacked to 100%, with the days ahead to
        the marathon left empty. The table below lists the same numbers.
      </desc>
      {/* Forecast window and race week */}
      <rect x={x(reach)} y={top} width={x(last + 1) - x(reach)} height={plotH} className={s.zone} />
      <rect x={x(raceStart)} y={top} width={x(last + 1) - x(raceStart)} height={plotH} className={s.race} />
      <text x={x(reach) + 4} y={top - 8} className={s.zoneLabel}>
        Forecast reaches race week
      </text>
      {[0, 0.25, 0.5, 0.75, 1].map((g) => (
        <g key={g}>
          <line x1={left} x2={W - right} y1={y(g)} y2={y(g)} className={s.grid} />
          <text x={left - 6} y={y(g) + 4} className={s.axis} textAnchor="end">
            {pct(g)}
          </text>
        </g>
      ))}
      {Array.from({ length: n }, (_, i) => first + i).map((d) => {
        const h = byDay.get(d);
        if (!h) return null;
        let acc = 0;
        const parts = SCENARIOS.filter((sc) => h.odds[sc.key] > 0);
        return (
          <g key={d}>
            <title>
              {`${label(h.date)}: ${parts.map((sc) => `${sc.name} ${pct(h.odds[sc.key])}`).join(", ")}`}
            </title>
            {parts.map((sc, k) => {
              const share = h.odds[sc.key];
              const y0 = y(acc + share);
              const y1 = y(acc);
              acc += share;
              // A 2px surface gap between stacked segments.
              const gap = k < parts.length - 1 ? 1 : 0;
              return (
                <rect
                  key={sc.key}
                  x={x(d) + (col - barW) / 2}
                  y={y0 + gap}
                  width={barW}
                  height={Math.max(0, y1 - y0 - (k > 0 ? 1 : 0) - gap)}
                  rx={1.5}
                  fill={sc.color}
                />
              );
            })}
            {/* A wider invisible target so the tooltip is easy to hit */}
            <rect x={x(d)} y={top} width={col} height={plotH} fill="transparent" />
          </g>
        );
      })}
      {ticks.map((d) => (
        <text key={d} x={x(d) + col / 2} y={H - bottom + 16} className={s.axis} textAnchor="middle">
          {label(fromDay(d))}
        </text>
      ))}
      <text x={x(reach) + col / 2} y={H - bottom + 16} className={s.axis} textAnchor="middle">
        {label(FORECAST_REACH)}
      </text>
      <text x={x(raceStart) + (x(last + 1) - x(raceStart)) / 2} y={H - bottom + 16} className={s.axisBold} textAnchor="middle">
        Race week
      </text>
      <line x1={left} x2={W - right} y1={y(0)} y2={y(0)} className={s.base} />
    </svg>
  );
}

export function OddsTracker({ today }: { today: OddsSnapshot | null }) {
  const history = historyWithToday(today);
  if (!history.length) return null;
  const now = history.at(-1)!;
  const weekAgo = history.find((h) => h.date === fromDay(toDay(now.date) - 7));
  const lead = leaderOf(now);
  const leadName = SCENARIOS.find((x) => x.key === lead)!.name;
  const tied = SCENARIOS.filter((x) => now.odds[x.key] === now.odds[lead]);
  const lastOther = history.findLastIndex((h) => leaderOf(h) !== lead);
  const streak = history.length - 1 - lastOther;
  const changes = oddsChanges(history).reverse();
  const anyRebuilt = history.some((h) => h.rebuilt);
  const firstRecorded = history.find((h) => !h.rebuilt);
  const basisText =
    now.basis === "forecast"
      ? `the ${now.years.length} past race weekends that look most like the forecast for ${now.forecastDays} of the 4 race days (${now.years.join(", ")})`
      : `the ${now.years.length} race weekends in Strong El Niño winters (${now.years.join(", ")})`;

  return (
    <div className={ui.slot}>
      <SidePanel
        label="How the odds have shifted"
        titleId="odds-tracker-title"
        trigger={
          <>
            <span className={ui.badge}>Tracker</span>
            <span className={ui.teaserText}>
              <b>How have the odds shifted?</b>
              <span>
                {now.basis === "elnino" ? "For a Strong El Niño year like this one, " : "With the latest forecast, "}
                {tied.length > 1 ? (
                  <>
                    it&apos;s a toss-up today between {tied.map((x) => x.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1")}, at{" "}
                    {pct(now.odds[lead])} each.
                  </>
                ) : (
                  <>
                    {leadName.toLowerCase()} has been most likely
                    {lastOther < 0
                      ? ` every day since ${label(history[0].date)}`
                      : ` for ${streak === 1 ? "1 day" : `${streak} days`}`}
                    , at {pct(now.odds[lead])} today.
                  </>
                )}
                {now.basis === "elnino" ? " Expect movement once the forecast reaches race week." : ""}
              </span>
            </span>
            <span className={ui.arrow} aria-hidden>
              →
            </span>
          </>
        }
      >
        <h2 id="odds-tracker-title" className={ui.title}>
          How the odds have shifted
        </h2>
        <p className={ui.lead}>
          Every morning this site saves the odds it shows for each kind of race week, so you can see which way things are
          leaning and when that changed. Today&apos;s odds come from {basisText}.
        </p>
        <p className={ui.fine}>
          These are the odds for a year like this one, so they differ from the big numbers on the cards, which count all{" "}
          {RACE_WEEKENDS.length} race weekends since 1994.
        </p>

        <ul className={s.now}>
          {SCENARIOS.map((sc) => (
            <li key={sc.key} style={{ "--c": sc.color } as React.CSSProperties}>
              <span className={s.name}>{sc.name}</span>
              <span className={s.num}>{pct(now.odds[sc.key])}</span>
              <span className={s.delta}>{weekChange(now.odds[sc.key], weekAgo?.odds[sc.key])}</span>
            </li>
          ))}
        </ul>

        <section className={ui.sec}>
          <h3>Day by day</h3>
          <div className={s.legend}>
            {SCENARIOS.map((sc) => (
              <span key={sc.key}>
                <i style={{ background: sc.color }} />
                {sc.short}
              </span>
            ))}
          </div>
          <OddsChart history={history} />
          <p className={ui.fine}>
            Each column is one day; hover or tap it for the numbers. The empty columns are the days still to come.
          </p>
        </section>

        <section className={ui.sec}>
          <h3>Why the odds move, and why they haven&apos;t yet</h3>
          <ul className={ui.list}>
            <li>
              <b>Until about {label(FORECAST_REACH)}</b>, nobody can forecast race week day by day. The odds come from the
              race weekends in Strong El Niño winters, and those don&apos;t change, so the odds hold steady. New El
              Niño readings are noted below, but they don&apos;t change which past winters were strong.
            </li>
            <li>
              <b>From about {label(FORECAST_REACH)}</b>, the National Weather Service 7-day forecast starts to reach the
              5K, and by about Jan 3 it covers the marathon. The odds then come from the {LOOKALIKE_COUNT} past race
              weekends that look most like that forecast (the same years as &ldquo;Which past race week will 2027 be most
              like?&rdquo; below), so they can shift every day as the forecast firms up.
            </li>
          </ul>
        </section>

        <section className={ui.sec}>
          <h3>What changed, and when</h3>
          <ul className={s.log}>
            {changes.map((c) => (
              <li key={c.date}>
                <b>{label(c.date)}</b> {c.text}
              </li>
            ))}
          </ul>
          {changes.length === 1 && <p className={ui.fine}>No changes since then.</p>}
        </section>

        <section className={ui.sec}>
          <details className={s.table}>
            <summary>See every day as a table</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  {SCENARIOS.map((sc) => (
                    <th key={sc.key} scope="col">
                      {sc.short}
                    </th>
                  ))}
                  <th scope="col">Based on</th>
                </tr>
              </thead>
              <tbody>
                {[...history].reverse().map((h) => (
                  <tr key={h.date}>
                    <th scope="row">{label(h.date)}</th>
                    {SCENARIOS.map((sc) => (
                      <td key={sc.key}>{pct(h.odds[sc.key])}</td>
                    ))}
                    <td>{h.basis === "forecast" ? `Forecast, ${h.forecastDays} of 4 days` : "El Niño history"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          {anyRebuilt && (
            <p className={ui.fine}>
              Daily saving started {firstRecorded ? label(firstRecorded.date) : "today"}. Earlier days, back to the site&apos;s
              launch, were rebuilt from the data the site had then; the forecast didn&apos;t reach race week on any of them.
            </p>
          )}
        </section>
      </SidePanel>
    </div>
  );
}
