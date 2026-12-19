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

export function SeasonSoFar() {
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
        <p className="ssf-explain">
          &ldquo;Usual&rdquo; is the range where half of past years landed. Of the {falls.length} falls before a past
          Marathon Weekend, {falls.length / 2} were inside it, a quarter were below it and a quarter were above it.
        </p>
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
              <Gauge m={m} falls={falls} />
            </div>
          );
        })}
        <p className="ssf-key">
          <span><span className="k now" /> this year</span>
          <span><span className="k kband" /> usual range</span>
          <span><span className="k tri" /> a strong El Niño fall</span>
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
