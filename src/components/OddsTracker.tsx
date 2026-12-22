import { RACE_WEEKENDS, SCENARIOS, TARGET } from "@/lib/data";
import { basisLabel, historyWithToday, leaderOf, oddsChanges, outlookText, type OddsSnapshot } from "@/lib/oddsHistory";
import { outlookSkill, PRODUCT_INFO, PRODUCT_ORDER, type OutlookProduct, type Skill } from "@/lib/outlooks";
import { summarizeScenarios } from "@/lib/scenarios";
import type { Forecast } from "@/lib/types";
import { RaceForecast, RaceForecastGlance } from "./RaceForecast";
import { SidePanel } from "./SidePanel";
import ui from "./SidePanel.module.css";
import s from "./OddsTracker.module.css";

/** NOAA's 8-14 day outlook, the first with a track record for race week, covers all four race days from about here. */
const PROVEN_FROM = "2026-12-27";
const RACE_START = TARGET.dates[0];
const RACE_END = TARGET.dates[3];

const DAY_MS = 86_400_000;
const toDay = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DAY_MS;
const fromDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const summary = Object.fromEntries(summarizeScenarios(RACE_WEEKENDS).map((x) => [x.key, x.share]));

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
  const reach = toDay(PROVEN_FROM);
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
        Outlooks with a track record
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
      {/* A dashed line where the odds switched to a newer outlook or the forecast */}
      {history.slice(1).map((h, i) =>
        sourceKey(h) !== sourceKey(history[i]) ? (
          <line key={`c${h.date}`} x1={x(toDay(h.date))} x2={x(toDay(h.date))} y1={top - 4} y2={y(0)} className={s.switch}>
            <title>{`${label(h.date)}: now based on ${basisLabel(h)}`}</title>
          </line>
        ) : null,
      )}
      {ticks.map((d) => (
        <text key={d} x={x(d) + col / 2} y={H - bottom + 16} className={s.axis} textAnchor="middle">
          {label(fromDay(d))}
        </text>
      ))}
      <text x={x(reach) + col / 2} y={H - bottom + 16} className={s.axis} textAnchor="middle">
        {label(PROVEN_FROM)}
      </text>
      <text x={x(raceStart) + (x(last + 1) - x(raceStart)) / 2} y={H - bottom + 16} className={s.axisBold} textAnchor="middle">
        Race week
      </text>
      <line x1={left} x2={W - right} y1={y(0)} y2={y(0)} className={s.base} />
    </svg>
  );
}

/** Which kind of look-ahead a day used; the chart marks a change of kind, not each daily re-issue. */
const sourceKey = (h: OddsSnapshot) => `${h.basis}|${h.outlook?.product ?? ""}`;

function basisShort(h: OddsSnapshot): string {
  if (h.basis === "outlook" && h.outlook) return `${PRODUCT_INFO[h.outlook.product].name}, ${label(h.outlook.issued)}`;
  if (h.basis === "forecast") return "NWS forecast";
  return "Strong El Niño years";
}

const SKILL_WORDS = (k: Skill) =>
  k.with - k.without >= 0.06 ? "Helps a lot" : k.with - k.without >= 0.02 ? "Helps a little" : "No real help";

/** The same verdicts, to follow "in past race weeks this kind of outlook". */
const SKILL_PAST = {
  "Helps a lot": "has helped a lot",
  "Helps a little": "has helped a little",
  "No real help": "hasn't helped much",
} as const;

export function OddsTracker({ today, forecast }: { today: OddsSnapshot; forecast: Forecast }) {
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
  const skill = outlookSkill();
  const skillOf = (p: OutlookProduct) => skill.find((k) => k.product === p);
  const nowSkill = now.outlook ? skillOf(now.outlook.product) : undefined;

  return (
    <div className={ui.slot}>
      <SidePanel
        label="Forecast and odds tracker"
        titleId="odds-tracker-title"
        trigger={
          <>
            <span className={ui.badge}>Tracker</span>
            <span className={ui.teaserText}>
              <b>What&apos;s the latest forecast, and how have the odds shifted?</b>
              <span>
                {tied.length > 1 ? (
                  <>
                    With {basisLabel(now)}, it&apos;s a toss-up between{" "}
                    {tied.map((x) => x.name.toLowerCase()).join(", ").replace(/, ([^,]*)$/, " and $1")}, at{" "}
                    {pct(now.odds[lead])} each.
                  </>
                ) : (
                  <>
                    With {basisLabel(now)}, {leadName.toLowerCase()} leads at {pct(now.odds[lead])}
                    {lastOther < 0
                      ? `, as it has every day since ${label(history[0].date)}.`
                      : streak > 1
                        ? `, ${streak} days running.`
                        : ", new today."}
                  </>
                )}
              </span>
              <RaceForecastGlance forecast={forecast} />
            </span>
            <span className={ui.arrow} aria-hidden>
              →
            </span>
          </>
        }
      >
        <h2 id="odds-tracker-title" className={ui.title}>
          The latest forecast and how the odds have shifted
        </h2>
        <p className={ui.lead}>
          Every morning this site works out the odds for each kind of race week from the latest look ahead, and saves
          them, so you can see which way things are leaning and when that changed.
        </p>
        <p className={s.basis}>
          <b>Today&apos;s odds use {basisLabel(now)}.</b>{" "}
          {now.basis === "outlook" && now.outlook ? (
            <>
              It gives {now.outlook.prcp.cat === "EC" ? "" : "a "}
              {outlookText(now.outlook)}. All {RACE_WEEKENDS.length} past race weekends count, but the ones
              that match that lean count more.
            </>
          ) : now.basis === "forecast" ? (
            <>
              The odds come from the {now.years.length} past race weekends that look most like it ({now.years.join(", ")}).
            </>
          ) : (
            <>No outlook covers race week, so the odds come from the race weekends in strong El Niño winters.</>
          )}
          {nowSkill && (
            <>
              {" "}
              In past race weeks this kind of outlook {SKILL_PAST[SKILL_WORDS(nowSkill)]}.
            </>
          )}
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
        <p className={ui.fine}>
          With no outlook at all, the {RACE_WEEKENDS.length} race weekends split{" "}
          {SCENARIOS.map((sc) => `${pct(summary[sc.key])} ${sc.short.toLowerCase()}`).join(", ")}. That&apos;s the
          figure in brackets under each card&apos;s name.
        </p>

        <RaceForecast forecast={forecast} />

        <section className={ui.sec}>
          <h3>Odds day by day</h3>
          <div className={s.legend}>
            {SCENARIOS.map((sc) => (
              <span key={sc.key}>
                <i style={{ background: sc.color }} />
                {sc.short}
              </span>
            ))}
            <span>
              <i className={s.switchKey} />
              Switched to a more detailed outlook
            </span>
          </div>
          <OddsChart history={history} />
          <p className={ui.fine}>
            Each column is one day; hover or tap it for the numbers. The empty columns are the days still to come.
          </p>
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
        </section>

        <section className={ui.sec}>
          <h3>Which look-aheads are worth watching</h3>
          <p>
            NOAA&apos;s Climate Prediction Center gives the chance that a stretch runs warmer or colder, and wetter or
            drier, than normal. Each new one replaces a broader one. To see how much each kind has helped, we took the
            one NOAA issued before each past race week since 2013 and checked how much chance it put on the pattern
            that actually happened.
          </p>
          <table className={s.skill}>
            <thead>
              <tr>
                <th scope="col">Look-ahead</th>
                <th scope="col">Covers race week</th>
                <th scope="col">Past race weeks</th>
              </tr>
            </thead>
            <tbody>
              {PRODUCT_ORDER.map((p) => {
                const k = skillOf(p);
                return (
                  <tr key={p} aria-current={now.outlook?.product === p ? "true" : undefined}>
                    <th scope="row">{PRODUCT_INFO[p].name}</th>
                    <td>{PRODUCT_INFO[p].when}</td>
                    <td>
                      {k ? (
                        <>
                          <b>{SKILL_WORDS(k)}</b>: {pct(k.without)} → {pct(k.with)} chance on what happened; helped{" "}
                          {k.helped} of {k.races} years{k.races < 8 ? " (too few years to tell)" : ""}
                        </>
                      ) : (
                        "No past outlooks to check"
                      )}
                    </td>
                  </tr>
                );
              })}
              <tr aria-current={now.basis === "forecast" ? "true" : undefined}>
                <th scope="row">NWS 7-day forecast</th>
                <td>about Jan 3</td>
                <td>Matched day by day to the most similar past race weekends</td>
              </tr>
            </tbody>
          </table>
          <p className={ui.fine}>
            So the odds should move most from about {label(PROVEN_FROM)}, when the 8-14 day outlook reaches race week.
            Outlooks speak to a week or more at a time, so they lean the odds but can&apos;t say which day it rains.
          </p>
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
                    <td>{basisShort(h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          {anyRebuilt && (
            <p className={ui.fine}>
              Daily saving started {firstRecorded ? label(firstRecorded.date) : "today"}. Earlier days, back to the site&apos;s
              launch, were rebuilt from the outlooks NOAA had issued by each morning.
            </p>
          )}
        </section>
      </SidePanel>
    </div>
  );
}
