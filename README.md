# Marathon Weekend Weather Odds

A dashboard for Walt Disney World Marathon Weekend weather: four scenarios for race week, the past race years each one looked like, an hour-by-hour view of race mornings, and a finder that ranks which past race weekend the coming one most resembles. It pulls the National Weather Service forecast for race week every day and feeds it into the scenarios and the finder.

© 2026 Taylor Jones. Code under [Apache 2.0](LICENSE), content under [CC BY 4.0](CONTENT-LICENSE.md).

An independent fan project. Not affiliated with or endorsed by Disney or runDisney. All trademarks belong to their owners.

## Pages

- `/` **Potential Scenarios**: the forecast and odds tracker (a side panel with the live race-week forecast, how the scenario odds have shifted, and which outlooks they rest on), the four scenario boards (tap a day for hour-by-hour readings, with the forecast drawn on top once it's in range), and the look-alike finder, pre-filled from the forecast.
- `/history` **Past Race Weekends**: every race weekend since 1994, newest first, with day and hour detail.
- `/gear` **Potential Race Impacts**: how race-morning weather has changed past finish times, what the morning feels like, and how to layer.
- `/season` **Current El Niño Season**: the latest 30 days in Orlando next to the same dates before every past race weekend.

## How it works

- Next.js 16 (App Router, TypeScript) with Cache Components. Historical data is static JSON in `data/`, bundled at build time.
- `src/lib/forecast.ts` fetches the NWS forecast for EPCOT inside a `"use cache"` function: cached for 12 hours (15 minutes after a failed fetch) and tagged `forecast`.
- `src/app/api/cron/refresh/route.ts` marks that tag stale. Vercel Cron calls it daily at 11:00 UTC (6 AM Eastern), set in `vercel.json`.
- `src/lib/scenarios.ts` holds the scenario rules, summaries, hourly readouts and look-alike matching.

The NWS 7-day forecast reaches Thursday's 5K around December 31 and the marathon around January 3. Until then the page says so, and the finder matches on El Niño strength alone.

### Scenario rules

Each race weekend (Thursday to Sunday ending on that year's marathon) is sorted by its morning lows and rain at Orlando International Airport:

| Scenario | Rule |
| --- | --- |
| Mild, with a rainy front | a day with 0.10" or more rain, no morning at or below 45°F |
| Rainy with a cold snap | both |
| Cold and dry | a morning at or below 45°F, no wet day |
| Warm, no rain | neither |

Strong El Niño means a December to February ONI of 1.4 or more. Afternoon highs don't change the scenario; they show up as flags (80°F or more, or a day at 60°F or below). Cutoffs live in `THRESHOLDS` in `src/lib/data.ts`, and the expected ONI for 2027 in `TARGET`.

The finder scores each past weekend by its average miss per day: lows count fully, highs at half weight, and a rain mismatch counts as 6°F. A forecast day counts as rainy at a 50% chance or more.

## Data

| File | What | Source |
| --- | --- | --- |
| `data/race-weekends.json` | daily low, high, rain and ONI for each race weekend, 1994 to 2026 | NOAA ACIS (MCO), NOAA CPC ONI |
| `data/hourly.json` | 4 AM to 2 PM temperature, dew point and rain/thunder flags for each race day | Iowa Environmental Mesonet ASOS archive (MCO) |
| `data/jan7-10-1950-2026.json` | Jan 7 to 10 for every year since 1950, used for the "all strong El Niño Januaries" share on the scenario cards; new years are added from MCO | NOAA ACIS (MCO, gaps filled from Orlando Executive, ORL) |
| `data/season-so-far.json` | the latest 30 days in Orlando next to the same dates in every year since 1952; stops the day before the 5K | NOAA ACIS (MCO) |
| `scripts/race_calendar.json` | each year's marathon date and race notes | Wikipedia's race history; race windows from the 2026 schedule |

### Automatic refresh

`.github/workflows/update-data.yml` runs every day at 5:30 AM Eastern (and on demand from the Actions tab). It downloads the latest NOAA ACIS daily readings, the CPC El Niño index and any missing hourly race-day readings, rebuilds the JSON, and commits it if anything changed. The odds and look-alike years are calculated from that JSON, so they update on the next deploy.

- New race years show up by themselves: 2027 is already in `scripts/race_calendar.json`, and the script skips it until all four days have readings. Add each later year's marathon date the same way.
- Until CPC publishes a year's December to February ONI (around March), the newest season's value stands in.
- To redeploy as soon as data changes, create a Deploy Hook in Vercel (Settings, then Git) and save its URL as a repository secret named `VERCEL_DEPLOY_HOOK`.

To run it by hand:

```bash
python3 scripts/update_data.py fetch   # needs open internet; IEM is slow and rate-limited
python3 scripts/update_data.py build
```

`build` reproduces the committed JSON exactly from `data/raw/`, and the hourly parser matches the saved readings when checked against live IEM data.

## Develop

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm run build
```

## Deploy on Vercel

1. Import this repository at vercel.com/new. The defaults for Next.js work.
2. Add an environment variable `CRON_SECRET` (any long random string). Vercel sends it to the cron route, which rejects calls without it.
3. Deploy. The Hobby plan allows one cron run per day, which is what this uses.

## License and credit

Copyright © 2026 Taylor Jones.

- **Code** is licensed under the [Apache License 2.0](LICENSE). If you copy or fork it, keep the copyright notice, the license and the [NOTICE](NOTICE) file, which asks you to credit this project and its author.
- **Content** (the writing, the analysis and the original artwork) is licensed under [CC BY 4.0](CONTENT-LICENSE.md). Reuse it with credit to Taylor Jones and a link back to this repository.
- **Name and branding are not licensed.** Forks and copies must use their own name, title and look, so readers can tell them apart from this site.
- **Disney trademarks.** This is an independent fan project, not affiliated with or endorsed by Disney or runDisney. Disney, runDisney, Walt Disney World, EPCOT and related race and park names belong to their owners and are used only to describe the events. The art is original and uses no Disney logos or characters.
- **Data.** NOAA weather data is in the public domain. Race results are facts from public results pages, credited where they're used.

## Ideas for later

- Save each day's forecast (for example in Vercel Blob) to show how the outlook moved.
- Rebuild the 1950 to 2026 climate file from the script, and add a climate context view.
- Update `TARGET.expectedOni` from CPC's outlook automatically.

Hi.