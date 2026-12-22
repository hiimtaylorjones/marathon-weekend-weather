"use client";

import { useRef, useState } from "react";
import { SCENARIOS } from "@/lib/data";
import { SCENARIO_GEAR, type GearShift } from "@/lib/gear";
import {
  CLIMATES,
  type Climate,
  MORNING_EFFECTS,
  minutesOf,
  SCENARIO_IMPACT,
  type MorningType,
} from "@/lib/raceImpact";
import { type LikelyScenario, SCENARIO_BY_KEY } from "@/lib/scenarios";
import type { ScenarioKey } from "@/lib/types";
import ui from "./SidePanel.module.css";

const MARK: Record<GearShift["kind"], string> = {
  add: "+",
  swap: "⇄",
  skip: "–",
};

function speedLine(m: MorningType, race: "half" | "full") {
  const e = MORNING_EFFECTS[m];
  const pct = race === "half" ? e.half : e.full;
  if (m === "mild") return "the baseline";
  if (e.withinNoise)
    return "no clear change";
  return `about ${pct}% slower (≈${minutesOf(pct, race)} min)`;
}

function Method() {
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  return (
    <>
      <button
        type="button"
        className="ri-how"
        onClick={() => ref.current?.showModal()}
        aria-haspopup="dialog"
      >
        How we worked this out
      </button>
      <dialog
        ref={ref}
        className={ui.drawer}
        aria-labelledby="ri-method-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className={ui.panel}>
          <div className={ui.bar}>
            <span className={ui.kicker}>Finish times vs weather</span>
            <button
              type="button"
              className={ui.close}
              onClick={close}
              aria-label="Close finish times vs weather"
            >
              ×
            </button>
          </div>
          <h2 id="ri-method-title" className={ui.title}>
            How we worked this out
          </h2>
          <p className={ui.lead}>
            We lined up the typical finish time from every past race with that
            morning&apos;s weather at Orlando International Airport.
          </p>
          <section className={ui.sec}>
            <h3>Compared with a mild morning</h3>
            <table className="ri-table">
              <thead>
                <tr>
                  <th>Morning</th>
                  <th>Half</th>
                  <th>Marathon</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(MORNING_EFFECTS) as MorningType[]).map((k) => {
                  const e = MORNING_EFFECTS[k];
                  return (
                    <tr key={k}>
                      <td>
                        <b>{e.label}</b>
                        <br />
                        <small>{e.means}</small>
                      </td>
                      <td>
                        {k === "mild" ? "baseline" : `+${e.half}%`}
                        <br />
                        <small>{e.years[0]} races</small>
                      </td>
                      <td>
                        {k === "mild" ? "baseline" : `+${e.full}%`}
                        <br />
                        <small>{e.years[1]} races</small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className={ui.fine}>
              Year-to-year noise is about ±1%, so only the warm and sticky gap
              is clear. Cold half marathons ran {MORNING_EFFECTS.cold.half}% slower, but
              that is only {MORNING_EFFECTS.cold.years[0]} races, too few to be sure.
            </p>
          </section>
          <section className={ui.sec}>
            <h3>The steps</h3>
            <ul className={ui.list}>
              <li>
                Marathon: typical (median) men&apos;s and women&apos;s times,
                2000 to 2026.
              </li>
              <li>
                Half: typical times for the whole field and for faster runners,
                1999 to 2026.
              </li>
              <li>
                The field has slowed by over an hour since 2000 as more
                run-walkers signed up, so each year is compared with that
                long-run trend first.
              </li>
              <li>
                Left out: the 2020 marathon (course shortened in the heat), the
                2017 half (cancelled), the 2024 half (shortened) and 2021 (no
                in-person race).
              </li>
              <li>
                Rain on its own showed no clear effect. The 2025 half had rain
                before the start and then a dry race; it ran about 1.5% slower,
                but it was also a sticky morning.
              </li>
            </ul>
          </section>
          <section className={ui.sec}>
            <h3>Sources</h3>
            <ul className={ui.list}>
              <li>
                <a
                  href="https://marathonguide.com/races/run/disney-world-marathon/2025/results/"
                  target="_blank"
                  rel="noreferrer"
                >
                  MarathonGuide
                </a>
                : marathon results by year
              </li>
              <li>
                <a
                  href="https://halfruns.com/events/walt-disney-world-marathon-weekend-fl"
                  target="_blank"
                  rel="noreferrer"
                >
                  HalfRuns
                </a>
                : half marathon results by year
              </li>
              <li>NOAA hourly observations at Orlando International Airport</li>
            </ul>
          </section>
        </div>
      </dialog>
    </>
  );
}

export function RaceImpact({ likely }: { likely: LikelyScenario }) {
  const [pick, setPick] = useState<ScenarioKey>(likely.key);
  const [climate, setClimate] = useState<Climate>("cold");
  const s = SCENARIO_BY_KEY[pick];
  const imp = SCENARIO_IMPACT[pick];
  const c = imp.climate[climate];

  return (
    <div className="gear ri" style={{ "--c": s.color } as React.CSSProperties}>
      <div className="ri-climate">
        <h4>Where did you train this winter?</h4>
        <div className="ri-opts">
          {CLIMATES.map((x) => (
            <button
              key={x.key}
              type="button"
              aria-pressed={climate === x.key}
              onClick={() => setClimate(x.key)}
            >
              <b>{x.label}</b>
              <span>{x.hint}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="seg gseg" role="group" aria-label="Weather scenario">
        {SCENARIOS.map((x) => (
          <button
            key={x.key}
            type="button"
            aria-pressed={pick === x.key}
            style={{ "--c": x.color } as React.CSSProperties}
            onClick={() => setPick(x.key)}
          >
            {x.short}
            {x.key === likely.key && <em>Most likely now</em>}
          </button>
        ))}
      </div>

      <div className="gbanner ri-speed">
        <span className="ri-kick">Faster or slower?</span>
        <h3>{c.verdict}</h3>
        <div className="ri-meter">
          <div>
            <small>Typical half runner</small>
            <b>{speedLine(imp.morning, "half")}</b>
          </div>
          <div>
            <small>Typical marathoner</small>
            <b>{speedLine(imp.morning, "full")}</b>
          </div>
        </div>
        <p className="cap">
          Compared with a mild morning at past Marathon Weekends. {imp.goal}
        </p>
        <div className="ri-you">
          <p>
            <b>How it&apos;ll feel to you:</b> {c.feel}
          </p>
          <p>
            <b>Pacing:</b> {c.pace}
          </p>
          <p className="cap">
            The percentages above are averages for the whole field. The advice
            for your training climate is our estimate from general heat and cold
            advice, not something we measured.
          </p>
        </div>
        <Method />
      </div>

      <div className="ri-cols">
        <article className="gcard ri-race">
          <div className="ghd">
            <h3>Race morning, step by step</h3>
          </div>
          <ol className="ri-steps">
            {imp.stages.map((st) => (
              <li key={st.when}>
                <b>{st.when}</b>
                <span>{st.text}</span>
              </li>
            ))}
          </ol>
          {imp.footing && (
            <p className="gwx">
              <b>Wet course</b> {imp.footing}
            </p>
          )}
        </article>

        <article className="gcard ri-layers">
          <div className="ghd">
            <h3>Layering plan</h3>
          </div>
          <ol className="ri-steps">
            <li>
              <b>At the start</b>
              <span>{imp.layers.start}</span>
            </li>
            <li>
              <b>When to shed</b>
              <span>{imp.layers.shed}</span>
            </li>
            <li>
              <b>At the finish</b>
              <span>{imp.layers.finish}</span>
            </li>
          </ol>
          <p className="gwx">
            <b>For you</b> {c.layers}
          </p>
          <details className="ri-pack">
            <summary>Packing changes for this weather</summary>
            <ul className="shifts">
              {SCENARIO_GEAR[pick].all.map((g) => (
                <li key={g.text} className={g.kind}>
                  <span className="mk">{MARK[g.kind]}</span>
                  {g.text}
                </li>
              ))}
            </ul>
          </details>
        </article>
      </div>
    </div>
  );
}
