import { RACE_WEEKENDS, SCENARIOS, THRESHOLDS } from "@/lib/data";
import { ensoComparison, latestOni, type EnsoPoint } from "@/lib/enso";
import { pacificF, pacificText } from "@/lib/format";
import { elNinoLabel, SCENARIO_BY_KEY, pct } from "@/lib/scenarios";
import { SidePanel } from "./SidePanel";
import ui from "./SidePanel.module.css";
import s from "./ElNinoExplainer.module.css";

/** Sources checked December 13, 2026. Keep them dated: the outlook changes every month. */
const SOURCES = [
  {
    href: "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml",
    text: "NOAA Climate Prediction Center, ENSO diagnostic discussion (updated monthly)",
  },
  {
    href: "https://watchers.news/2026/12/10/noaa-lowers-chance-of-historic-strength-el-nino-to-25-but-very-strong-event-remains-likely/",
    text: "Summary of CPC's December 10, 2026 update: very strong 96%, historic strength cut to about 1 in 4",
  },
  {
    href: "https://wmo.int/media/news/record-breaking-el-nino-set-continue-until-least-march-2027",
    text: "World Meteorological Organization, December 2026: El Niño to last until at least March 2027",
  },
  {
    href: "https://www.foxweather.com/weather-news/super-el-nino-declared-forecasters-warn-major-shifts-winter-weather",
    text: "FOX Weather, November 12, 2026: “super El Niño” declared at +2.0°C",
  },
  {
    href: "https://www.wlrn.org/2026-12-09/floridas-dry-season-is-already-off-script-whats-next",
    text: "WLRN, December 9, 2026: Florida’s dry season is already off script",
  },
  {
    href: "https://www.clickorlando.com/weather/2026/05/07/the-upcoming-el-nino-could-rival-strongest-in-history-heres-what-it-means-for-florida/",
    text: "News 6 Orlando: what a strong El Niño means for Central Florida",
  },
  {
    href: "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt",
    text: "NOAA CPC Oceanic Niño Index table, used for every year on this site",
  },
];

/* ---- ONI strip chart: one dot per race weekend, colored by its weather pattern ---- */
const W = 640;
const H = 170;
const PAD = { l: 18, r: 18, t: 40, b: 38 };
const MIN = -2;
const MAX = 3;
const R = 6;
const x = (oni: number) => PAD.l + ((oni - MIN) / (MAX - MIN)) * (W - PAD.l - PAD.r);

/** Stack dots that would overlap into small columns, lowest ONI first. */
function stack(points: EnsoPoint[]) {
  const placed: { p: EnsoPoint; cx: number; cy: number }[] = [];
  const base = H - PAD.b - R - 2;
  for (const p of [...points].sort((a, b) => a.oni - b.oni || a.y - b.y)) {
    const cx = x(p.oni);
    let level = 0;
    while (placed.some((q) => Math.abs(q.cx - cx) < R * 2 + 1 && q.cy === base - level * (R * 2 + 2))) level++;
    placed.push({ p, cx, cy: base - level * (R * 2 + 2) });
  }
  return placed;
}

function OniStrip({ points, now }: { points: EnsoPoint[]; now: { label: string; value: number } | null }) {
  const dots = stack(points);
  const ticks = [-3, -2, -1, 0, 1, 2, 3, 4, 5]; // °F from normal
  const axisY = H - PAD.b;
  const nowX = now ? x(Math.min(now.value, MAX)) : null;
  return (
    <figure className={s.fig}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="oni-strip-title oni-strip-desc" className={s.svg}>
        <title id="oni-strip-title">El Niño strength of every Marathon Weekend winter since 1994</title>
        <desc id="oni-strip-desc">
          Each dot is one race weekend placed by how much warmer or cooler than normal the central Pacific ran from December to February, and colored by its weather
          pattern.{" "}
          {points
            .filter((p) => p.oni >= THRESHOLDS.strongOni)
            .map((p) => `${p.y}: ${pacificText(p.oni)}, ${SCENARIO_BY_KEY[p.pattern].short}.`)
            .join(" ")}
          {now ? ` This winter so far: ${pacificText(now.value)}.` : ""}
        </desc>
        <rect
          x={x(THRESHOLDS.strongOni)}
          y={PAD.t - 8}
          width={x(MAX) - x(THRESHOLDS.strongOni)}
          height={axisY - PAD.t + 8}
          className={s.zone}
        />
        <text x={x(THRESHOLDS.strongOni) + 6} y={PAD.t + 12} className={s.zoneLabel}>
          Strong El Niño
        </text>
        <text x={x(-1.9)} y={PAD.t + 12} className={s.zoneLabel}>
          ← La Niña
        </text>
        <line x1={PAD.l} x2={W - PAD.r} y1={axisY} y2={axisY} className={s.axis} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t / 1.8)} x2={x(t / 1.8)} y1={axisY} y2={axisY + 5} className={s.axis} />
            <text x={x(t / 1.8)} y={axisY + 24} textAnchor="middle" className={s.tick}>
              {t > 0 ? `+${t}°` : `${t}°`}
            </text>
          </g>
        ))}
        {dots.map(({ p, cx, cy }) => (
          <circle key={p.y} cx={cx} cy={cy} r={R} fill={SCENARIO_BY_KEY[p.pattern].color} className={s.dot}>
            <title>{`${p.y}: ${elNinoLabel(p.oni)}, ${SCENARIO_BY_KEY[p.pattern].name}`}</title>
          </circle>
        ))}
        {dots
          .filter(({ p }) => p.oni >= THRESHOLDS.strongOni)
          .map(({ p, cx, cy }) => (
            <text key={p.y} x={cx} y={cy - R - 5} textAnchor="middle" className={s.yearLabel}>
              {`’${String(p.y).slice(2)}`}
            </text>
          ))}
        {now && nowX !== null && (
          <g>
            <line x1={nowX} x2={nowX} y1={PAD.t - 12} y2={axisY} className={s.now} />
            <text x={nowX - 6} y={PAD.t - 16} textAnchor="end" className={s.nowLabel}>
              2027 so far: {pacificText(now.value)}
            </text>
          </g>
        )}
      </svg>
      <figcaption className={s.legend}>
        {SCENARIOS.map((sc) => (
          <span key={sc.key}>
            <i style={{ background: sc.color }} />
            {sc.short}
          </span>
        ))}
        <span className={s.axisNote}>How far the central Pacific ran from normal, December to February (°F)</span>
      </figcaption>
    </figure>
  );
}

export function ElNinoExplainer() {
  const now = latestOni();
  const { strong, other, strongYears, points } = ensoComparison();
  const top = strongYears[0];
  const weakestStrong = strongYears.at(-1);
  const strongestThree = strongYears.slice(0, 3);
  const strongestAllRain = strongestThree.length === 3 && strongestThree.every((w) => points.find((p) => p.y === w.y)?.pattern === "rain");
  const aboveAll = now && top && now.value > top.oni;

  return (
    <div className={ui.slot}>
      <SidePanel
        label="El Niño background"
        titleId="el-nino-title"
        trigger={
          <>
            <span className={ui.badge}>Background</span>
            <span className={ui.teaserText}>
              <b>What is El Niño, and why is 2027 a strange year to predict?</b>
              <span>
                Only {strong.n} of {RACE_WEEKENDS.length} Marathon Weekends ran in a strong El Niño.
                {now ? ` Right now the central Pacific is running ${pacificText(now.value)}.` : ""}
              </span>
            </span>
            <span className={ui.arrow} aria-hidden>
              →
            </span>
          </>
        }
      >
        <h2 id="el-nino-title" className={ui.title}>
          Does a “super El Niño” change race week?
        </h2>
        <p className={ui.lead}>
          This site started with one question: everyone is talking about how strong this El Niño is, but how much does
          that actually change what four pre-dawn mornings at EPCOT feel like? Here is what El Niño is, what it tends to
          do to a Central Florida January, and what the {RACE_WEEKENDS.length} past race weekends say.
        </p>

        <section className={ui.sec}>
          <h3>What El Niño is</h3>
          <p>
            El Niño is a warm phase of the tropical Pacific. Every few years the trade winds weaken and the ocean along
            the equator, west of South America, runs well above normal. That warm water shifts where the big tropical
            thunderstorms form, which bends the jet streams over North America for a whole winter.
          </p>
          <p>
            Forecasters measure its strength by how much warmer than normal the central Pacific runs over three months. At{" "}
            {pacificF(0.5)} warmer, it counts as El Niño. At {pacificF(1.5)} it is strong, and at {pacificF(2)} it is very
            strong. “Super El Niño” is not an official category; it is the nickname for the very strong events, like
            1982-83, 1997-98 and 2015-16. This site calls a winter strong at {pacificF(THRESHOLDS.strongOni)} or more from
            December to February, slightly below the usual cutoff, so that 2010 counts.
          </p>
        </section>

        <section className={ui.sec}>
          <h3>What it usually does to a Florida winter</h3>
          <ul className={ui.list}>
            <li>
              <b>A busier storm track.</b> The southern (subtropical) jet stream strengthens and dips over the Gulf, so
              storm systems cross Florida every few days instead of every week or two.
            </li>
            <li>
              <b>More rain and clouds.</b> Winter rainfall in Central Florida usually runs well above normal. Cloudier
              days mean cooler afternoons, even when mornings stay mild and humid.
            </li>
            <li>
              <b>More thunderstorms.</b> Central and South Florida see nearly twice as many tornado events in El Niño
              winters, and lightning is what cancels or shortens a race.
            </li>
            <li>
              <b>Fewer deep freezes, but not none.</b> Arctic air still gets in behind a strong front. El Niño tilts the
              odds; it does not lock in a forecast for one weekend.
            </li>
          </ul>
          <p>
            This winter is already following the script. November 2026 brought record rain to parts of the Florida east
            coast (Melbourne had more than 23 inches, its wettest month in nearly 90 years), and forecasters are calling
            for heavy rain every few days through December.
          </p>
        </section>

        <section className={ui.sec}>
          <h3>Why 2027 is unusual</h3>
          <p>
            {now ? (
              <>
                In the latest reading ({now.label}), the central Pacific ran <b>{pacificText(now.value)}</b>.{" "}
                {aboveAll && top
                  ? `That is already above every winter the race has run in; the strongest was ${top.y}, at ${pacificF(top.oni)}.`
                  : ""}{" "}
              </>
            ) : null}
            NOAA’s December 10 update put the chance of a very strong event at 96% and said it should peak in the next
            month or two, right over race week, then fade in the spring. It also cut the chance of a record-breaking
            event to about 1 in 4, while the World Meteorological Organization already calls it the strongest since
            1950. (The two use slightly different yardsticks: NOAA now also tracks a “relative” index that removes the
            warming of the whole tropics.)
          </p>
          <p>
            Either way, the race has very little history in weather like this. Only {strong.n} of the{" "}
            {RACE_WEEKENDS.length} Marathon Weekends since 1994 came in a strong El Niño winter:{" "}
            {strongYears
              .slice()
              .sort((a, b) => a.y - b.y)
              .map((w) => w.y)
              .join(", ")}
            . That is too few to build odds on, so the odds draw on all {RACE_WEEKENDS.length} race weekends.
          </p>
          <OniStrip points={points} now={now} />
        </section>

        <section className={ui.sec}>
          <h3>So, does the strength actually matter?</h3>
          <div className={s.compare}>
            <span />
            <div>
              <span className={s.head}>Strong El Niño</span>
              <span className={s.sub}>{strong.n} race weekends</span>
            </div>
            <div>
              <span className={s.head}>All other years</span>
              <span className={s.sub}>{other.n} race weekends</span>
            </div>
            <Row label="At least one wet day (0.10″ or more)" a={pct(strong.wetShare)} b={pct(other.wetShare)} />
            <Row label="Average rain per weekend" a={`${strong.rainPerWeekend.toFixed(2)}″`} b={`${other.rainPerWeekend.toFixed(2)}″`} />
            <Row label={`A morning at ${THRESHOLDS.coldLowF}°F or below`} a={pct(strong.coldShare)} b={pct(other.coldShare)} />
            <Row label="Average morning low" a={`${Math.round(strong.avgLow)}°F`} b={`${Math.round(other.avgLow)}°F`} />
          </div>
          <p>
            In race history, El Niño has changed the <b>rain</b> far more than the <b>temperature</b>. Strong years were
            more than twice as likely to have a wet day and had several times the rain, while the average morning low
            barely moved.
          </p>
          {strongestAllRain && weakestStrong && (
            <p>
              Intensity may matter too. The three strongest winters ({strongestThree.map((w) => w.y).join(", ")}, all
              more than 3°F above normal) were all mild, rainy-front weekends. The only cold one, {weakestStrong.y}, only just
              counted as strong, and an Arctic outbreak gave it the coldest starts in race
              history. That hints that a stronger El Niño makes a wet, mild week more likely, but it is three
              weekends, not proof.
            </p>
          )}
          <p className={s.bottom}>
            <b>The honest answer:</b> the El Niño headlines are a good reason to pack for rain and expect humid
            mornings. Whether this one ends up “very strong” or “record” probably matters less than when the next front
            happens to cross Orlando. That is the question this site will answer in January, by comparing the real
            forecast and the real race weekend with these numbers.
          </p>
        </section>

        <section className={ui.sec}>
          <h3>Sources</h3>
          <ul className={ui.sources}>
            {SOURCES.map((src) => (
              <li key={src.href}>
                <a href={src.href} target="_blank" rel="noreferrer">
                  {src.text}
                </a>
              </li>
            ))}
          </ul>
          <p className={ui.fine}>
            Outlook figures were checked on December 13, 2026. Race-weekend figures come from this site’s data and update
            with it.
          </p>
        </section>
      </SidePanel>
    </div>
  );
}

function Row({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <>
      <span className={s.rowLabel}>{label}</span>
      <span className={s.val}>{a}</span>
      <span className={s.val}>{b}</span>
    </>
  );
}
