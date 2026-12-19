"use client";

import { useState } from "react";
import seasonFile from "../../data/season-so-far.json";
import { RACE_WEEKENDS } from "@/lib/data";
import { isStrong, patternOf, SCENARIO_BY_KEY } from "@/lib/scenarios";

interface Window30 {
  hi: number;
  lo: number;
  rain: number;
  wet: number;
}
interface FallYear extends Window30 {
  fall: number;
  race: number | null;
  oni: number | null;
}
interface SeasonFile {
  start: string;
  end: string;
  days: number;
  now: Window30;
  normal: Window30;
  correlation: { lo: number; rain: number; n: number; from: number };
  closest: number[];
  years: FallYear[];
}

const S = seasonFile as unknown as SeasonFile;
const NOW_YEAR = Number(S.end.slice(0, 4));

function shortDate(iso: string): string {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}


type Metric = { key: keyof Window30; label: string; unit: string; fmt: (v: number) => string; zones: [string, string] };
const METRICS: Metric[] = [
  { key: "rain", label: "Rain", unit: "in", fmt: (v) => `${v.toFixed(1)}"`, zones: ["Drier than usual", "Wetter than usual"] },
  { key: "wet", label: "Wet days", unit: "days", fmt: (v) => `${Math.round(v)}`, zones: ["Fewer wet days", "More wet days"] },
  { key: "lo", label: "Average low", unit: "°F", fmt: (v) => `${Math.round(v)}°`, zones: ["Cooler nights", "Warmer nights"] },
  { key: "hi", label: "Average high", unit: "°F", fmt: (v) => `${Math.round(v)}°`, zones: ["Cooler days", "Warmer days"] },
];

function Strip({ m, falls }: { m: Metric; falls: FallYear[] }) {
  const vals = falls.map((f) => f[m.key] as number).concat(S.now[m.key], S.normal[m.key]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo) * 0.06;
  const W = 600;
  const H = 78;
  const x = (v: number) => 14 + ((v - lo + pad) / (hi - lo + 2 * pad)) * (W - 28);
  const cy = 40;
  // Dots that would overlap stack above and below the line instead.
  const placed: { x: number; lane: number }[] = [];
  const laneOf = (px: number) => {
    const near = placed.filter((q) => Math.abs(q.x - px) < 10).map((q) => q.lane);
    let lane = 0;
    for (const step of [0, -1, 1, -2, 2, -3, 3]) if (!near.includes(step)) { lane = step; break; }
    placed.push({ x: px, lane });
    return lane;
  };
  const sorted = [...falls].sort((a, b) => (a[m.key] as number) - (b[m.key] as number));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ssf-strip" role="img" aria-label={`${m.label} for each fall before a Marathon Weekend`}>
      <line x1={8} x2={W - 8} y1={cy} y2={cy} stroke="var(--dim)" strokeWidth={2} />
      <line x1={x(S.normal[m.key])} x2={x(S.normal[m.key])} y1={cy - 16} y2={cy + 16} stroke="var(--ink)" strokeWidth={2} strokeDasharray="3 3" />
      <text x={x(S.normal[m.key])} y={H - 2} textAnchor="middle" className="ssf-tick">
        normal
      </text>
      {sorted.map((f) => {
        const strong = f.oni != null && isStrong(f.oni);
        const px = x(f[m.key] as number);
        return (
          <circle
            key={f.fall}
            cx={px}
            cy={cy + laneOf(px) * 9}
            r={strong ? 6.5 : 5.5}
            fill={strong ? "#fbf4e3" : "var(--night)"}
            fillOpacity={strong ? 1 : 0.55}
            stroke={strong ? "var(--coral)" : "#fbf4e3"}
            strokeWidth={strong ? 3 : 1.5}
          >
            <title>{`Fall ${f.fall} (before the ${f.race} race): ${m.fmt(f[m.key] as number)}${strong ? " · strong El Niño" : ""}`}</title>
          </circle>
        );
      })}
      <circle cx={x(S.now[m.key])} cy={cy} r={11} fill="var(--coral)" stroke="var(--ink)" strokeWidth={3}>
        <title>{`This year: ${m.fmt(S.now[m.key])}`}</title>
      </circle>
      <text x={x(S.now[m.key])} y={13} textAnchor="middle" className="ssf-now">
        {NOW_YEAR}
      </text>
    </svg>
  );
}

function Gauge({ m, falls }: { m: Metric; falls: FallYear[] }) {
  // Position by rank, not by value: 0% = lowest past year, 100% = highest.
  const vals = falls.map((f) => f[m.key] as number).sort((a, b) => a - b);
  const n = vals.length;
  const pos = (v: number) => {
    const below = vals.filter((x) => x < v).length;
    const ties = vals.filter((x) => x === v).length;
    return (below + ties / 2) / n;
  };
  const W = 600;
  const H = 78;
  const L = 14;
  const R = W - 14;
  const x = (p: number) => L + p * (R - L);
  const cy = 40;
  const nowP = Math.min(1, pos(S.now[m.key]));
  const strong = falls.filter((f) => f.oni != null && isStrong(f.oni));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ssf-strip" role="img" aria-label={`${m.label}: where this year ranks among past years`}>
      <rect x={L} y={cy - 9} width={R - L} height={18} rx={9} fill="var(--dim)" opacity={0.55} />
      <rect x={x(0.25)} y={cy - 9} width={x(0.75) - x(0.25)} height={18} fill="var(--night)" opacity={0.35} />

      <line x1={x(pos(S.normal[m.key]))} x2={x(pos(S.normal[m.key]))} y1={cy - 15} y2={cy + 15} stroke="var(--ink)" strokeWidth={2} strokeDasharray="3 3" />
      {strong.map((f) => (
        <path key={f.fall} d={`M${x(pos(f[m.key] as number))} ${cy + 12}l-5 9h10z`} fill="var(--coral)">
          <title>{`Fall ${f.fall} (strong El Niño): ${m.fmt(f[m.key] as number)}`}</title>
        </path>
      ))}
      <text x={x(0.125)} y={H - 2} textAnchor="middle" className="ssf-tick">
        {m.zones[0]}
      </text>
      <text x={x(0.5)} y={H - 2} textAnchor="middle" className="ssf-zone">
        Usual: {m.fmt(vals[Math.floor(n * 0.25)])} to {m.fmt(vals[Math.ceil(n * 0.75) - 1])}
      </text>
      <text x={x(0.875)} y={H - 2} textAnchor="middle" className="ssf-tick">
        {m.zones[1]}
      </text>
      <line x1={x(0.25)} x2={x(0.25)} y1={cy + 10} y2={H - 14} stroke="var(--dim)" strokeWidth={1.5} />
      <line x1={x(0.75)} x2={x(0.75)} y1={cy + 10} y2={H - 14} stroke="var(--dim)" strokeWidth={1.5} />
      <circle cx={x(nowP)} cy={cy} r={11} fill="var(--coral)" stroke="var(--ink)" strokeWidth={3}>
        <title>{`This year: ${m.fmt(S.now[m.key])}`}</title>
      </circle>
      <text x={x(nowP)} y={13} textAnchor="middle" className="ssf-now">
        {NOW_YEAR}
      </text>
    </svg>
  );
}

function YearLine({ m, falls }: { m: Metric; falls: FallYear[] }) {
  const pts = falls.map((f) => ({ y: f.fall, v: f[m.key] as number, strong: f.oni != null && isStrong(f.oni) }));
  const vals = pts.map((p) => p.v).concat(S.now[m.key], S.normal[m.key]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const W = 600;
  const H = 110;
  const y0 = falls[0].fall;
  const x = (yr: number) => 30 + ((yr - y0) / (NOW_YEAR - y0)) * (W - 50);
  const y = (v: number) => 92 - ((v - lo) / (hi - lo || 1)) * 74;
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.y)} ${y(p.v)}`).join("");
  const ticks = [y0, 2000, 2010, 2020].filter((t) => t >= y0);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ssf-strip" role="img" aria-label={`${m.label} for the fall before each Marathon Weekend, by year`}>
      <line x1={24} x2={W - 8} y1={y(S.normal[m.key])} y2={y(S.normal[m.key])} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="4 4" />
      <text x={W - 8} y={y(S.normal[m.key]) + 13} textAnchor="end" className="ssf-tick">
        normal
      </text>
      <path d={`${path}L${x(NOW_YEAR)} ${y(S.now[m.key])}`} fill="none" stroke="var(--night)" strokeWidth={2} opacity={0.6} />
      {pts.map((p) => (
        <circle key={p.y} cx={x(p.y)} cy={y(p.v)} r={p.strong ? 5.5 : 3.5} fill={p.strong ? "#fbf4e3" : "var(--night)"} stroke={p.strong ? "var(--coral)" : "none"} strokeWidth={3}>
          <title>{`Fall ${p.y}: ${m.fmt(p.v)}${p.strong ? " · strong El Niño" : ""}`}</title>
        </circle>
      ))}
      <circle cx={x(NOW_YEAR)} cy={y(S.now[m.key])} r={9} fill="var(--coral)" stroke="var(--ink)" strokeWidth={3}>
        <title>{`This year: ${m.fmt(S.now[m.key])}`}</title>
      </circle>
      {ticks.map((t) => (
        <text key={t} x={x(t)} y={H - 2} textAnchor="middle" className="ssf-tick">
          {t}
        </text>
      ))}
      <text x={x(NOW_YEAR)} y={H - 2} textAnchor="end" className="ssf-now">
        {NOW_YEAR}
      </text>
    </svg>
  );
}

type View = "dots" | "gauge" | "years";
const VIEWS: { key: View; label: string }[] = [
  { key: "dots", label: "Dots" },
  { key: "gauge", label: "Gauge" },
  { key: "years", label: "By year" },
];

export function SeasonSoFar() {
  const [view, setView] = useState<View>("dots");
  const falls = S.years.filter((f) => f.race != null && f.race >= 1994);
  const below = (k: keyof Window30) => falls.filter((f) => (f[k] as number) < S.now[k]).length;
  const closest = S.closest
    .map((y) => RACE_WEEKENDS.find((w) => w.y === y + 1))
    .filter((w): w is NonNullable<typeof w> => !!w)
    .slice(0, 2);
  const rainX = S.now.rain / S.normal.rain;
  const nightDiff = Math.round(S.now.lo - S.normal.lo);
  const dayDiff = Math.round(S.now.hi - S.normal.hi);

  return (
    <div className="ssf">
      <div className="ssf-verdict">
        <div className="ssf-stamp">So far</div>
        <p>
          <b>Wet, with warm nights.</b> About {rainX.toFixed(0)}× the usual rain and nights {nightDiff}° warmer than normal,
          while days are {dayDiff === 0 ? "right at" : `${Math.abs(dayDiff)}° ${dayDiff > 0 ? "above" : "below"}`} normal. Clouds
          and rain keep days from heating up and nights from cooling off. That is what a strong El Niño usually does to
          Florida, so this one is showing up as advertised.
        </p>
      </div>

      <div className="ssf-rows">
        <div className="ssf-views" role="tablist" aria-label="Chart style">
          {VIEWS.map((v) => (
            <button key={v.key} role="tab" aria-selected={view === v.key} onClick={() => setView(v.key)}>
              {v.label}
            </button>
          ))}
        </div>
        {view === "gauge" && (
          <p className="ssf-explain">
            &ldquo;Usual&rdquo; is the range where half of past years landed. Of the {falls.length} falls before a past
            Marathon Weekend, {falls.length / 2} were inside it, a quarter were below it and a quarter were above it.
          </p>
        )}
        {METRICS.map((m) => {
          return (
            <div className="ssf-row" key={m.key}>
              <div className="ssf-lab">
                <span className="ssf-name">{m.label}</span>
                <span className="num">{m.fmt(S.now[m.key])}</span>
                <span className="ssf-sub">
                  normal {m.fmt(S.normal[m.key])} · more than {below(m.key)} of {falls.length} past years
                </span>
              </div>
              {view === "dots" ? <Strip m={m} falls={falls} /> : view === "gauge" ? <Gauge m={m} falls={falls} /> : <YearLine m={m} falls={falls} />}
            </div>
          );
        })}
        <p className="ssf-key">
          <span><span className="k now" /> this year</span>
          {view === "gauge" ? (
            <>
              <span><span className="k kband" /> usual range</span>
              <span><span className="k tri" /> a strong El Niño fall</span>
            </>
          ) : (
            <>
              <span><span className="k past" /> {view === "years" ? "fall before each past Marathon Weekend" : "same 30 days before a past Marathon Weekend"}</span>
              <span><span className="k strong" /> strong El Niño winter</span>
            </>
          )}
          <span><span className="k norm" /> 1991–2020 normal</span>
        </p>
      </div>

      <div className="ssf-bottom">
        <div className="ssf-card">
          <h3>Closest past falls</h3>
          <p className="ssf-sub">Matched on rain, lows and highs over the same 30 days. Then race weekend went its own way:</p>
          <ul>
            {closest.map((w) => {
              const p = SCENARIO_BY_KEY[patternOf(w.d)];
              return (
                <li key={w.y}>
                  <b>Fall {w.y - 1}</b> → {w.y} race: <span style={{ color: p.color, fontWeight: 600 }}>{p.name}</span>
                  {w.note ? ` (${w.note.toLowerCase()})` : ""}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="ssf-card">
          <h3>Does it predict race week?</h3>
          <p>
            Not much. Since {S.correlation.from}, a wet early winter has only slightly raised the odds of a wet race weekend,
            and warm December nights have said almost nothing about race-morning lows. One cold front decides a four-day
            window. Read this as a check that El Niño has arrived, not as a forecast.
          </p>
          <p className="ssf-sub">
            Correlation with Jan race-week weather over {S.correlation.n} years: rain {S.correlation.rain.toFixed(2)}, lows{" "}
            {S.correlation.lo.toFixed(2)} (1 would be a perfect match, 0 no link).
          </p>
        </div>
      </div>
    </div>
  );
}

export const SEASON_RANGE = `${shortDate(S.start)} to ${shortDate(S.end)}`;
