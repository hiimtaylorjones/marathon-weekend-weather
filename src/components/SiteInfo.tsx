import { THRESHOLDS } from "@/lib/data";
import { pacificF, pacificText } from "@/lib/format";
import { SidePanel } from "./SidePanel";
import ui from "./SidePanel.module.css";

const REPO = "https://github.com/hiimtaylorjones/marathon-weekend-weather";

const DATA_SOURCES = [
  {
    href: "https://www.rcc-acis.org/",
    name: "NOAA ACIS",
    what: "daily lows, highs and rain at Orlando International Airport (and Orlando Executive to fill old gaps)",
  },
  {
    href: "https://mesonet.agron.iastate.edu/",
    name: "Iowa Environmental Mesonet",
    what: "hourly airport observations for race mornings",
  },
  {
    href: "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt",
    name: "NOAA Climate Prediction Center",
    what: "the Oceanic Niño Index used to rate each winter’s El Niño",
  },
  {
    href: "https://www.weather.gov/documentation/services-web-api",
    name: "National Weather Service API",
    what: "the live forecast for EPCOT once race week is in range",
  },
  {
    href: "https://en.wikipedia.org/wiki/Walt_Disney_World_Marathon",
    name: "Wikipedia",
    what: "race dates and history",
  },
];

/** Header trigger (top right) and side panel holding the method notes, data sources and the independence disclaimer. */
export function SiteInfo() {
  return (
    <div className={ui.headerSlot}>
      <SidePanel
        variant="link"
        label="Site Info"
        titleId="site-info-title"
        trigger="Site Info"
      >
        <h2 id="site-info-title" className={ui.title}>
          About this site
        </h2>
        <p className={ui.lead}>
          An independent fan project, not affiliated with or endorsed by Disney or runDisney. Historical odds are not a
          forecast; check the official forecast and race communications in the week before the race.
        </p>

        <section className={ui.sec}>
          <h3>How the numbers work</h3>
          <ul className={ui.list}>
            <li>
              The big number on each scenario card is today’s chance. It updates every morning from the latest NOAA
              outlook, then from the National Weather Service forecast once that covers all four race days.
            </li>
            <li>
              The smaller numbers on the cards show how often that weather has happened before: across all race
              weekends, in strong El Niño race years, and in every strong El Niño January since 1950. Temperatures are
              the typical morning low and afternoon high (°F).
            </li>
            <li>
              A race weekend is the Thursday to Sunday ending on each year’s marathon date, back to the first race in
              1994.
            </li>
            <li>Weather is from Orlando International Airport, the nearest long-running station to the race courses.</li>
            <li>A “wet” day has 0.10″ or more of rain. A “cold” morning is 45°F or below.</li>
            <li>
              El Niño strength is how much warmer than normal the central Pacific runs, from NOAA’s Oceanic Niño Index
              (ONI). A strong El Niño here means at least {pacificText(THRESHOLDS.strongOni)} from December to February.
              The usual cutoff is {pacificF(1.5)}; we go slightly lower so that 2010 counts.
            </li>
          </ul>
        </section>

        <section className={ui.sec}>
          <h3>Data sources</h3>
          <ul className={ui.list}>
            {DATA_SOURCES.map((d) => (
              <li key={d.name}>
                <a href={d.href} target="_blank" rel="noreferrer">
                  {d.name}
                </a>
                : {d.what}
              </li>
            ))}
          </ul>
          <p className={ui.fine}>Historical data refreshes daily; the live forecast refreshes through the day.</p>
        </section>

        <section className={ui.sec}>
          <h3>Open source</h3>
          <p>
            The code and data for this site are public on GitHub. Spot a mistake or have an idea?{" "}
            <a href={REPO} target="_blank" rel="noreferrer">
              See the project on GitHub
            </a>
            .
          </p>
        </section>
      </SidePanel>
    </div>
  );
}
