#!/usr/bin/env python3
"""Rebuild the historical data in data/ from public sources.

    python3 scripts/update_data.py fetch   # download raw files into data/raw/
    python3 scripts/update_data.py build   # rebuild data/*.json from data/raw/

The GitHub Actions workflow .github/workflows/update-data.yml runs both every day and commits
any change, which redeploys the site and recalculates the odds.

A race year in scripts/race_calendar.json is skipped until all four of its days have daily
readings, so adding next year's marathon date ahead of time is safe: it shows up after the race.

Sources
  Daily low/high/rain: NOAA ACIS, Orlando International Airport (sid MCO)
  El Nino strength:    NOAA CPC Oceanic Nino Index, DJF season
  Hourly readings:     Iowa Environmental Mesonet ASOS archive, station MCO
  Race dates:          scripts/race_calendar.json (marathon Sunday of each year, plus notes)

Uses only the Python standard library. The fetch step needs open internet access; IEM
rate-limits, so hourly requests go one at a time with a pause.
"""
from __future__ import annotations

import csv
import io
import json
import sys
import time
import urllib.request
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
RAW = DATA / "raw"
CALENDAR = json.loads((ROOT / "scripts" / "race_calendar.json").read_text())
FIRST_RACE = 1994
HOURS = list(range(4, 15))  # 4 AM to 2 PM local; readings come at about :53
UA = {"User-Agent": "marathon-weekend-weather data script"}

ACIS = "https://data.rcc-acis.org/StnData?sid=MCO&sdate={y0}-01-01&edate={y1}-01-16&elems=mint,maxt,pcpn&output=csv"
ONI = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"
IEM = (
    "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=MCO&data=tmpf,dwpf,p01i,wxcodes"
    "&year1={y}&month1={m}&day1={d}&year2={y2}&month2={m2}&day2={d2}"
    "&tz=America%2FNew_York&format=onlycomma&latlon=no&missing=M&trace=T&report_type=3"
)


def get(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode()


def race_years() -> list[int]:
    return sorted(int(y) for y, v in CALENDAR.items() if v.get("marathon") and not v.get("no_race"))


def read_hourly_raw() -> dict[str, str]:
    path = RAW / "hourly_raw.txt"
    if not path.exists():
        return {}
    return {line.split("|", 1)[0]: line for line in path.read_text().splitlines() if line.strip()}


def weekend_dates(year: int) -> list[str]:
    sun = date.fromisoformat(CALENDAR[str(year)]["marathon"])
    return [(sun - timedelta(days=3 - i)).isoformat() for i in range(4)]


# ---------------------------------------------------------------- fetch

def fetch() -> None:
    RAW.mkdir(exist_ok=True)
    years = race_years()
    today = date.today()
    print("ACIS daily...")
    rows = []
    for line in get(ACIS.format(y0=years[0], y1=max(years[-1], today.year))).splitlines():
        parts = line.split(",")
        if len(parts) == 4 and parts[0][5:7] == "01" and int(parts[0][8:10]) <= 16:
            rows.append(line)
    (RAW / "raw_mco_jan1_16_1994_2026.csv").write_text("\n".join(rows) + "\n")

    print("CPC ONI...")
    (RAW / "oni.ascii.txt").write_text(get(ONI))

    # Hourly: only race weekends that are over and not saved yet (IEM is slow and rate-limited).
    have = read_hourly_raw()
    for y in years:
        days = weekend_dates(y)
        if all(d in have for d in days) or date.fromisoformat(days[-1]) >= today:
            continue
        print(f"IEM hourly {y}...")
        a, b = date.fromisoformat(days[0]), date.fromisoformat(days[-1]) + timedelta(days=1)
        text = get(IEM.format(y=a.year, m=a.month, d=a.day, y2=b.year, m2=b.month, d2=b.day))
        for line in hourly_lines(text, days):
            have[line.split("|", 1)[0]] = line
        time.sleep(3)
    (RAW / "hourly_raw.txt").write_text("\n".join(have[k] for k in sorted(have)) + "\n")
    print("Done. Now run: python3 scripts/update_data.py build")


def flag(wx: str) -> str:
    if "TS" in wx:
        return "T"
    if any(code in wx for code in ("RA", "DZ", "SH")):
        return "r"
    return "."


def hourly_lines(text: str, days: list[str]) -> list[str]:
    """Turn IEM CSV into 'DATE|temps|dews|flags' lines, one reading per hour."""
    by_hour: dict[tuple[str, int], dict] = {}
    for row in csv.DictReader(io.StringIO(text)):
        stamp = row.get("valid", "")
        day, hhmm = stamp[:10], stamp[11:16]
        if day not in days or not hhmm:
            continue
        hour, minute = int(hhmm[:2]), int(hhmm[3:5])
        # The routine report comes at :53; fall back to another late-hour report if it's missing.
        if hour in HOURS and minute >= 45 and (minute == 53 or (day, hour) not in by_hour):
            by_hour[(day, hour)] = row
    lines = []
    for day in days:
        t, d, f = [], [], []
        for h in HOURS:
            row = by_hour.get((day, h))
            num = lambda k: "M" if not row or row[k] in ("M", "") else str(round(float(row[k])))
            t.append(num("tmpf"))
            d.append(num("dwpf"))
            f.append(flag(row["wxcodes"]) if row and row["wxcodes"] != "M" else ".")
        lines.append(f"{day}|{' '.join(t)}|{' '.join(d)}|{' '.join(f)}")
    return lines


# ---------------------------------------------------------------- build

def parse_oni(text: str) -> dict[int, float]:
    oni = {}
    for line in text.splitlines()[1:]:
        parts = line.split()
        if len(parts) == 4 and parts[0] == "DJF":
            oni[int(parts[1])] = float(parts[3])
    return oni


def precip(v: str):
    if v == "T":
        return "T"
    return round(float(v), 2) if v not in ("M", "") else 0.0


def oni_for(oni: dict[int, float], year: int, latest: float | None, old: dict[int, float]) -> float:
    """DJF ONI for a year. For a year newer than CPC's last DJF value (until about March), use the
    latest published season; otherwise fall back to the value already in the data."""
    if year in oni:
        return oni[year]
    if latest is not None and (not oni or year > max(oni)):
        return latest
    if year in old:
        return old[year]
    raise SystemExit(f"No ONI value for {year}")


def latest_anomaly(text: str) -> float | None:
    rows = [line.split() for line in text.splitlines()[1:]]
    rows = [r for r in rows if len(r) == 4]
    return float(rows[-1][3]) if rows else None


def build() -> None:
    daily = {}
    for line in (RAW / "raw_mco_jan1_16_1994_2026.csv").read_text().splitlines():
        day, lo, hi, p = line.split(",")
        if lo in ("M", ""):
            continue  # no reading yet (future date) or missing
        daily[day] = [int(lo), int(hi) if hi not in ("M", "") else None, precip(p)]

    oni_file = RAW / "oni.ascii.txt"
    old = {w["y"]: w for w in json.loads((DATA / "race-weekends.json").read_text())["race"]}
    if oni_file.exists():
        oni_text = oni_file.read_text()
        oni, latest = parse_oni(oni_text), latest_anomaly(oni_text)
    else:
        oni, latest = {y: w["oni"] for y, w in old.items()}, None
    old_oni = {y: w["oni"] for y, w in old.items()}

    race = []
    for y in race_years():
        days = weekend_dates(y)
        if not all(d in daily for d in days):
            print(f"Skipping {y}: daily readings not complete yet.")
            continue
        race.append({
            "y": y,
            "oni": oni_for(oni, y, latest, old_oni),
            "dates": days,
            "d": [daily[d] for d in days],
            "note": CALENDAR[str(y)].get("note", ""),
        })
    notes = {y: v["note"] for y, v in sorted(CALENDAR.items()) if v.get("note")}
    (DATA / "race-weekends.json").write_text(json.dumps({"race": race, "notes": notes}, separators=(",", ":")))

    # Newest three-month ONI, for the El Niño explainer on the predictions page.
    if oni_file.exists():
        rows = [r for r in (line.split() for line in oni_text.splitlines()[1:]) if len(r) == 4]
        if rows:
            season, year, _, anom = rows[-1]
            (DATA / "oni-latest.json").write_text(
                json.dumps({"season": season, "year": int(year), "oni": float(anom)}, separators=(",", ":")) + "\n"
            )

    hourly = {}
    for line in (RAW / "hourly_raw.txt").read_text().splitlines():
        if not line.strip():
            continue
        day, t, d, f = line.split("|")
        num = lambda s: [None if v == "M" else int(v) for v in s.split()]
        hourly[day] = {"t": num(t), "d": num(d), "f": "".join(f.split())}
    (DATA / "hourly.json").write_text(json.dumps(hourly, separators=(",", ":")))

    # Jan 7-10 climate file (1950 onward): refresh ONI and add new years from MCO readings.
    climate_path = DATA / "jan7-10-1950-2026.json"
    climate = json.loads(climate_path.read_text())
    known = {c["y"] for c in climate}
    old_oni.update({c["y"]: c["oni"] for c in climate})
    for c in climate:
        if c["y"] in oni:
            c["oni"] = oni[c["y"]]
    for y in sorted({int(d[:4]) for d in daily} - known):
        days = [f"{y}-01-{n:02d}" for n in (7, 8, 9, 10)]
        if all(d in daily for d in days):
            climate.append({"y": y, "oni": oni_for(oni, y, latest, old_oni), "src": "MCO", "d": [daily[d] for d in days]})
    climate_path.write_text(json.dumps(climate, separators=(",", ":")))
    print(f"Built {len(race)} race weekends, {len(hourly)} hourly days and {len(climate)} climate years.")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    {"fetch": fetch, "build": build}.get(cmd, lambda: sys.exit(__doc__))()
