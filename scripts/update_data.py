#!/usr/bin/env python3
"""Rebuild the historical data in data/ from public sources.

    python3 scripts/update_data.py fetch   # download raw files into data/raw/
    python3 scripts/update_data.py build   # rebuild data/race-weekends.json and data/hourly.json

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


def weekend_dates(year: int) -> list[str]:
    sun = date.fromisoformat(CALENDAR[str(year)]["marathon"])
    return [(sun - timedelta(days=3 - i)).isoformat() for i in range(4)]


# ---------------------------------------------------------------- fetch

def fetch() -> None:
    RAW.mkdir(exist_ok=True)
    years = race_years()
    print("ACIS daily...")
    rows = []
    for line in get(ACIS.format(y0=years[0], y1=years[-1])).splitlines():
        parts = line.split(",")
        if len(parts) == 4 and parts[0][5:7] == "01" and int(parts[0][8:10]) <= 16:
            rows.append(line)
    (RAW / "raw_mco_jan1_16_1994_2026.csv").write_text("\n".join(rows) + "\n")

    print("CPC ONI...")
    (RAW / "oni.ascii.txt").write_text(get(ONI))

    print("IEM hourly (slow)...")
    out = []
    for y in years:
        days = weekend_dates(y)
        a, b = date.fromisoformat(days[0]), date.fromisoformat(days[-1]) + timedelta(days=1)
        text = get(IEM.format(y=a.year, m=a.month, d=a.day, y2=b.year, m2=b.month, d2=b.day))
        out.extend(hourly_lines(text, days))
        time.sleep(3)
    (RAW / "hourly_raw.txt").write_text("\n".join(out) + "\n")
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
        hour = int(hhmm[:2])
        if hour in HOURS and int(hhmm[3:5]) >= 45:  # the routine report near :53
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


def build() -> None:
    daily = {}
    for line in (RAW / "raw_mco_jan1_16_1994_2026.csv").read_text().splitlines():
        day, lo, hi, p = line.split(",")
        daily[day] = [int(lo), int(hi) if hi not in ("M", "") else None, precip(p)]

    oni_file = RAW / "oni.ascii.txt"
    old = {w["y"]: w for w in json.loads((DATA / "race-weekends.json").read_text())["race"]}
    oni = parse_oni(oni_file.read_text()) if oni_file.exists() else {y: w["oni"] for y, w in old.items()}

    race = []
    for y in race_years():
        days = weekend_dates(y)
        race.append({
            "y": y,
            "oni": oni[y],
            "dates": days,
            "d": [daily[d] for d in days],
            "note": CALENDAR[str(y)].get("note", ""),
        })
    notes = {y: v["note"] for y, v in sorted(CALENDAR.items()) if v.get("note")}
    (DATA / "race-weekends.json").write_text(json.dumps({"race": race, "notes": notes}, separators=(",", ":")))

    hourly = {}
    for line in (RAW / "hourly_raw.txt").read_text().splitlines():
        if not line.strip():
            continue
        day, t, d, f = line.split("|")
        num = lambda s: [None if v == "M" else int(v) for v in s.split()]
        hourly[day] = {"t": num(t), "d": num(d), "f": "".join(f.split())}
    (DATA / "hourly.json").write_text(json.dumps(hourly, separators=(",", ":")))
    print(f"Built {len(race)} race weekends and {len(hourly)} hourly days.")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    {"fetch": fetch, "build": build}.get(cmd, lambda: sys.exit(__doc__))()
